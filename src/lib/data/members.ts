import crypto from "node:crypto";
import { canManageMembers } from "../permissions";
import { getDb, mutate } from "../store";
import { createSupabaseAdminClient } from "../supabase/admin";
import { isMockMode, isSupabaseConfigured } from "../supabase/env";
import { createSupabaseServerClient } from "../supabase/server";
import type { Membership, Profile, Role, SessionUser } from "../types";
import { newId } from "../utils";
import { appendActivity, insertSupabaseActivity } from "./activity";
import { profileMap, roleMap } from "./shared";

export interface MemberRecord {
  profile: Profile;
  membership: Membership;
}

export async function listMembers(orgId: string): Promise<MemberRecord[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("memberships")
      .select("*, profiles(*)")
      .eq("organization_id", orgId);
    if (error) throw new Error(error.message);

    return (data ?? [])
      .map((row) => {
        const prof = (Array.isArray(row.profiles)
          ? row.profiles[0]
          : row.profiles) as Profile | null;
        if (!prof) return null;
        const membership: Membership = {
          id: row.id,
          organization_id: row.organization_id,
          user_id: row.user_id,
          role: row.role as Role,
          created_at: row.created_at,
        };
        return { profile: prof, membership };
      })
      .filter((r): r is MemberRecord => r !== null)
      .sort((a, b) => a.profile.full_name.localeCompare(b.profile.full_name));
  }

  if (!isMockMode()) return [];
  const db = getDb();
  const profiles = profileMap(db);
  const memberships = db.memberships.filter((m) => m.organization_id === orgId);
  return memberships
    .map((m) => ({ membership: m, profile: profiles.get(m.user_id)! }))
    .filter((r) => Boolean(r.profile))
    .sort((a, b) => a.profile.full_name.localeCompare(b.profile.full_name));
}

export async function getMember(
  orgId: string,
  userId: string,
): Promise<MemberRecord | null> {
  const members = await listMembers(orgId);
  return members.find((m) => m.profile.id === userId) ?? null;
}

function adminCount(
  db: ReturnType<typeof getDb>,
  orgId: string,
  excludingUserId?: string,
): number {
  const roles = roleMap(db);
  return db.memberships.filter(
    (m) =>
      m.organization_id === orgId &&
      m.user_id !== excludingUserId &&
      roles.get(m.user_id) === "admin",
  ).length;
}

export async function createMember(
  actor: SessionUser,
  input: { full_name: string; email: string; role: Role; password?: string },
): Promise<{ profile: Profile; generatedPassword?: string }> {
  if (!canManageMembers(actor.role)) {
    throw new Error("Only administrators can add team members.");
  }

  const email = input.email.trim().toLowerCase();
  const fullName = input.full_name.trim();
  const providedPassword = input.password?.trim() || "";
  if (!email.includes("@")) throw new Error("Enter a valid email address.");
  if (providedPassword && providedPassword.length < 8) {
    throw new Error("Password must be at least 8 characters.");
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const admin = createSupabaseAdminClient();

    const { data: existingProfile } = await admin
      .from("profiles")
      .select("id")
      .eq("email", email)
      .maybeSingle();

    if (existingProfile) {
      const { data: existingMembership } = await admin
        .from("memberships")
        .select("id")
        .eq("organization_id", actor.organization_id)
        .eq("user_id", existingProfile.id)
        .maybeSingle();
      if (existingMembership) {
        throw new Error("A member with this email already exists.");
      }
    }

    const password =
      providedPassword || crypto.randomBytes(9).toString("base64url");
    let generatedPassword: string | undefined = providedPassword
      ? undefined
      : password;

    let userId = existingProfile?.id;
    if (!userId) {
      const { data: created, error: createError } =
        await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { full_name: fullName },
        });

      if (createError) {
        const { data: listed } = await admin.auth.admin.listUsers({
          perPage: 200,
        });
        const existingAuth = listed?.users.find(
          (u) => u.email?.toLowerCase() === email,
        );
        if (!existingAuth) {
          throw new Error(createError.message);
        }
        userId = existingAuth.id;
        if (providedPassword) {
          await admin.auth.admin.updateUserById(userId, {
            password: providedPassword,
          });
        } else {
          generatedPassword = undefined;
        }
      } else {
        userId = created.user.id;
      }
    }

    const { data: profile, error: profError } = await admin
      .from("profiles")
      .upsert(
        {
          id: userId,
          full_name: fullName,
          email,
          is_active: true,
        },
        { onConflict: "id" },
      )
      .select("*")
      .single();
    if (profError || !profile) {
      throw new Error(profError?.message ?? "Could not create profile.");
    }

    const { error: memError } = await admin.from("memberships").insert({
      organization_id: actor.organization_id,
      user_id: userId,
      role: input.role,
    });
    if (memError) throw new Error(memError.message);

    await insertSupabaseActivity(supabase, {
      organization_id: actor.organization_id,
      actor_id: actor.id,
      action: "member.created",
      entity_type: "membership",
      entity_id: userId,
      metadata: { email, role: input.role },
    });

    return { profile: profile as Profile, generatedPassword };
  }

  if (!isMockMode()) throw new Error("Database is not configured.");

  return mutate((db) => {
    if (db.profiles.some((p) => p.email.toLowerCase() === email)) {
      throw new Error("A member with this email already exists.");
    }
    const now = new Date().toISOString();
    const profile: Profile = {
      id: newId(),
      full_name: fullName,
      email,
      avatar_url: null,
      is_active: true,
      created_at: now,
      updated_at: now,
    };
    db.profiles.push(profile);
    db.memberships.push({
      id: newId(),
      organization_id: actor.organization_id,
      user_id: profile.id,
      role: input.role,
      created_at: now,
    });
    appendActivity(db, {
      organization_id: actor.organization_id,
      actor_id: actor.id,
      action: "member.created",
      entity_type: "membership",
      entity_id: profile.id,
      metadata: { email, role: input.role },
    });
    return { profile };
  });
}

export async function updateMemberRole(
  actor: SessionUser,
  userId: string,
  role: Role,
): Promise<void> {
  if (!canManageMembers(actor.role)) {
    throw new Error("Only administrators can change roles.");
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: current, error: fetchError } = await supabase
      .from("memberships")
      .select("id, role")
      .eq("organization_id", actor.organization_id)
      .eq("user_id", userId)
      .maybeSingle();
    if (fetchError) throw new Error(fetchError.message);
    if (!current) throw new Error("Member not found.");

    if (current.role === "admin" && role !== "admin") {
      const { count, error: countErr } = await supabase
        .from("memberships")
        .select("*", { count: "exact", head: true })
        .eq("organization_id", actor.organization_id)
        .eq("role", "admin")
        .neq("user_id", userId);
      if (countErr) throw new Error(countErr.message);
      if ((count ?? 0) === 0) {
        throw new Error("There must be at least one administrator.");
      }
    }

    const { error: updateError } = await supabase
      .from("memberships")
      .update({ role })
      .eq("id", current.id);
    if (updateError) throw new Error(updateError.message);

    await insertSupabaseActivity(supabase, {
      organization_id: actor.organization_id,
      actor_id: actor.id,
      action: "member.role_changed",
      entity_type: "membership",
      entity_id: userId,
      metadata: { role },
    });
    return;
  }

  if (!isMockMode()) throw new Error("Database is not configured.");

  mutate((db) => {
    const membership = db.memberships.find(
      (m) => m.organization_id === actor.organization_id && m.user_id === userId,
    );
    if (!membership) throw new Error("Member not found.");
    if (
      membership.role === "admin" &&
      role !== "admin" &&
      adminCount(db, actor.organization_id, userId) === 0
    ) {
      throw new Error("There must be at least one administrator.");
    }
    membership.role = role;
    appendActivity(db, {
      organization_id: actor.organization_id,
      actor_id: actor.id,
      action: "member.role_changed",
      entity_type: "membership",
      entity_id: userId,
      metadata: { role },
    });
  });
}

export async function setMemberActive(
  actor: SessionUser,
  userId: string,
  active: boolean,
): Promise<void> {
  if (!canManageMembers(actor.role)) {
    throw new Error("Only administrators can manage member access.");
  }
  if (!active && userId === actor.id) {
    throw new Error("You cannot deactivate your own account.");
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: membership } = await supabase
      .from("memberships")
      .select("id")
      .eq("organization_id", actor.organization_id)
      .eq("user_id", userId)
      .maybeSingle();
    if (!membership) throw new Error("Member not found.");

    const { error } = await supabase
      .from("profiles")
      .update({ is_active: active })
      .eq("id", userId);
    if (error) throw new Error(error.message);

    await insertSupabaseActivity(supabase, {
      organization_id: actor.organization_id,
      actor_id: actor.id,
      action: active ? "member.activated" : "member.deactivated",
      entity_type: "membership",
      entity_id: userId,
      metadata: {},
    });
    return;
  }

  if (!isMockMode()) throw new Error("Database is not configured.");

  mutate((db) => {
    const profile = db.profiles.find((p) => p.id === userId);
    if (!profile) throw new Error("Member not found.");
    if (!active && profile.id === actor.id) {
      throw new Error("You cannot deactivate your own account.");
    }
    profile.is_active = active;
    profile.updated_at = new Date().toISOString();
    appendActivity(db, {
      organization_id: actor.organization_id,
      actor_id: actor.id,
      action: active ? "member.activated" : "member.deactivated",
      entity_type: "membership",
      entity_id: userId,
      metadata: {},
    });
  });
}

/** Update the signed-in member's own profile (name). */
export async function updateProfile(
  actor: SessionUser,
  input: { full_name: string },
): Promise<void> {
  const name = input.full_name.trim();
  if (name.length < 2) throw new Error("Enter your name.");

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: name })
      .eq("id", actor.id);
    if (error) throw new Error(error.message);

    await insertSupabaseActivity(supabase, {
      organization_id: actor.organization_id,
      actor_id: actor.id,
      action: "profile.updated",
      entity_type: "profile",
      entity_id: actor.id,
      metadata: {},
    });
    return;
  }

  if (!isMockMode()) throw new Error("Database is not configured.");

  mutate((db) => {
    const profile = db.profiles.find((p) => p.id === actor.id);
    if (!profile) throw new Error("Profile not found.");
    profile.full_name = name;
    profile.updated_at = new Date().toISOString();
    appendActivity(db, {
      organization_id: actor.organization_id,
      actor_id: actor.id,
      action: "profile.updated",
      entity_type: "profile",
      entity_id: actor.id,
      metadata: {},
    });
  });
}

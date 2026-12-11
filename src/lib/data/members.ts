import { getDb, mutate } from "../store";
import { canManageMembers } from "../permissions";
import type { Membership, Profile, Role, SessionUser } from "../types";
import { newId } from "../utils";
import { appendActivity } from "./activity";
import { profileMap, roleMap } from "./shared";

export interface MemberRecord {
  profile: Profile;
  membership: Membership;
}

export function listMembers(orgId: string): MemberRecord[] {
  const db = getDb();
  const profiles = profileMap(db);
  const memberships = db.memberships.filter((m) => m.organization_id === orgId);
  return memberships
    .map((m) => ({ membership: m, profile: profiles.get(m.user_id)! }))
    .filter((r) => Boolean(r.profile))
    .sort((a, b) => a.profile.full_name.localeCompare(b.profile.full_name));
}

export function getMember(orgId: string, userId: string): MemberRecord | null {
  return listMembers(orgId).find((m) => m.profile.id === userId) ?? null;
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

export function createMember(
  actor: SessionUser,
  input: { full_name: string; email: string; role: Role },
): Profile {
  if (!canManageMembers(actor.role)) {
    throw new Error("Only administrators can add team members.");
  }
  return mutate((db) => {
    const email = input.email.trim().toLowerCase();
    if (!email.includes("@")) throw new Error("Enter a valid email address.");
    if (db.profiles.some((p) => p.email.toLowerCase() === email)) {
      throw new Error("A member with this email already exists.");
    }
    const now = new Date().toISOString();
    const profile: Profile = {
      id: newId(),
      full_name: input.full_name.trim(),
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
    return profile;
  });
}

export function updateMemberRole(
  actor: SessionUser,
  userId: string,
  role: Role,
): void {
  if (!canManageMembers(actor.role)) {
    throw new Error("Only administrators can change roles.");
  }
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

export function setMemberActive(
  actor: SessionUser,
  userId: string,
  active: boolean,
): void {
  if (!canManageMembers(actor.role)) {
    throw new Error("Only administrators can manage member access.");
  }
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
export function updateProfile(
  actor: SessionUser,
  input: { full_name: string },
): void {
  const name = input.full_name.trim();
  if (name.length < 2) throw new Error("Enter your name.");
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

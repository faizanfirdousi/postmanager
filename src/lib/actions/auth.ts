"use server";

import { redirect } from "next/navigation";
import { actionError, actionOk, field, type ActionResult } from "@/lib/form";
import { clearSessionCookie, setSessionCookie } from "@/lib/session";
import { getDb, mutate } from "@/lib/store";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  getAppUrl,
  isMockMode,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { newId } from "@/lib/utils";
import { signupFormSchema } from "@/lib/validation";

function safeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/dashboard";
  }
  return raw;
}

/** Sign in with email + password via Supabase Auth. */
export async function passwordLoginAction(formData: FormData): Promise<void> {
  if (!isSupabaseConfigured()) {
    redirect("/login?error=unconfigured");
  }

  const email = field(formData, "email")?.toLowerCase();
  const password = field(formData, "password");
  const next = safeNextPath(field(formData, "next"));

  if (!email || !password) {
    redirect("/login?error=credentials");
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    redirect("/login?error=invalid");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, is_active")
    .eq("id", data.user.id)
    .maybeSingle();

  const { data: membership } = await supabase
    .from("memberships")
    .select("id")
    .eq("user_id", data.user.id)
    .limit(1)
    .maybeSingle();

  if (!profile?.is_active || !membership) {
    await supabase.auth.signOut();
    redirect("/login?error=inactive");
  }

  redirect(next);
}

/** Self-serve account creation — joins the workspace as a Volunteer and signs in immediately. */
export async function signupAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = signupFormSchema.safeParse({
    full_name: String(formData.get("full_name") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) {
    return actionError(parsed.error.issues[0]?.message ?? "Check your details.");
  }

  const fullName = parsed.data.full_name.trim();
  const email = parsed.data.email.trim().toLowerCase();
  const password = parsed.data.password;
  const next = safeNextPath(field(formData, "next"));

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();

    const { data: org, error: orgError } = await admin
      .from("organizations")
      .select("id")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (orgError || !org) {
      return actionError("Workspace is not initialized yet.");
    }

    const { data: existingProfile } = await admin
      .from("profiles")
      .select("id")
      .eq("email", email)
      .maybeSingle();
    if (existingProfile) {
      return actionError(
        "An account with this email already exists. Use Sign in instead.",
      );
    }

    const { data: created, error: createError } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });
    if (createError || !created.user) {
      const msg = createError?.message?.toLowerCase() ?? "";
      if (msg.includes("already") || msg.includes("registered")) {
        return actionError(
          "An account with this email already exists. Use Sign in instead.",
        );
      }
      return actionError(createError?.message ?? "Could not create account.");
    }

    const userId = created.user.id;
    const { error: profError } = await admin.from("profiles").insert({
      id: userId,
      full_name: fullName,
      email,
      is_active: true,
    });
    if (profError) {
      await admin.auth.admin.deleteUser(userId);
      return actionError("Could not create your profile. Please try again.");
    }

    const { error: memError } = await admin.from("memberships").insert({
      organization_id: org.id,
      user_id: userId,
      role: "volunteer",
    });
    if (memError) {
      await admin.auth.admin.deleteUser(userId);
      return actionError("Could not join the workspace. Please try again.");
    }

    await admin.from("activity_logs").insert({
      organization_id: org.id,
      actor_id: userId,
      action: "member.joined",
      entity_type: "membership",
      entity_id: userId,
      metadata: { email, role: "volunteer" },
    });

    const supabase = await createSupabaseServerClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (signInError) {
      return actionError("Account created — please switch to Sign in.");
    }

    redirect(next);
  }

  if (isMockMode()) {
    let createdId: string;
    try {
      createdId = mutate((db) => {
        const org = db.organizations[0];
        if (!org) throw new Error("Workspace is not initialized.");
        if (db.profiles.some((p) => p.email.toLowerCase() === email)) {
          throw new Error(
            "An account with this email already exists. Use Sign in instead.",
          );
        }
        const now = new Date().toISOString();
        const id = newId();
        db.profiles.push({
          id,
          full_name: fullName,
          email,
          avatar_url: null,
          is_active: true,
          created_at: now,
          updated_at: now,
        });
        db.memberships.push({
          id: newId(),
          organization_id: org.id,
          user_id: id,
          role: "volunteer",
          created_at: now,
        });
        return id;
      });
    } catch (err) {
      return actionError(
        err instanceof Error ? err.message : "Could not create account.",
      );
    }
    await setSessionCookie(createdId);
    redirect(next);
  }

  return actionError("Authentication backend is not configured.");
}

/** Send a password reset link (non-enumerating). */
export async function resetPasswordRequestAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  if (!isSupabaseConfigured()) {
    return actionError("Supabase is not configured.");
  }
  const email = field(formData, "email")?.toLowerCase();
  if (!email || !email.includes("@")) {
    return actionError("Enter a valid work email address.");
  }

  const supabase = await createSupabaseServerClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${getAppUrl()}/auth/callback?next=/settings?setup=password`,
  });

  return actionOk(
    "If an active account matches that email, a password reset link has been sent.",
  );
}

/** Local dev mock quick-login (disabled whenever Supabase is configured or in production). */
export async function quickLoginAction(formData: FormData): Promise<void> {
  if (!isMockMode()) redirect("/login");
  const userId = field(formData, "userId");
  if (!userId) redirect("/login?error=select");

  const db = getDb();
  const profile = db.profiles.find((p) => p.id === userId && p.is_active);
  const membership = profile
    ? db.memberships.find((m) => m.user_id === profile.id)
    : undefined;
  if (!profile || !membership) redirect("/login?error=unknown");

  await setSessionCookie(profile.id);
  redirect("/dashboard");
}

/** Local dev mock email-only login (disabled whenever Supabase is configured or in production). */
export async function emailLoginAction(formData: FormData): Promise<void> {
  if (!isMockMode()) redirect("/login");
  const email = field(formData, "email")?.toLowerCase();
  if (!email) redirect("/login?error=email");

  const db = getDb();
  const profile = db.profiles.find(
    (p) => p.email.toLowerCase() === email && p.is_active,
  );
  if (!profile) redirect("/login?error=unknown");
  const membership = db.memberships.find((m) => m.user_id === profile.id);
  if (!membership) redirect("/login?error=unknown");

  await setSessionCookie(profile.id);
  redirect("/dashboard");
}

export async function logoutAction(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  await clearSessionCookie();
  redirect("/login");
}

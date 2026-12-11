"use server";

import { redirect } from "next/navigation";
import { actionError, actionOk, field, type ActionResult } from "@/lib/form";
import { clearSessionCookie, setSessionCookie } from "@/lib/session";
import { getDb } from "@/lib/store";
import {
  getAppUrl,
  isMockMode,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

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

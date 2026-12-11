"use server";

import { redirect } from "next/navigation";
import { field } from "@/lib/form";
import { getDb } from "@/lib/store";
import { clearSessionCookie, setSessionCookie } from "@/lib/session";

// Mock authentication. Swapping to Supabase Auth later means reimplementing
// these two actions against supabase.auth; nothing else in the app changes.

/** Sign in from the demo user picker (one submit button per member). */
export async function quickLoginAction(formData: FormData): Promise<void> {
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

/** Sign in with an email address recognised in the workspace. */
export async function emailLoginAction(formData: FormData): Promise<void> {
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
  await clearSessionCookie();
  redirect("/login");
}

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE } from "./constants";
import { getDb } from "./store";
import type { SessionUser } from "./types";

// Mock authentication used until Supabase Auth is wired up.
// Swapping to Supabase means reimplementing this module against
// @supabase/ssr's createServerClient; the rest of the app is unaffected.

const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const userId = store.get(SESSION_COOKIE)?.value;
  if (!userId) return null;

  const db = getDb();
  const profile = db.profiles.find((p) => p.id === userId && p.is_active);
  if (!profile) return null;

  const membership = db.memberships.find((m) => m.user_id === profile.id);
  if (!membership) return null;

  const org = db.organizations.find((o) => o.id === membership.organization_id);
  if (!org) return null;

  return {
    id: profile.id,
    full_name: profile.full_name,
    email: profile.email,
    avatar_url: profile.avatar_url,
    role: membership.role,
    organization_id: org.id,
    organization_name: org.name,
  };
}

/** Server-side guard for protected routes. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

export async function setSessionCookie(userId: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, userId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export { SESSION_COOKIE };

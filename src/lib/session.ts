import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE } from "./constants";
import { getDb } from "./store";
import { isMockMode, isSupabaseConfigured } from "./supabase/env";
import { createSupabaseServerClient } from "./supabase/server";
import type { Role, SessionUser } from "./types";

const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days (local dev mock fallback)

async function getSupabaseSessionUser(): Promise<SessionUser | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return null;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, full_name, email, avatar_url, is_active")
    .eq("id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (profileError || !profile) return null;

  const { data: membership, error: membershipError } = await supabase
    .from("memberships")
    .select("role, organization_id, organizations(id, name)")
    .eq("user_id", profile.id)
    .limit(1)
    .maybeSingle();

  if (membershipError || !membership) return null;

  const orgRaw = membership.organizations as
    | { id: string; name: string }
    | { id: string; name: string }[]
    | null;
  const org = Array.isArray(orgRaw) ? orgRaw[0] : orgRaw;
  if (!org) return null;

  return {
    id: profile.id,
    full_name: profile.full_name,
    email: profile.email,
    avatar_url: profile.avatar_url,
    role: membership.role as Role,
    organization_id: org.id,
    organization_name: org.name,
  };
}

async function getMockSessionUser(): Promise<SessionUser | null> {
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

export async function getSessionUser(): Promise<SessionUser | null> {
  if (isSupabaseConfigured()) {
    return getSupabaseSessionUser();
  }
  if (isMockMode()) {
    return getMockSessionUser();
  }
  return null;
}

/** Server-side guard for protected routes. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

export async function setSessionCookie(userId: string): Promise<void> {
  if (!isMockMode()) return;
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

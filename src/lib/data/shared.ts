import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Profile, Role } from "../types";

export function profileMap(db: Database): Map<string, Profile> {
  return new Map(db.profiles.map((p) => [p.id, p]));
}

export function roleMap(db: Database): Map<string, Role> {
  const map = new Map<string, Role>();
  for (const m of db.memberships) map.set(m.user_id, m.role);
  return map;
}

export function isMember(db: Database, orgId: string, userId: string): boolean {
  return db.memberships.some(
    (m) => m.organization_id === orgId && m.user_id === userId,
  );
}

/** Active, assigned members of an org — the pool tasks can be assigned to. */
export function assignableMembers(db: Database, orgId: string): Profile[] {
  const memberIds = new Set(
    db.memberships
      .filter((m) => m.organization_id === orgId)
      .map((m) => m.user_id),
  );
  return db.profiles
    .filter((p) => p.is_active && memberIds.has(p.id))
    .sort((a, b) => a.full_name.localeCompare(b.full_name));
}

export async function fetchOrgProfileMap(
  supabase: SupabaseClient,
  orgId: string,
): Promise<Map<string, Profile>> {
  const { data, error } = await supabase
    .from("memberships")
    .select("profiles(*)")
    .eq("organization_id", orgId);
  if (error) throw new Error(error.message);

  const map = new Map<string, Profile>();
  for (const row of data ?? []) {
    const prof = (Array.isArray(row.profiles)
      ? row.profiles[0]
      : row.profiles) as Profile | null;
    if (prof) map.set(prof.id, prof);
  }
  return map;
}

export async function isSupabaseActiveMember(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("memberships")
    .select("user_id, profiles!inner(is_active)")
    .eq("organization_id", orgId)
    .eq("user_id", userId)
    .eq("profiles.is_active", true)
    .maybeSingle();
  if (error) return false;
  return Boolean(data);
}

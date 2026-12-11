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

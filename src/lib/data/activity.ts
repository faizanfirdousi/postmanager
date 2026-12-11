import { getDb, mutate } from "../store";
import type { ActivityLog, Database, Profile } from "../types";
import { newId } from "../utils";

export interface ActivityInput {
  organization_id: string;
  post_id?: string | null;
  actor_id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  metadata?: Record<string, unknown>;
}

/** Append an activity row within an existing mutation transaction. */
export function appendActivity(db: Database, input: ActivityInput): void {
  db.activity_logs.unshift({
    id: newId(),
    organization_id: input.organization_id,
    post_id: input.post_id ?? null,
    actor_id: input.actor_id,
    action: input.action,
    entity_type: input.entity_type,
    entity_id: input.entity_id,
    metadata: input.metadata ?? {},
    created_at: new Date().toISOString(),
  });
}

/** Standalone activity write (own transaction). */
export function logActivity(input: ActivityInput): void {
  mutate((db) => appendActivity(db, input));
}

export interface ActivityEntry extends ActivityLog {
  actor?: Profile;
}

export function listActivity(
  orgId: string,
  opts: { postId?: string; limit?: number } = {},
): ActivityEntry[] {
  const db = getDb();
  const actors = new Map(db.profiles.map((p) => [p.id, p]));
  let rows = db.activity_logs.filter((a) => a.organization_id === orgId);
  if (opts.postId) rows = rows.filter((a) => a.post_id === opts.postId);
  rows = [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at));
  return rows.slice(0, opts.limit ?? 100).map((a) => ({
    ...a,
    actor: actors.get(a.actor_id),
  }));
}

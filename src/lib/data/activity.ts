import type { SupabaseClient } from "@supabase/supabase-js";
import { getDb, mutate } from "../store";
import { isMockMode, isSupabaseConfigured } from "../supabase/env";
import { createSupabaseServerClient } from "../supabase/server";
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

/** Append an activity row within an existing local store mutation. */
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

export async function insertSupabaseActivity(
  supabase: SupabaseClient,
  input: ActivityInput,
): Promise<void> {
  const { error } = await supabase.from("activity_logs").insert({
    organization_id: input.organization_id,
    post_id: input.post_id ?? null,
    actor_id: input.actor_id,
    action: input.action,
    entity_type: input.entity_type,
    entity_id: input.entity_id,
    metadata: input.metadata ?? {},
  });
  if (error) {
    console.error("[activity] Failed to record activity:", error.message);
  }
}

/** Standalone activity write (own transaction). */
export async function logActivity(input: ActivityInput): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await insertSupabaseActivity(supabase, input);
    return;
  }
  if (isMockMode()) {
    mutate((db) => appendActivity(db, input));
  }
}

export interface ActivityEntry extends ActivityLog {
  actor?: Profile;
}

export async function listActivity(
  orgId: string,
  opts: { postId?: string; limit?: number } = {},
): Promise<ActivityEntry[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("activity_logs")
      .select("*")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(opts.limit ?? 100);
    if (opts.postId) {
      query = query.eq("post_id", opts.postId);
    }

    const [{ data: rows, error }, { data: profiles }] = await Promise.all([
      query,
      supabase
        .from("memberships")
        .select("profiles(*)")
        .eq("organization_id", orgId),
    ]);
    if (error) throw new Error(error.message);

    const actors = new Map<string, Profile>();
    for (const row of profiles ?? []) {
      const prof = (Array.isArray(row.profiles)
        ? row.profiles[0]
        : row.profiles) as Profile | null;
      if (prof) actors.set(prof.id, prof);
    }

    return ((rows ?? []) as ActivityLog[]).map((a) => ({
      ...a,
      actor: actors.get(a.actor_id),
    }));
  }

  if (!isMockMode()) return [];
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

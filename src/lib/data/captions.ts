import type { SupabaseClient } from "@supabase/supabase-js";
import { isStaff } from "../permissions";
import { getDb, mutate } from "../store";
import { isMockMode, isSupabaseConfigured } from "../supabase/env";
import { createSupabaseServerClient } from "../supabase/server";
import type { Platform, PostCaption, SessionUser } from "../types";
import { newId } from "../utils";
import { appendActivity, insertSupabaseActivity } from "./activity";

/** Volunteers may contribute captions only if they own the caption task. */
function canWriteCaption(
  db: ReturnType<typeof getDb>,
  actor: SessionUser,
  postId: string,
): boolean {
  if (isStaff(actor.role)) return true;
  const captionTask = db.post_tasks.find(
    (t) => t.post_id === postId && t.task_type === "caption",
  );
  return captionTask?.assigned_to === actor.id;
}

async function canWriteCaptionSupabase(
  supabase: SupabaseClient,
  actor: SessionUser,
  postId: string,
): Promise<boolean> {
  if (isStaff(actor.role)) return true;
  const { data } = await supabase
    .from("post_tasks")
    .select("assigned_to")
    .eq("post_id", postId)
    .eq("task_type", "caption")
    .maybeSingle();
  return data?.assigned_to === actor.id;
}

export interface CaptionInput {
  caption_text: string;
  hashtags?: string | null;
}

/** Insert or update a caption. `platform === null` writes the general caption. */
export async function upsertCaption(
  actor: SessionUser,
  postId: string,
  platform: Platform | null,
  input: CaptionInput,
): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!(await canWriteCaptionSupabase(supabase, actor, postId))) {
      throw new Error("You are not allowed to edit captions for this post.");
    }

    let query = supabase
      .from("post_captions")
      .select("id")
      .eq("post_id", postId);
    query =
      platform === null
        ? query.is("platform", null)
        : query.eq("platform", platform);
    const { data: existing, error: fetchError } = await query.maybeSingle();
    if (fetchError) throw new Error(fetchError.message);

    const payload = {
      caption_text: input.caption_text.trim(),
      hashtags: input.hashtags?.trim() || null,
      updated_by: actor.id,
    };

    if (existing) {
      const { error } = await supabase
        .from("post_captions")
        .update(payload)
        .eq("id", existing.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabase.from("post_captions").insert({
        post_id: postId,
        platform,
        ...payload,
      });
      if (error) throw new Error(error.message);
    }

    await insertSupabaseActivity(supabase, {
      organization_id: actor.organization_id,
      post_id: postId,
      actor_id: actor.id,
      action: "caption.updated",
      entity_type: "post_caption",
      entity_id: postId,
      metadata: { platform: platform ?? "general" },
    });
    return;
  }

  if (!isMockMode()) throw new Error("Database is not configured.");

  mutate((db) => {
    if (!canWriteCaption(db, actor, postId)) {
      throw new Error("You are not allowed to edit captions for this post.");
    }
    const now = new Date().toISOString();
    const existing = db.post_captions.find(
      (c) => c.post_id === postId && c.platform === platform,
    );
    if (existing) {
      existing.caption_text = input.caption_text.trim();
      existing.hashtags = input.hashtags?.trim() || null;
      existing.updated_by = actor.id;
      existing.updated_at = now;
    } else {
      db.post_captions.push({
        id: newId(),
        post_id: postId,
        platform,
        caption_text: input.caption_text.trim(),
        hashtags: input.hashtags?.trim() || null,
        updated_by: actor.id,
        created_at: now,
        updated_at: now,
      });
    }
    appendActivity(db, {
      organization_id: actor.organization_id,
      post_id: postId,
      actor_id: actor.id,
      action: "caption.updated",
      entity_type: "post_caption",
      entity_id: postId,
      metadata: { platform: platform ?? "general" },
    });
  });
}

export async function deleteCaption(
  actor: SessionUser,
  captionId: string,
): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: captionRow, error: fetchError } = await supabase
      .from("post_captions")
      .select("*")
      .eq("id", captionId)
      .maybeSingle();
    if (fetchError) throw new Error(fetchError.message);
    if (!captionRow) return;

    const caption = captionRow as PostCaption;
    if (!(await canWriteCaptionSupabase(supabase, actor, caption.post_id))) {
      throw new Error("You are not allowed to edit captions for this post.");
    }

    const { error: deleteError } = await supabase
      .from("post_captions")
      .delete()
      .eq("id", captionId);
    if (deleteError) throw new Error(deleteError.message);

    await insertSupabaseActivity(supabase, {
      organization_id: actor.organization_id,
      post_id: caption.post_id,
      actor_id: actor.id,
      action: "caption.removed",
      entity_type: "post_caption",
      entity_id: captionId,
      metadata: { platform: caption.platform ?? "general" },
    });
    return;
  }

  if (!isMockMode()) throw new Error("Database is not configured.");

  mutate((db) => {
    const caption = db.post_captions.find((c) => c.id === captionId);
    if (!caption) return;
    if (!canWriteCaption(db, actor, caption.post_id)) {
      throw new Error("You are not allowed to edit captions for this post.");
    }
    db.post_captions = db.post_captions.filter((c) => c.id !== captionId);
    appendActivity(db, {
      organization_id: actor.organization_id,
      post_id: caption.post_id,
      actor_id: actor.id,
      action: "caption.removed",
      entity_type: "post_caption",
      entity_id: captionId,
      metadata: { platform: caption.platform ?? "general" },
    });
  });
}

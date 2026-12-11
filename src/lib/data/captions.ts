import { getDb, mutate } from "../store";
import { isStaff } from "../permissions";
import type { Platform, SessionUser } from "../types";
import { newId } from "../utils";
import { appendActivity } from "./activity";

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

export interface CaptionInput {
  caption_text: string;
  hashtags?: string | null;
}

/** Insert or update a caption. `platform === null` writes the general caption. */
export function upsertCaption(
  actor: SessionUser,
  postId: string,
  platform: Platform | null,
  input: CaptionInput,
): void {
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

export function deleteCaption(actor: SessionUser, captionId: string): void {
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

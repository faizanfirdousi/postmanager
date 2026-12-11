import { mutate } from "../store";
import { canReview } from "../permissions";
import type { SessionUser, TaskType } from "../types";
import { appendActivity } from "./activity";

/** Move a post into review. Requires design + caption to be complete. */
export function submitForReview(actor: SessionUser, postId: string): void {
  mutate((db) => {
    const post = db.content_posts.find((p) => p.id === postId);
    if (!post) throw new Error("Post not found");
    const tasks = db.post_tasks.filter((t) => t.post_id === postId);
    const design = tasks.find((t) => t.task_type === "design");
    const caption = tasks.find((t) => t.task_type === "caption");
    if (design?.status !== "completed" || caption?.status !== "completed") {
      throw new Error(
        "Design and caption tasks must be completed before submitting for review.",
      );
    }
    if (post.approval_status === "approved") {
      throw new Error("This post has already been approved.");
    }
    const now = new Date().toISOString();
    post.approval_status = "pending_review";
    post.approval_note = null;
    post.updated_at = now;

    const review = tasks.find((t) => t.task_type === "review");
    if (review) {
      review.status = "in_progress";
      review.blocked_reason = null;
      review.updated_at = now;
    }

    appendActivity(db, {
      organization_id: actor.organization_id,
      post_id: postId,
      actor_id: actor.id,
      action: "post.submitted_for_review",
      entity_type: "post",
      entity_id: postId,
      metadata: {},
    });
  });
}

export function approvePost(actor: SessionUser, postId: string): void {
  if (!canReview(actor.role)) {
    throw new Error("You are not allowed to review content.");
  }
  mutate((db) => {
    const post = db.content_posts.find((p) => p.id === postId);
    if (!post) throw new Error("Post not found");
    const tasks = db.post_tasks.filter((t) => t.post_id === postId);
    const design = tasks.find((t) => t.task_type === "design");
    const caption = tasks.find((t) => t.task_type === "caption");
    if (design?.status !== "completed" || caption?.status !== "completed") {
      throw new Error("Design and caption must be completed before approval.");
    }

    const now = new Date().toISOString();
    post.approval_status = "approved";
    post.approval_note = null;
    post.updated_at = now;

    const review = tasks.find((t) => t.task_type === "review");
    if (review) {
      review.status = "completed";
      review.completed_at = now;
      review.completed_by = actor.id;
      review.blocked_reason = null;
      review.updated_at = now;
    }

    appendActivity(db, {
      organization_id: actor.organization_id,
      post_id: postId,
      actor_id: actor.id,
      action: "post.approved",
      entity_type: "post",
      entity_id: postId,
      metadata: {},
    });
  });
}

/** Request changes and reopen the relevant production task(s). */
export function requestChanges(
  actor: SessionUser,
  postId: string,
  reason: string,
  targets: TaskType[] = [],
): void {
  if (!canReview(actor.role)) {
    throw new Error("You are not allowed to review content.");
  }
  if (!reason.trim()) throw new Error("A reason is required when requesting changes.");

  mutate((db) => {
    const post = db.content_posts.find((p) => p.id === postId);
    if (!post) throw new Error("Post not found");
    const now = new Date().toISOString();

    const reopen = targets.length > 0 ? targets : (["design", "caption"] as TaskType[]);
    const tasks = db.post_tasks.filter((t) => t.post_id === postId);
    for (const task of tasks) {
      if (reopen.includes(task.task_type) && task.status === "completed") {
        task.status = "in_progress";
        task.completed_at = null;
        task.completed_by = null;
        task.updated_at = now;
      }
    }
    const review = tasks.find((t) => t.task_type === "review");
    if (review) {
      review.status = "in_progress";
      review.updated_at = now;
    }

    post.approval_status = "changes_requested";
    post.approval_note = reason.trim();
    post.updated_at = now;

    appendActivity(db, {
      organization_id: actor.organization_id,
      post_id: postId,
      actor_id: actor.id,
      action: "post.changes_requested",
      entity_type: "post",
      entity_id: postId,
      metadata: { reason: reason.trim(), reopened: reopen },
    });
  });
}

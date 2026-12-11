"use server";

import { revalidatePath } from "next/cache";
import { approvePost, requestChanges, submitForReview } from "@/lib/data/review";
import {
  actionError,
  actionOk,
  errorMessage,
  field,
  type ActionResult,
} from "@/lib/form";
import { requireUser } from "@/lib/session";
import { TASK_TYPES, type TaskType } from "@/lib/types";

function revalidatePost(postId: string): void {
  revalidatePath(`/posts/${postId}`);
  revalidatePath("/posts");
  revalidatePath("/dashboard");
}

export async function submitForReviewAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser();
  const postId = field(formData, "postId");
  if (!postId) return actionError("Missing post reference.");

  try {
    submitForReview(user, postId);
  } catch (err) {
    return actionError(errorMessage(err, "Could not submit for review."));
  }

  revalidatePost(postId);
  return actionOk("Submitted for review.");
}

export async function approvePostAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser();
  const postId = field(formData, "postId");
  if (!postId) return actionError("Missing post reference.");

  try {
    approvePost(user, postId);
  } catch (err) {
    return actionError(errorMessage(err, "Could not approve the post."));
  }

  revalidatePost(postId);
  return actionOk("Post approved.");
}

export async function requestChangesAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser();
  const postId = field(formData, "postId");
  const reason = field(formData, "reason");
  const targets = formData
    .getAll("targets")
    .map(String)
    .filter((t): t is TaskType => TASK_TYPES.includes(t as TaskType));

  if (!postId) return actionError("Missing post reference.");
  if (!reason) return actionError("Describe the changes needed.");

  try {
    requestChanges(user, postId, reason, targets);
  } catch (err) {
    return actionError(errorMessage(err, "Could not request changes."));
  }

  revalidatePost(postId);
  return actionOk("Changes requested.");
}

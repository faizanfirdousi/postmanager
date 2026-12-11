"use server";

import { revalidatePath } from "next/cache";
import { assignTask, updateTaskStatus } from "@/lib/data/tasks";
import {
  actionError,
  actionOk,
  errorMessage,
  field,
  type ActionResult,
} from "@/lib/form";
import { requireUser } from "@/lib/session";
import { TASK_STATUSES, type TaskStatus } from "@/lib/types";

function revalidatePost(postId: string | null): void {
  revalidatePath("/dashboard");
  revalidatePath("/my-tasks");
  revalidatePath("/posts");
  if (postId) revalidatePath(`/posts/${postId}`);
}

export async function updateTaskStatusAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser();
  const taskId = field(formData, "taskId");
  const postId = field(formData, "postId");
  const status = field(formData, "status") as TaskStatus | null;
  const reason = field(formData, "reason");

  if (!taskId || !status || !TASK_STATUSES.includes(status)) {
    return actionError("Invalid task update.");
  }

  try {
    await updateTaskStatus(user, taskId, status, { reason });
  } catch (err) {
    return actionError(errorMessage(err, "Could not update the task."));
  }

  revalidatePost(postId);
  return actionOk("Task updated.");
}

export async function assignTaskAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser();
  const taskId = field(formData, "taskId");
  const postId = field(formData, "postId");
  const assigneeId = field(formData, "assigneeId");

  if (!taskId) return actionError("Invalid task assignment.");

  try {
    await assignTask(user, taskId, assigneeId);
  } catch (err) {
    return actionError(errorMessage(err, "Could not assign the task."));
  }

  revalidatePost(postId);
  return actionOk("Assignment updated.");
}

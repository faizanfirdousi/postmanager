"use server";

import { revalidatePath } from "next/cache";
import {
  assignPublisher,
  updatePublication,
} from "@/lib/data/publications";
import {
  actionError,
  actionOk,
  errorMessage,
  field,
  type ActionResult,
} from "@/lib/form";
import { requireUser } from "@/lib/session";
import {
  PUBLICATION_STATUSES,
  type PublicationStatus,
} from "@/lib/types";

function revalidatePost(postId: string | null): void {
  revalidatePath("/dashboard");
  revalidatePath("/my-tasks");
  revalidatePath("/posts");
  revalidatePath("/calendar");
  if (postId) revalidatePath(`/posts/${postId}`);
}

export async function updatePublicationAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser();
  const pubId = field(formData, "pubId");
  const postId = field(formData, "postId");
  const status = field(formData, "status") as PublicationStatus | null;
  const url = field(formData, "url");
  const notes = field(formData, "notes");

  if (!pubId || !status || !PUBLICATION_STATUSES.includes(status)) {
    return actionError("Invalid publishing update.");
  }

  try {
    await updatePublication(user, pubId, { status, url, notes });
  } catch (err) {
    return actionError(errorMessage(err, "Could not update publishing status."));
  }

  revalidatePost(postId);
  return actionOk("Publishing status updated.");
}

export async function assignPublisherAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser();
  const pubId = field(formData, "pubId");
  const postId = field(formData, "postId");
  const assigneeId = field(formData, "assigneeId");

  if (!pubId) return actionError("Invalid publishing assignment.");

  try {
    await assignPublisher(user, pubId, assigneeId);
  } catch (err) {
    return actionError(errorMessage(err, "Could not update the assignment."));
  }

  revalidatePost(postId);
  return actionOk("Assignment updated.");
}

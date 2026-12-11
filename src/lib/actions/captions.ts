"use server";

import { revalidatePath } from "next/cache";
import { deleteCaption, upsertCaption } from "@/lib/data/captions";
import {
  actionError,
  actionOk,
  errorMessage,
  field,
  type ActionResult,
} from "@/lib/form";
import { requireUser } from "@/lib/session";
import { PLATFORMS, type Platform } from "@/lib/types";

export async function saveCaptionAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser();
  const postId = field(formData, "postId");
  const platformRaw = field(formData, "platform");
  const captionText = field(formData, "captionText");
  const hashtags = field(formData, "hashtags");

  if (!postId) return actionError("Missing post reference.");
  if (!captionText) return actionError("Caption text cannot be empty.");

  let platform: Platform | null = null;
  if (platformRaw) {
    if (!PLATFORMS.includes(platformRaw as Platform)) {
      return actionError("Unknown platform.");
    }
    platform = platformRaw as Platform;
  }

  try {
    await upsertCaption(user, postId, platform, {
      caption_text: captionText,
      hashtags,
    });
  } catch (err) {
    return actionError(errorMessage(err, "Could not save the caption."));
  }

  revalidatePath(`/posts/${postId}`);
  return actionOk("Caption saved.");
}

export async function deleteCaptionAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser();
  const captionId = field(formData, "captionId");
  const postId = field(formData, "postId");
  if (!captionId) return actionError("Invalid caption.");

  try {
    await deleteCaption(user, captionId);
  } catch (err) {
    return actionError(errorMessage(err, "Could not remove the caption."));
  }

  if (postId) revalidatePath(`/posts/${postId}`);
  return actionOk("Caption removed.");
}

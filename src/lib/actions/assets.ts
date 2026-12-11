"use server";

import { revalidatePath } from "next/cache";
import { addAsset, removeAsset } from "@/lib/data/assets";
import {
  actionError,
  actionOk,
  errorMessage,
  field,
  type ActionResult,
} from "@/lib/form";
import { requireUser } from "@/lib/session";
import { ASSET_TYPES, type AssetType } from "@/lib/types";

export async function uploadAssetAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser();
  const postId = field(formData, "postId");
  const assetTypeRaw = field(formData, "assetType") ?? "other";
  const file = formData.get("file");

  if (!postId) return actionError("Missing post reference.");
  if (!(file instanceof File) || file.size === 0) {
    return actionError("Choose a file to upload.");
  }
  if (!ASSET_TYPES.includes(assetTypeRaw as AssetType)) {
    return actionError("Choose an asset type.");
  }

  try {
    await addAsset(user, postId, assetTypeRaw as AssetType, file);
  } catch (err) {
    return actionError(errorMessage(err, "Could not upload the file."));
  }

  revalidatePath(`/posts/${postId}`);
  return actionOk("Asset uploaded.");
}

export async function removeAssetAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser();
  const assetId = field(formData, "assetId");
  const postId = field(formData, "postId");
  if (!assetId) return actionError("Invalid asset.");

  try {
    removeAsset(user, assetId);
  } catch (err) {
    return actionError(errorMessage(err, "Could not remove the asset."));
  }

  if (postId) revalidatePath(`/posts/${postId}`);
  return actionOk("Asset removed.");
}

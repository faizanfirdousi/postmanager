"use server";

import { revalidatePath } from "next/cache";
import {
  addAsset,
  prepareAssetUpload,
  recordUploadedAsset,
  removeAsset,
  type SignedUploadTarget,
} from "@/lib/data/assets";
import {
  actionError,
  actionOk,
  errorMessage,
  field,
  type ActionResult,
} from "@/lib/form";
import { requireUser } from "@/lib/session";
import { ASSET_TYPES, type AssetType } from "@/lib/types";

export async function prepareAssetUploadAction(input: {
  postId: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
}): Promise<
  | { ok: true; target: SignedUploadTarget }
  | { ok: false; error: string }
> {
  const user = await requireUser();
  try {
    const target = await prepareAssetUpload(
      user,
      input.postId,
      input.fileName,
      input.mimeType,
      input.fileSize,
    );
    return { ok: true, target };
  } catch (err) {
    return {
      ok: false,
      error: errorMessage(err, "Could not prepare file upload."),
    };
  }
}

export async function completeAssetUploadAction(input: {
  assetId: string;
  postId: string;
  storagePath: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  assetType: AssetType;
}): Promise<ActionResult> {
  const user = await requireUser();
  if (!ASSET_TYPES.includes(input.assetType)) {
    return actionError("Choose an asset type.");
  }
  try {
    await recordUploadedAsset(user, input);
  } catch (err) {
    return actionError(errorMessage(err, "Could not record the uploaded asset."));
  }

  revalidatePath(`/posts/${input.postId}`);
  return actionOk("Asset uploaded.");
}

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
    await removeAsset(user, assetId);
  } catch (err) {
    return actionError(errorMessage(err, "Could not remove the asset."));
  }

  if (postId) revalidatePath(`/posts/${postId}`);
  return actionOk("Asset removed.");
}

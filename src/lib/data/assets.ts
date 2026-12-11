import { getDb, mutate } from "../store";
import { isStaff } from "../permissions";
import { ALLOWED_UPLOAD_MIME, MAX_UPLOAD_BYTES } from "../constants";
import type { AssetType, PostAsset, Profile, SessionUser } from "../types";
import { newId } from "../utils";
import { appendActivity } from "./activity";
import { isMember, profileMap } from "./shared";
import { deleteUpload, writeUpload } from "./storage";

export interface AssetWithUploader extends PostAsset {
  uploader?: Profile;
}

function canWriteAssets(
  db: ReturnType<typeof getDb>,
  actor: SessionUser,
  postId: string,
): boolean {
  if (isStaff(actor.role)) return true;
  return db.post_tasks.some(
    (t) =>
      t.post_id === postId &&
      (t.task_type === "design" || t.task_type === "caption") &&
      t.assigned_to === actor.id,
  );
}

export function listAssetsForPost(postId: string): AssetWithUploader[] {
  const db = getDb();
  const profiles = profileMap(db);
  return db.post_assets
    .filter((a) => a.post_id === postId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((a) => ({ ...a, uploader: profiles.get(a.uploaded_by) }));
}

export function getAsset(id: string): PostAsset | null {
  return getDb().post_assets.find((a) => a.id === id) ?? null;
}

/** Validate and store an uploaded file plus its metadata row. */
export async function addAsset(
  actor: SessionUser,
  postId: string,
  assetType: AssetType,
  file: File,
): Promise<PostAsset> {
  const db = getDb();
  if (!isMember(db, actor.organization_id, actor.id)) {
    throw new Error("You are not a member of this workspace.");
  }
  if (!canWriteAssets(db, actor, postId)) {
    throw new Error("You are not allowed to upload assets for this post.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("File exceeds the 10 MB upload limit.");
  }
  if (!ALLOWED_UPLOAD_MIME.includes(file.type as (typeof ALLOWED_UPLOAD_MIME)[number])) {
    throw new Error("Unsupported file type. Allowed: PNG, JPEG, WebP, GIF, PDF.");
  }

  const id = newId();
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeUpload(id, buffer);

  return mutate((d) => {
    const now = new Date().toISOString();
    const asset: PostAsset = {
      id,
      post_id: postId,
      uploaded_by: actor.id,
      file_name: file.name.slice(0, 200),
      storage_path: id,
      mime_type: file.type,
      file_size: file.size,
      asset_type: assetType,
      created_at: now,
    };
    d.post_assets.push(asset);
    appendActivity(d, {
      organization_id: actor.organization_id,
      post_id: postId,
      actor_id: actor.id,
      action: "asset.uploaded",
      entity_type: "post_asset",
      entity_id: asset.id,
      metadata: { file_name: asset.file_name, asset_type: assetType },
    });
    return asset;
  });
}

export function removeAsset(actor: SessionUser, assetId: string): void {
  const asset = getAsset(assetId);
  if (!asset) return;
  mutate((db) => {
    if (!canWriteAssets(db, actor, asset.post_id)) {
      throw new Error("You are not allowed to remove assets for this post.");
    }
    db.post_assets = db.post_assets.filter((a) => a.id !== assetId);
    appendActivity(db, {
      organization_id: actor.organization_id,
      post_id: asset.post_id,
      actor_id: actor.id,
      action: "asset.removed",
      entity_type: "post_asset",
      entity_id: assetId,
      metadata: { file_name: asset.file_name },
    });
  });
  void deleteUpload(asset.storage_path);
}

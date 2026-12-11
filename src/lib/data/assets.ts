import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ALLOWED_UPLOAD_MIME,
  MAX_UPLOAD_BYTES,
  STORAGE_BUCKET,
} from "../constants";
import { isStaff } from "../permissions";
import { getDb, mutate } from "../store";
import { isMockMode, isSupabaseConfigured } from "../supabase/env";
import { createSupabaseServerClient } from "../supabase/server";
import type { AssetType, PostAsset, Profile, SessionUser } from "../types";
import { newId } from "../utils";
import { appendActivity, insertSupabaseActivity } from "./activity";
import {
  fetchOrgProfileMap,
  isMember,
  isSupabaseActiveMember,
  profileMap,
} from "./shared";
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

async function canWriteAssetsSupabase(
  supabase: SupabaseClient,
  actor: SessionUser,
  postId: string,
): Promise<boolean> {
  if (isStaff(actor.role)) return true;
  const { data } = await supabase
    .from("post_tasks")
    .select("id")
    .eq("post_id", postId)
    .in("task_type", ["design", "caption"])
    .eq("assigned_to", actor.id)
    .limit(1);
  return (data?.length ?? 0) > 0;
}

function sanitizeFileName(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "asset";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  return cleaned || "asset";
}

function validateFileMeta(size: number, mimeType: string): void {
  if (size <= 0) {
    throw new Error("Choose a non-empty file to upload.");
  }
  if (size > MAX_UPLOAD_BYTES) {
    throw new Error("File exceeds the 10 MB upload limit.");
  }
  if (
    !ALLOWED_UPLOAD_MIME.includes(
      mimeType as (typeof ALLOWED_UPLOAD_MIME)[number],
    )
  ) {
    throw new Error("Unsupported file type. Allowed: PNG, JPEG, WebP, GIF, PDF.");
  }
}

export async function listAssetsForPost(
  postId: string,
): Promise<AssetWithUploader[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: postRow } = await supabase
      .from("content_posts")
      .select("organization_id")
      .eq("id", postId)
      .maybeSingle();
    if (!postRow) return [];

    const [{ data: rows, error }, profiles] = await Promise.all([
      supabase
        .from("post_assets")
        .select("*")
        .eq("post_id", postId)
        .order("created_at", { ascending: false }),
      fetchOrgProfileMap(supabase, postRow.organization_id),
    ]);
    if (error) throw new Error(error.message);

    return ((rows ?? []) as PostAsset[]).map((a) => ({
      ...a,
      uploader: profiles.get(a.uploaded_by),
    }));
  }

  if (!isMockMode()) return [];
  const db = getDb();
  const profiles = profileMap(db);
  return db.post_assets
    .filter((a) => a.post_id === postId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((a) => ({ ...a, uploader: profiles.get(a.uploaded_by) }));
}

export async function getAsset(id: string): Promise<PostAsset | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("post_assets")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as PostAsset | null) ?? null;
  }

  if (!isMockMode()) return null;
  return getDb().post_assets.find((a) => a.id === id) ?? null;
}

export interface SignedUploadTarget {
  assetId: string;
  storagePath: string;
  token: string;
}

/** Issue a short-lived signed upload URL directly to Supabase Storage (bypasses Vercel 4.5 MB payload cap). */
export async function prepareAssetUpload(
  actor: SessionUser,
  postId: string,
  fileName: string,
  mimeType: string,
  fileSize: number,
): Promise<SignedUploadTarget> {
  if (!isSupabaseConfigured()) {
    throw new Error("Signed uploads require Supabase Storage.");
  }
  const supabase = await createSupabaseServerClient();
  if (!(await isSupabaseActiveMember(supabase, actor.organization_id, actor.id))) {
    throw new Error("You are not a member of this workspace.");
  }
  if (!(await canWriteAssetsSupabase(supabase, actor, postId))) {
    throw new Error("You are not allowed to upload assets for this post.");
  }
  validateFileMeta(fileSize, mimeType);

  const assetId = newId();
  const safeName = sanitizeFileName(fileName);
  const storagePath = `${actor.organization_id}/${postId}/${assetId}-${safeName}`;

  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUploadUrl(storagePath);
  if (error || !data) {
    throw new Error(error?.message ?? "Could not create upload URL.");
  }

  return {
    assetId,
    storagePath,
    token: data.token,
  };
}

/** Persist the metadata row after a client completes a direct signed upload. */
export async function recordUploadedAsset(
  actor: SessionUser,
  input: {
    assetId: string;
    postId: string;
    storagePath: string;
    fileName: string;
    mimeType: string;
    fileSize: number;
    assetType: AssetType;
  },
): Promise<PostAsset> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase is not configured.");
  }
  const supabase = await createSupabaseServerClient();
  if (!(await isSupabaseActiveMember(supabase, actor.organization_id, actor.id))) {
    throw new Error("You are not a member of this workspace.");
  }
  if (!(await canWriteAssetsSupabase(supabase, actor, input.postId))) {
    throw new Error("You are not allowed to upload assets for this post.");
  }
  validateFileMeta(input.fileSize, input.mimeType);

  const expectedPrefix = `${actor.organization_id}/${input.postId}/`;
  if (!input.storagePath.startsWith(expectedPrefix)) {
    throw new Error("Invalid asset storage path.");
  }

  const { data: asset, error } = await supabase
    .from("post_assets")
    .insert({
      id: input.assetId,
      post_id: input.postId,
      uploaded_by: actor.id,
      file_name: input.fileName.slice(0, 200),
      storage_path: input.storagePath,
      mime_type: input.mimeType,
      file_size: input.fileSize,
      asset_type: input.assetType,
    })
    .select("*")
    .single();
  if (error || !asset) {
    throw new Error(error?.message ?? "Could not record asset metadata.");
  }

  await insertSupabaseActivity(supabase, {
    organization_id: actor.organization_id,
    post_id: input.postId,
    actor_id: actor.id,
    action: "asset.uploaded",
    entity_type: "post_asset",
    entity_id: (asset as PostAsset).id,
    metadata: {
      file_name: (asset as PostAsset).file_name,
      asset_type: input.assetType,
    },
  });

  return asset as PostAsset;
}

/** Validate and store an uploaded file plus its metadata row (Server Action path). */
export async function addAsset(
  actor: SessionUser,
  postId: string,
  assetType: AssetType,
  file: File,
): Promise<PostAsset> {
  validateFileMeta(file.size, file.type);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!(await isSupabaseActiveMember(supabase, actor.organization_id, actor.id))) {
      throw new Error("You are not a member of this workspace.");
    }
    if (!(await canWriteAssetsSupabase(supabase, actor, postId))) {
      throw new Error("You are not allowed to upload assets for this post.");
    }

    const assetId = newId();
    const safeName = sanitizeFileName(file.name);
    const storagePath = `${actor.organization_id}/${postId}/${assetId}-${safeName}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: false,
      });
    if (uploadError) throw new Error(uploadError.message);

    const { data: asset, error: insertError } = await supabase
      .from("post_assets")
      .insert({
        id: assetId,
        post_id: postId,
        uploaded_by: actor.id,
        file_name: file.name.slice(0, 200),
        storage_path: storagePath,
        mime_type: file.type,
        file_size: file.size,
        asset_type: assetType,
      })
      .select("*")
      .single();
    if (insertError || !asset) {
      await supabase.storage.from(STORAGE_BUCKET).remove([storagePath]);
      throw new Error(insertError?.message ?? "Could not save asset metadata.");
    }

    await insertSupabaseActivity(supabase, {
      organization_id: actor.organization_id,
      post_id: postId,
      actor_id: actor.id,
      action: "asset.uploaded",
      entity_type: "post_asset",
      entity_id: assetId,
      metadata: { file_name: file.name.slice(0, 200), asset_type: assetType },
    });

    return asset as PostAsset;
  }

  if (!isMockMode()) throw new Error("Storage is not configured.");

  const db = getDb();
  if (!isMember(db, actor.organization_id, actor.id)) {
    throw new Error("You are not a member of this workspace.");
  }
  if (!canWriteAssets(db, actor, postId)) {
    throw new Error("You are not allowed to upload assets for this post.");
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

export async function removeAsset(
  actor: SessionUser,
  assetId: string,
): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: assetRow, error: fetchError } = await supabase
      .from("post_assets")
      .select("*")
      .eq("id", assetId)
      .maybeSingle();
    if (fetchError) throw new Error(fetchError.message);
    if (!assetRow) return;

    const asset = assetRow as PostAsset;
    if (!(await canWriteAssetsSupabase(supabase, actor, asset.post_id))) {
      throw new Error("You are not allowed to remove assets for this post.");
    }

    const { error: deleteError } = await supabase
      .from("post_assets")
      .delete()
      .eq("id", assetId);
    if (deleteError) throw new Error(deleteError.message);

    await supabase.storage.from(STORAGE_BUCKET).remove([asset.storage_path]);

    await insertSupabaseActivity(supabase, {
      organization_id: actor.organization_id,
      post_id: asset.post_id,
      actor_id: actor.id,
      action: "asset.removed",
      entity_type: "post_asset",
      entity_id: assetId,
      metadata: { file_name: asset.file_name },
    });
    return;
  }

  if (!isMockMode()) throw new Error("Storage is not configured.");

  const asset = await getAsset(assetId);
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

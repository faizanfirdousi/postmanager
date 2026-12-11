"use client";

import { useRef, useState } from "react";
import { Download, FileText, Image as ImageIcon, Paperclip, Trash2, Upload } from "lucide-react";
import { ActionForm } from "@/components/app/action-form";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import {
  completeAssetUploadAction,
  prepareAssetUploadAction,
  removeAssetAction,
  uploadAssetAction,
} from "@/lib/actions/assets";
import {
  ASSET_TYPE_LABELS,
  MAX_UPLOAD_BYTES,
  STORAGE_BUCKET,
} from "@/lib/constants";
import type { AssetWithUploader } from "@/lib/data/assets";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { ASSET_TYPES, type AssetType } from "@/lib/types";
import { formatFileSize, formatRelative } from "@/lib/utils";

function AssetIcon({ mime }: { mime: string }) {
  if (mime.startsWith("image/")) return <ImageIcon className="h-4 w-4" />;
  if (mime === "application/pdf") return <FileText className="h-4 w-4" />;
  return <Paperclip className="h-4 w-4" />;
}

const USE_DIRECT_SUPABASE_UPLOAD = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);

function DirectUploadForm({ postId }: { postId: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const file = fd.get("file");
    const assetType = (fd.get("assetType") as AssetType) || "other";

    if (!(file instanceof File) || file.size === 0) {
      setMessage({ ok: false, text: "Choose a file to upload." });
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setMessage({ ok: false, text: "File exceeds the 10 MB upload limit." });
      return;
    }

    setBusy(true);
    setMessage(null);
    try {
      const prep = await prepareAssetUploadAction({
        postId,
        fileName: file.name,
        mimeType: file.type,
        fileSize: file.size,
      });
      if (!prep.ok) {
        setMessage({ ok: false, text: prep.error });
        return;
      }

      const supabase = createSupabaseBrowserClient();
      const { error: uploadError } = await supabase.storage
        .from(STORAGE_BUCKET)
        .uploadToSignedUrl(prep.target.storagePath, prep.target.token, file, {
          contentType: file.type,
        });
      if (uploadError) {
        setMessage({ ok: false, text: uploadError.message });
        return;
      }

      const done = await completeAssetUploadAction({
        assetId: prep.target.assetId,
        postId,
        storagePath: prep.target.storagePath,
        fileName: file.name,
        mimeType: file.type,
        fileSize: file.size,
        assetType,
      });
      if (!done.ok) {
        setMessage({ ok: false, text: done.error ?? "Upload failed." });
        return;
      }

      formRef.current?.reset();
      setMessage({ ok: true, text: done.message ?? "Asset uploaded." });
    } catch (err) {
      setMessage({
        ok: false,
        text: err instanceof Error ? err.message : "Could not upload the file.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      className="space-y-3 rounded-lg border bg-card p-4"
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
        <Field
          label="File"
          htmlFor="asset-file"
          hint="PNG, JPEG, WebP, GIF or PDF · max 10 MB"
        >
          <Input
            id="asset-file"
            name="file"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
            required
          />
        </Field>
        <Field label="Type" htmlFor="asset-type">
          <Select id="asset-type" name="assetType" defaultValue="design">
            {ASSET_TYPES.map((t) => (
              <option key={t} value={t}>
                {ASSET_TYPE_LABELS[t]}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" size="sm" disabled={busy}>
          <Upload className="h-3.5 w-3.5" />
          {busy ? "Uploading..." : "Upload asset"}
        </Button>
        {message ? (
          <span
            className={
              message.ok
                ? "text-xs text-[#2d7d46]"
                : "text-xs text-[#b93829]"
            }
          >
            {message.text}
          </span>
        ) : null}
      </div>
    </form>
  );
}

export function AssetManager({
  postId,
  assets,
  canEdit,
}: {
  postId: string;
  assets: AssetWithUploader[];
  canEdit: boolean;
}) {
  return (
    <div className="space-y-4">
      {canEdit ? (
        USE_DIRECT_SUPABASE_UPLOAD ? (
          <DirectUploadForm postId={postId} />
        ) : (
          <ActionForm
            action={uploadAssetAction}
            submitLabel="Upload asset"
            submitVariant="outline"
            submitSize="sm"
            submitRowClassName="mt-0"
            className="rounded-lg border bg-card p-4"
          >
            <input type="hidden" name="postId" value={postId} />
            <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
              <Field
                label="File"
                htmlFor="asset-file"
                hint="PNG, JPEG, WebP, GIF or PDF · max 10 MB"
              >
                <Input
                  id="asset-file"
                  name="file"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
                  required
                />
              </Field>
              <Field label="Type" htmlFor="asset-type">
                <Select id="asset-type" name="assetType" defaultValue="design">
                  {ASSET_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {ASSET_TYPE_LABELS[t]}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </ActionForm>
        )
      ) : null}

      {assets.length === 0 ? (
        <p className="rounded-xl border border-dashed bg-card/50 px-4 py-6 text-center text-sm text-muted-foreground">
          No assets uploaded yet.
        </p>
      ) : (
        <ul className="space-y-2">
          {assets.map((asset) => (
            <li
              key={asset.id}
              className="flex items-center gap-3 rounded-lg border bg-card p-3"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <AssetIcon mime={asset.mime_type} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{asset.file_name}</p>
                <p className="text-xs text-muted-foreground">
                  {ASSET_TYPE_LABELS[asset.asset_type]} ·{" "}
                  {formatFileSize(asset.file_size)} ·{" "}
                  {asset.uploader?.full_name ?? "Unknown"} ·{" "}
                  {formatRelative(asset.created_at)}
                </p>
              </div>
              <a
                href={`/api/assets/${asset.id}`}
                download={asset.file_name}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--color-input)] bg-card px-3 text-xs font-medium hover:bg-muted"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </a>
              {canEdit ? (
                <ActionForm
                  action={removeAssetAction}
                  submitLabel=""
                  submitVariant="ghost"
                  submitSize="icon"
                  submitIcon={<Trash2 className="h-4 w-4 text-red-600" />}
                  submitRowClassName="mt-0"
                >
                  <input type="hidden" name="assetId" value={asset.id} />
                  <input type="hidden" name="postId" value={postId} />
                </ActionForm>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

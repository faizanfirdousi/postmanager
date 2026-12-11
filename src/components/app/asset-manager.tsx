"use client";

import { Download, FileText, Image as ImageIcon, Paperclip, Trash2 } from "lucide-react";
import { ActionForm } from "@/components/app/action-form";
import { Field, Input, Select } from "@/components/ui/form";
import { removeAssetAction, uploadAssetAction } from "@/lib/actions/assets";
import { ASSET_TYPE_LABELS } from "@/lib/constants";
import type { AssetWithUploader } from "@/lib/data/assets";
import { ASSET_TYPES } from "@/lib/types";
import { formatFileSize, formatRelative } from "@/lib/utils";

function AssetIcon({ mime }: { mime: string }) {
  if (mime.startsWith("image/")) return <ImageIcon className="h-4 w-4" />;
  if (mime === "application/pdf") return <FileText className="h-4 w-4" />;
  return <Paperclip className="h-4 w-4" />;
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
        <ActionForm
          action={uploadAssetAction}
          submitLabel="Upload asset"
          submitVariant="outline"
          submitSize="sm"
          submitRowClassName="mt-0"
          className="rounded-xl border bg-card p-4 shadow-sm"
        >
          <input type="hidden" name="postId" value={postId} />
          <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
            <Field label="File" htmlFor="asset-file" hint="PNG, JPEG, WebP, GIF or PDF · max 10 MB">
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
              className="flex items-center gap-3 rounded-xl border bg-card p-3 shadow-sm"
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

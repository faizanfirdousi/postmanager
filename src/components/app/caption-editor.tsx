"use client";

import { ActionForm } from "@/components/app/action-form";
import { Field, Input, Textarea } from "@/components/ui/form";
import { deleteCaptionAction, saveCaptionAction } from "@/lib/actions/captions";
import { PLATFORM_LABELS } from "@/lib/constants";
import type { Platform, PostCaption } from "@/lib/types";

export function CaptionEditor({
  postId,
  captions,
  platforms,
  canEdit,
}: {
  postId: string;
  captions: PostCaption[];
  platforms: Platform[];
  canEdit: boolean;
}) {
  const entries: { key: string; platform: Platform | null; caption?: PostCaption }[] =
    [
      { key: "general", platform: null, caption: captions.find((c) => c.platform === null) },
      ...platforms.map((p) => ({
        key: p,
        platform: p as Platform | null,
        caption: captions.find((c) => c.platform === p),
      })),
    ];

  return (
    <div className="space-y-4">
      {entries.map((entry) => {
        const title =
          entry.platform === null
            ? "General caption"
            : `${PLATFORM_LABELS[entry.platform]} caption`;
        return (
          <div
            key={entry.key}
            className="space-y-3 rounded-xl border bg-card p-4 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-semibold">{title}</h4>
                <p className="text-xs text-muted-foreground">
                  {entry.platform === null
                    ? "Used across platforms unless a platform-specific version is set."
                    : "Optional platform-specific variation."}
                </p>
              </div>
              {canEdit && entry.caption ? (
                <ActionForm
                  action={deleteCaptionAction}
                  submitLabel="Remove"
                  submitVariant="ghost"
                  submitSize="sm"
                  submitRowClassName="mt-0"
                >
                  <input type="hidden" name="captionId" value={entry.caption.id} />
                  <input type="hidden" name="postId" value={postId} />
                </ActionForm>
              ) : null}
            </div>

            {canEdit ? (
              <ActionForm
                action={saveCaptionAction}
                submitLabel="Save caption"
                submitVariant="outline"
                submitSize="sm"
              >
                <input type="hidden" name="postId" value={postId} />
                <input
                  type="hidden"
                  name="platform"
                  value={entry.platform ?? ""}
                />
                <Field label="Caption text">
                  <Textarea
                    name="captionText"
                    rows={4}
                    defaultValue={entry.caption?.caption_text ?? ""}
                    placeholder="Write the caption…"
                  />
                </Field>
                <Field label="Hashtags">
                  <Input
                    name="hashtags"
                    defaultValue={entry.caption?.hashtags ?? ""}
                    placeholder="#CloudNative #Event"
                  />
                </Field>
              </ActionForm>
            ) : (
              <div className="space-y-1 text-sm">
                {entry.caption?.caption_text ? (
                  <p className="whitespace-pre-wrap">
                    {entry.caption.caption_text}
                  </p>
                ) : (
                  <p className="text-muted-foreground">Not written yet.</p>
                )}
                {entry.caption?.hashtags ? (
                  <p className="text-xs text-primary">
                    {entry.caption.hashtags}
                  </p>
                ) : null}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

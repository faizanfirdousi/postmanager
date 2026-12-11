"use client";

import { CircleCheck, CircleX, RotateCcw, Send, ThumbsUp } from "lucide-react";
import { useState } from "react";
import { ActionForm } from "@/components/app/action-form";
import { ApprovalStatusBadge } from "@/components/app/badges";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/form";
import {
  approvePostAction,
  requestChangesAction,
  submitForReviewAction,
} from "@/lib/actions/review";
import { TASK_TYPE_LABELS } from "@/lib/constants";
import { readinessSummary } from "@/lib/status";
import type { ContentPost, PostTask } from "@/lib/types";
import { cn } from "@/lib/utils";

function ReadinessRow({ label, done }: { label: string; done: boolean }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      {done ? (
        <CircleCheck className="h-4 w-4 text-emerald-600" />
      ) : (
        <CircleX className="h-4 w-4 text-muted-foreground" />
      )}
      <span className={cn(!done && "text-muted-foreground")}>{label}</span>
    </div>
  );
}

export function ReviewPanel({
  post,
  tasks,
  canReview,
}: {
  post: ContentPost;
  tasks: PostTask[];
  canReview: boolean;
}) {
  const { designDone, captionDone, approved } = readinessSummary(post, tasks);
  const ready = designDone && captionDone && approved;
  const [showChanges, setShowChanges] = useState(false);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Review &amp; approval</CardTitle>
        <ApprovalStatusBadge status={post.approval_status} />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-3">
          <ReadinessRow label="Design complete" done={designDone} />
          <ReadinessRow label="Caption complete" done={captionDone} />
          <ReadinessRow label="Approved" done={approved} />
        </div>

        {post.approval_note && post.approval_status === "changes_requested" ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            Changes requested: {post.approval_note}
          </p>
        ) : null}

        {ready ? (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            This post is approved and ready for publishing.
          </p>
        ) : null}

        <div className="flex flex-wrap items-start gap-3 border-t pt-4">
          {!approved && designDone && captionDone ? (
            <ActionForm
              action={submitForReviewAction}
              submitLabel={
                post.approval_status === "pending_review"
                  ? "Re-submit for review"
                  : "Submit for review"
              }
              submitVariant="outline"
              submitSize="sm"
              submitIcon={<Send className="h-3.5 w-3.5" />}
              layout="row"
              submitRowClassName="mt-0"
            >
              <input type="hidden" name="postId" value={post.id} />
            </ActionForm>
          ) : null}

          {canReview && !approved ? (
            <ActionForm
              action={approvePostAction}
              submitLabel="Approve"
              submitVariant="primary"
              submitSize="sm"
              submitIcon={<ThumbsUp className="h-3.5 w-3.5" />}
              layout="row"
              submitRowClassName="mt-0"
              submitDisabled={!designDone || !captionDone}
            >
              <input type="hidden" name="postId" value={post.id} />
            </ActionForm>
          ) : null}

          {canReview ? (
            <button
              type="button"
              onClick={() => setShowChanges((v) => !v)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--color-input)] bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Request changes
            </button>
          ) : null}
        </div>

        {canReview && showChanges ? (
          <ActionForm
            action={requestChangesAction}
            submitLabel="Send change request"
            submitVariant="danger"
            submitSize="sm"
            className="rounded-lg border bg-muted/30 p-3"
          >
            <input type="hidden" name="postId" value={post.id} />
            <Textarea
              name="reason"
              rows={3}
              required
              placeholder="Describe what needs to change…"
            />
            <div className="flex flex-wrap gap-3">
              {(["design", "caption", "review"] as const).map((t) => (
                <label key={t} className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    name="targets"
                    value={t}
                    className="h-3.5 w-3.5 rounded border-[var(--color-input)] accent-[var(--color-primary)]"
                  />
                  Reopen {TASK_TYPE_LABELS[t]}
                </label>
              ))}
            </div>
          </ActionForm>
        ) : null}
      </CardContent>
    </Card>
  );
}

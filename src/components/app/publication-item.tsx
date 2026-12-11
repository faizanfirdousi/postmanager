"use client";

import { Check, ExternalLink } from "lucide-react";
import { useActionState, useRef, useState } from "react";
import { PublicationStatusBadge } from "@/components/app/badges";
import { Avatar } from "@/components/ui/avatar";
import { Input, Select, Textarea } from "@/components/ui/form";
import {
  assignPublisherAction,
  updatePublicationAction,
} from "@/lib/actions/publications";
import {
  PLATFORM_LABELS,
  PUBLICATION_STATUS_LABELS,
} from "@/lib/constants";
import {
  PUBLICATION_STATUSES,
  type ContentPost,
  type PlatformPublication,
  type PublicationStatus,
  type Profile,
} from "@/lib/types";
import { formatDateTime } from "@/lib/utils";

export function PublicationItem({
  pub,
  post,
  assignee,
  members,
  canUpdate,
  canAssign,
}: {
  pub: PlatformPublication;
  post: ContentPost;
  assignee?: Profile;
  members: Profile[];
  canUpdate: boolean;
  canAssign: boolean;
}) {
  const [status, setStatus] = useState<PublicationStatus>(pub.status);
  const [serverStatus, setServerStatus] = useState<PublicationStatus>(pub.status);
  const [editing, setEditing] = useState(pub.status !== "published");
  const [state, formAction] = useActionState(updatePublicationAction, null);
  const [assignState, assignAction] = useActionState(
    assignPublisherAction,
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);

  // Reset the optimistic selection whenever the persisted value changes.
  if (pub.status !== serverStatus) {
    setServerStatus(pub.status);
    setStatus(pub.status);
    setEditing(pub.status !== "published");
  }

  // Collapse the inline editor once a save succeeds (keeps already-published
  // rows short instead of leaving a tall, empty form).
  if (state?.ok && editing) {
    setEditing(false);
  }

  function handleStatusChange(value: string) {
    const next = value as PublicationStatus;
    setStatus(next);
    if (next !== "published") {
      requestAnimationFrame(() => formRef.current?.requestSubmit());
    }
  }

  const needsUrl = status === "published";

  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-card p-3.5 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">
            {PLATFORM_LABELS[pub.platform]}
          </span>
          <PublicationStatusBadge status={pub.status} />
        </div>
        {pub.published_url ? (
          <a
            href={pub.published_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {pub.published_url}
          </a>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Avatar name={assignee?.full_name ?? "?"} size="sm" />
            {assignee?.full_name ?? "Unassigned"}
          </span>
          {pub.published_at ? (
            <span className="inline-flex items-center gap-1 text-[#2f7a45]">
              <Check className="h-3.5 w-3.5" />
              Published {formatDateTime(pub.published_at)}
            </span>
          ) : null}
        </div>
        {pub.publishing_notes ? (
          <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
            {pub.publishing_notes}
          </p>
        ) : null}
        {state && !state.ok ? (
          <p className="text-xs text-[#d94f3d]">{state.error}</p>
        ) : null}
        {assignState && !assignState.ok ? (
          <p className="text-xs text-[#d94f3d]">{assignState.error}</p>
        ) : null}
      </div>

      {canUpdate || canAssign ? (
        <div className="flex shrink-0 flex-col gap-2 sm:w-56">
          {canUpdate ? (
            editing ? (
              <form ref={formRef} action={formAction} className="space-y-2">
                <input type="hidden" name="pubId" value={pub.id} />
                <input type="hidden" name="postId" value={post.id} />
                <label className="text-xs font-medium text-muted-foreground">
                  Publishing status
                </label>
                <Select
                  name="status"
                  value={status}
                  onChange={(e) => handleStatusChange(e.target.value)}
                >
                  {PUBLICATION_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {PUBLICATION_STATUS_LABELS[s]}
                    </option>
                  ))}
                </Select>
                {needsUrl ? (
                  <>
                    <Input
                      name="url"
                      type="url"
                      placeholder="https://…  published link"
                      defaultValue={pub.published_url ?? ""}
                      required
                    />
                    <Textarea
                      name="notes"
                      rows={2}
                      placeholder="Notes (optional)"
                      defaultValue={pub.publishing_notes ?? ""}
                    />
                    <button
                      type="submit"
                      className="h-8 w-full rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-[#2b2721]"
                    >
                      Mark as published
                    </button>
                  </>
                ) : null}
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="h-8 rounded-md border border-[var(--color-input)] px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
              >
                Update details
              </button>
            )
          ) : null}

          {canAssign ? (
            <form action={assignAction} className="space-y-2">
              <input type="hidden" name="pubId" value={pub.id} />
              <input type="hidden" name="postId" value={post.id} />
              <label className="text-xs font-medium text-muted-foreground">
                Publisher
              </label>
              <Select
                name="assigneeId"
                defaultValue={pub.assigned_to ?? ""}
                onChange={(e) =>
                  requestAnimationFrame(() => e.target.form?.requestSubmit())
                }
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name}
                  </option>
                ))}
              </Select>
            </form>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

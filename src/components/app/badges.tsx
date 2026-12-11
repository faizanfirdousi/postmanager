import { Badge } from "@/components/ui/badge";
import {
  AGGREGATED_STATUS_LABELS,
  AGGREGATED_STATUS_TONES,
  APPROVAL_STATUS_LABELS,
  APPROVAL_STATUS_TONES,
  PLATFORM_LABELS,
  PRIORITY_LABELS,
  PRIORITY_TONES,
  PUBLICATION_STATUS_LABELS,
  PUBLICATION_STATUS_TONES,
  ROLE_LABELS,
  ROLE_TONES,
  TASK_STATUS_LABELS,
  TASK_STATUS_TONES,
  TASK_TYPE_LABELS,
} from "@/lib/constants";
import type {
  AggregatedStatus,
  ApprovalStatus,
  PlatformPublication,
  Priority,
  PublicationStatus,
  Role,
  TaskStatus,
  TaskType,
} from "@/lib/types";

const PUBLICATION_DOT: Record<PublicationStatus, string> = {
  not_ready: "bg-zinc-300",
  ready: "bg-blue-500",
  publishing: "bg-indigo-500",
  published: "bg-emerald-500",
  failed: "bg-red-500",
};

/**
 * Compact per-platform publishing indicator: one coloured dot per platform plus
 * a "published/total" tally. Used wherever the publishing status should read at
 * a glance (pipeline cards, post rows).
 */
export function PlatformProgress({
  publications,
}: {
  publications: PlatformPublication[];
}) {
  if (publications.length === 0) {
    return (
      <span className="text-[11px] text-muted-foreground">No platforms</span>
    );
  }
  const published = publications.filter((p) => p.status === "published").length;
  return (
    <span className="inline-flex items-center gap-2">
      <span className="inline-flex items-center gap-1">
        {publications.map((p) => (
          <span
            key={p.id}
            title={`${PLATFORM_LABELS[p.platform]} · ${PUBLICATION_STATUS_LABELS[p.status]}`}
            className={`h-2 w-2 rounded-full ${PUBLICATION_DOT[p.status]}`}
          />
        ))}
      </span>
      <span className="text-[11px] font-medium text-muted-foreground">
        {published}/{publications.length} published
      </span>
    </span>
  );
}

export function PostStatusBadge({
  status,
}: {
  status: AggregatedStatus;
}) {
  return (
    <Badge tone={AGGREGATED_STATUS_TONES[status]}>
      {AGGREGATED_STATUS_LABELS[status]}
    </Badge>
  );
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  return (
    <Badge tone={TASK_STATUS_TONES[status]}>
      {TASK_STATUS_LABELS[status]}
    </Badge>
  );
}

export function PublicationStatusBadge({
  status,
}: {
  status: PublicationStatus;
}) {
  return (
    <Badge tone={PUBLICATION_STATUS_TONES[status]}>
      {PUBLICATION_STATUS_LABELS[status]}
    </Badge>
  );
}

export function ApprovalStatusBadge({ status }: { status: ApprovalStatus }) {
  return (
    <Badge tone={APPROVAL_STATUS_TONES[status]}>
      {APPROVAL_STATUS_LABELS[status]}
    </Badge>
  );
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <Badge tone={PRIORITY_TONES[priority]}>
      {PRIORITY_LABELS[priority]}
    </Badge>
  );
}

export function RoleBadge({ role }: { role: Role }) {
  return <Badge tone={ROLE_TONES[role]}>{ROLE_LABELS[role]}</Badge>;
}

export function TaskTypeLabel({ type }: { type: TaskType }) {
  return <span className="font-medium">{TASK_TYPE_LABELS[type]}</span>;
}

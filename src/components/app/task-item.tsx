"use client";

import { CalendarClock, CircleExclamationPoint } from "lucide-react";
import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { TaskStatusBadge } from "@/components/app/badges";
import { Avatar } from "@/components/ui/avatar";
import { Select, Textarea } from "@/components/ui/form";
import { assignTaskAction, updateTaskStatusAction } from "@/lib/actions/tasks";
import { TASK_STATUS_LABELS, TASK_TYPE_LABELS } from "@/lib/constants";
import {
  TASK_STATUSES,
  type ContentPost,
  type PostTask,
  type Profile,
  type TaskStatus,
} from "@/lib/types";
import { dueLabel } from "@/lib/utils";

export function TaskItem({
  task,
  post,
  assignee,
  members,
  overdue,
  canUpdate,
  canAssign,
  showPost = true,
}: {
  task: PostTask;
  post?: ContentPost;
  assignee?: Profile;
  members: Profile[];
  overdue: boolean;
  canUpdate: boolean;
  canAssign: boolean;
  showPost?: boolean;
}) {
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [serverStatus, setServerStatus] = useState<TaskStatus>(task.status);
  const [state, formAction] = useActionState(updateTaskStatusAction, null);
  const [assignState, assignAction] = useActionState(assignTaskAction, null);
  const statusFormRef = useRef<HTMLFormElement>(null);

  // Reset the optimistic selection whenever the persisted value changes
  // (e.g. after a server action revalidates this route).
  if (task.status !== serverStatus) {
    setServerStatus(task.status);
    setStatus(task.status);
  }

  function handleStatusChange(value: string) {
    const next = value as TaskStatus;
    setStatus(next);
    if (next !== "blocked") {
      requestAnimationFrame(() => statusFormRef.current?.requestSubmit());
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-card p-3.5 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">
            {TASK_TYPE_LABELS[task.task_type]}
          </span>
          <TaskStatusBadge status={task.status} />
          {overdue ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#d94f3d]">
              <CircleExclamationPoint className="h-3.5 w-3.5" />
              {dueLabel(task.due_at?.slice(0, 10) ?? null)}
            </span>
          ) : null}
        </div>
        {showPost && post ? (
          <Link
            href={`/posts/${post.id}`}
            className="block truncate text-sm text-foreground hover:text-primary hover:underline"
          >
            {post.title}
          </Link>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <CalendarClock className="h-3.5 w-3.5" />
            {overdue ? "" : dueLabel(task.due_at?.slice(0, 10) ?? null)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Avatar name={assignee?.full_name ?? "?"} size="sm" />
            {assignee?.full_name ?? "Unassigned"}
          </span>
        </div>
        {task.status === "blocked" && task.blocked_reason ? (
          <p className="rounded-lg bg-[#fcebea] px-3 py-2 text-xs text-[#a93226]">
            Blocked: {task.blocked_reason}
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
            <form ref={statusFormRef} action={formAction} className="space-y-2">
              <input type="hidden" name="taskId" value={task.id} />
              {post ? (
                <input type="hidden" name="postId" value={post.id} />
              ) : null}
              <label className="text-xs font-medium text-muted-foreground">
                Update status
              </label>
              <Select
                name="status"
                value={status}
                onChange={(e) => handleStatusChange(e.target.value)}
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {TASK_STATUS_LABELS[s]}
                  </option>
                ))}
              </Select>
              {status === "blocked" ? (
                <>
                  <Textarea
                    name="reason"
                    rows={2}
                    placeholder="Why is this blocked?"
                    defaultValue={task.blocked_reason ?? ""}
                  />
                  <button
                    type="submit"
                    className="h-8 w-full rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-[#2b2721]"
                  >
                    Save blocked state
                  </button>
                </>
              ) : null}
            </form>
          ) : null}

          {canAssign ? (
            <form action={assignAction} className="space-y-2">
              <input type="hidden" name="taskId" value={task.id} />
              {post ? (
                <input type="hidden" name="postId" value={post.id} />
              ) : null}
              <label className="text-xs font-medium text-muted-foreground">
                Assign to
              </label>
              <Select
                name="assigneeId"
                defaultValue={task.assigned_to ?? ""}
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

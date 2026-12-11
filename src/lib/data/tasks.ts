import { getDb, mutate } from "../store";
import { isTaskOverdue } from "../status";
import { canAssignTasks, canUpdateTask } from "../permissions";
import type {
  ContentPost,
  Profile,
  PostTask,
  SessionUser,
  TaskStatus,
} from "../types";
import { appendActivity } from "./activity";
import { isMember, profileMap } from "./shared";

export interface TaskWithContext extends PostTask {
  post?: ContentPost;
  assignee?: Profile;
}

/** Overdue → due today → upcoming → completed, each by due date. */
export function compareTasksForWork(a: PostTask, b: PostTask): number {
  const aDone = a.status === "completed" ? 1 : 0;
  const bDone = b.status === "completed" ? 1 : 0;
  if (aDone !== bDone) return aDone - bDone;
  const aDue = a.due_at ? Date.parse(a.due_at) : Number.MAX_SAFE_INTEGER;
  const bDue = b.due_at ? Date.parse(b.due_at) : Number.MAX_SAFE_INTEGER;
  return aDue - bDue;
}

export function listTasksForUser(
  orgId: string,
  userId: string,
): TaskWithContext[] {
  const db = getDb();
  const posts = new Map(
    db.content_posts
      .filter((p) => p.organization_id === orgId && !p.archived_at)
      .map((p) => [p.id, p]),
  );
  const profiles = profileMap(db);
  return db.post_tasks
    .filter((t) => t.assigned_to === userId && posts.has(t.post_id))
    .map((t) => ({
      ...t,
      post: posts.get(t.post_id),
      assignee: t.assigned_to ? profiles.get(t.assigned_to) : undefined,
    }))
    .sort(compareTasksForWork);
}

export function listTasksForPost(postId: string): PostTask[] {
  const db = getDb();
  return db.post_tasks.filter((t) => t.post_id === postId);
}

export function getTask(id: string): PostTask | null {
  return getDb().post_tasks.find((t) => t.id === id) ?? null;
}

export function updateTaskStatus(
  actor: SessionUser,
  taskId: string,
  status: TaskStatus,
  opts: { reason?: string | null } = {},
): void {
  mutate((db) => {
    const task = db.post_tasks.find((t) => t.id === taskId);
    if (!task) throw new Error("Task not found");
    if (!canUpdateTask(actor, task)) {
      throw new Error("You are not allowed to update this task.");
    }
    if (status === "blocked" && !(opts.reason && opts.reason.trim())) {
      throw new Error("A reason is required when marking a task as blocked.");
    }

    const now = new Date().toISOString();
    task.status = status;
    task.blocked_reason =
      status === "blocked" ? opts.reason!.trim() : null;
    if (status === "completed") {
      task.completed_at = now;
      task.completed_by = actor.id;
    } else {
      task.completed_at = null;
      task.completed_by = null;
    }
    task.updated_at = now;

    appendActivity(db, {
      organization_id: actor.organization_id,
      post_id: task.post_id,
      actor_id: actor.id,
      action:
        status === "blocked"
          ? "task.blocked"
          : status === "completed"
            ? "task.completed"
            : "task.status_changed",
      entity_type: "post_task",
      entity_id: task.id,
      metadata: {
        task_type: task.task_type,
        status,
        reason: task.blocked_reason,
      },
    });
  });
}

export function assignTask(
  actor: SessionUser,
  taskId: string,
  assigneeId: string | null,
): void {
  mutate((db) => {
    const task = db.post_tasks.find((t) => t.id === taskId);
    if (!task) throw new Error("Task not found");
    if (!canAssignTasks(actor.role)) {
      throw new Error("You are not allowed to assign tasks.");
    }
    if (assigneeId && !isMember(db, actor.organization_id, assigneeId)) {
      throw new Error("Selected member is not part of this workspace.");
    }
    const previous = task.assigned_to;
    task.assigned_to = assigneeId;
    task.updated_at = new Date().toISOString();

    appendActivity(db, {
      organization_id: actor.organization_id,
      post_id: task.post_id,
      actor_id: actor.id,
      action: previous ? "task.reassigned" : "task.assigned",
      entity_type: "post_task",
      entity_id: task.id,
      metadata: { task_type: task.task_type, from: previous, to: assigneeId },
    });
  });
}

export function isOverdue(task: PostTask): boolean {
  return isTaskOverdue(task);
}

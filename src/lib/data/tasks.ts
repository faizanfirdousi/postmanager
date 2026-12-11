import { canAssignTasks, canUpdateTask } from "../permissions";
import { isTaskOverdue } from "../status";
import { getDb, mutate } from "../store";
import { isMockMode, isSupabaseConfigured } from "../supabase/env";
import { createSupabaseServerClient } from "../supabase/server";
import type {
  ContentPost,
  PostTask,
  Profile,
  SessionUser,
  TaskStatus,
} from "../types";
import { appendActivity, insertSupabaseActivity } from "./activity";
import {
  fetchOrgProfileMap,
  isMember,
  isSupabaseActiveMember,
  profileMap,
} from "./shared";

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

export async function listTasksForUser(
  orgId: string,
  userId: string,
): Promise<TaskWithContext[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const [{ data: rows, error }, profiles] = await Promise.all([
      supabase
        .from("post_tasks")
        .select("*, content_posts!inner(*)")
        .eq("assigned_to", userId)
        .eq("content_posts.organization_id", orgId)
        .is("content_posts.archived_at", null),
      fetchOrgProfileMap(supabase, orgId),
    ]);
    if (error) throw new Error(error.message);

    return ((rows ?? []) as (PostTask & { content_posts: ContentPost })[])
      .map(({ content_posts, ...task }) => ({
        ...task,
        post: content_posts,
        assignee: task.assigned_to ? profiles.get(task.assigned_to) : undefined,
      }))
      .sort(compareTasksForWork);
  }

  if (!isMockMode()) return [];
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

export async function listTasksForPost(postId: string): Promise<PostTask[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("post_tasks")
      .select("*")
      .eq("post_id", postId);
    if (error) throw new Error(error.message);
    return (data ?? []) as PostTask[];
  }

  if (!isMockMode()) return [];
  const db = getDb();
  return db.post_tasks.filter((t) => t.post_id === postId);
}

export async function getTask(id: string): Promise<PostTask | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("post_tasks")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as PostTask | null) ?? null;
  }

  if (!isMockMode()) return null;
  return getDb().post_tasks.find((t) => t.id === id) ?? null;
}

export async function updateTaskStatus(
  actor: SessionUser,
  taskId: string,
  status: TaskStatus,
  opts: { reason?: string | null } = {},
): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: task, error: fetchError } = await supabase
      .from("post_tasks")
      .select("*")
      .eq("id", taskId)
      .maybeSingle();
    if (fetchError) throw new Error(fetchError.message);
    if (!task) throw new Error("Task not found");

    const typed = task as PostTask;
    if (!canUpdateTask(actor, typed)) {
      throw new Error("You are not allowed to update this task.");
    }
    if (status === "blocked" && !(opts.reason && opts.reason.trim())) {
      throw new Error("A reason is required when marking a task as blocked.");
    }

    const now = new Date().toISOString();
    const blockedReason = status === "blocked" ? opts.reason!.trim() : null;
    const { error: updateError } = await supabase
      .from("post_tasks")
      .update({
        status,
        blocked_reason: blockedReason,
        completed_at: status === "completed" ? now : null,
        completed_by: status === "completed" ? actor.id : null,
      })
      .eq("id", taskId);
    if (updateError) throw new Error(updateError.message);

    await insertSupabaseActivity(supabase, {
      organization_id: actor.organization_id,
      post_id: typed.post_id,
      actor_id: actor.id,
      action:
        status === "blocked"
          ? "task.blocked"
          : status === "completed"
            ? "task.completed"
            : "task.status_changed",
      entity_type: "post_task",
      entity_id: typed.id,
      metadata: {
        task_type: typed.task_type,
        status,
        reason: blockedReason,
      },
    });
    return;
  }

  if (!isMockMode()) throw new Error("Database is not configured.");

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

export async function assignTask(
  actor: SessionUser,
  taskId: string,
  assigneeId: string | null,
): Promise<void> {
  if (!canAssignTasks(actor.role)) {
    throw new Error("You are not allowed to assign tasks.");
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: task, error: fetchError } = await supabase
      .from("post_tasks")
      .select("*")
      .eq("id", taskId)
      .maybeSingle();
    if (fetchError) throw new Error(fetchError.message);
    if (!task) throw new Error("Task not found");

    if (
      assigneeId &&
      !(await isSupabaseActiveMember(supabase, actor.organization_id, assigneeId))
    ) {
      throw new Error("Selected member is not part of this workspace.");
    }

    const typed = task as PostTask;
    const previous = typed.assigned_to;
    const { error: updateError } = await supabase
      .from("post_tasks")
      .update({ assigned_to: assigneeId })
      .eq("id", taskId);
    if (updateError) throw new Error(updateError.message);

    await insertSupabaseActivity(supabase, {
      organization_id: actor.organization_id,
      post_id: typed.post_id,
      actor_id: actor.id,
      action: previous ? "task.reassigned" : "task.assigned",
      entity_type: "post_task",
      entity_id: typed.id,
      metadata: { task_type: typed.task_type, from: previous, to: assigneeId },
    });
    return;
  }

  if (!isMockMode()) throw new Error("Database is not configured.");

  mutate((db) => {
    const task = db.post_tasks.find((t) => t.id === taskId);
    if (!task) throw new Error("Task not found");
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

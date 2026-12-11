import type {
  AggregatedStatus,
  ContentPost,
  PlatformPublication,
  PostTask,
  TaskType,
} from "./types";
import { diffDays, todayISO } from "./utils";

export function taskOfType(
  tasks: PostTask[],
  type: TaskType,
): PostTask | undefined {
  return tasks.find((t) => t.task_type === type);
}

/** A post is publishable only when design + caption are complete and approved. */
export function isReadyToPublish(
  post: ContentPost,
  tasks: PostTask[],
): boolean {
  const design = taskOfType(tasks, "design");
  const caption = taskOfType(tasks, "caption");
  return (
    design?.status === "completed" &&
    caption?.status === "completed" &&
    post.approval_status === "approved"
  );
}

export function allPlatformsPublished(pubs: PlatformPublication[]): boolean {
  return pubs.length > 0 && pubs.every((p) => p.status === "published");
}

/**
 * Aggregated post status, always computed from tasks + platform records
 * (PRD 4.5 / 9). Never stored.
 */
export function computePostStatus(
  post: ContentPost,
  tasks: PostTask[],
  pubs: PlatformPublication[],
): AggregatedStatus {
  const published = pubs.filter((p) => p.status === "published").length;
  if (allPlatformsPublished(pubs)) return "fully_published";
  if (published > 0) return "partially_published";
  if (isReadyToPublish(post, tasks)) return "ready_for_publishing";

  const hasActivity =
    tasks.some((t) => t.status !== "not_started") ||
    pubs.some((p) => p.status !== "not_ready") ||
    post.approval_status !== "not_submitted";

  return hasActivity ? "in_production" : "not_started";
}

export function isTaskOverdue(task: PostTask, at = Date.now()): boolean {
  return (
    task.status !== "completed" &&
    !!task.due_at &&
    Date.parse(task.due_at) < at
  );
}

/** A post is overdue when its scheduled date has passed, is not archived and
 *  not yet fully published. */
export function isPostOverdue(
  post: ContentPost,
  pubs: PlatformPublication[],
  today = todayISO(),
): boolean {
  if (post.archived_at) return false;
  if (allPlatformsPublished(pubs)) return false;
  return diffDays(post.scheduled_date, today) < 0;
}

export function isPostDueToday(post: ContentPost, today = todayISO()): boolean {
  return post.scheduled_date === today;
}

/** Human-readable summary of the post's production readiness. */
export function readinessSummary(
  post: ContentPost,
  tasks: PostTask[],
): { designDone: boolean; captionDone: boolean; approved: boolean } {
  return {
    designDone: taskOfType(tasks, "design")?.status === "completed",
    captionDone: taskOfType(tasks, "caption")?.status === "completed",
    approved: post.approval_status === "approved",
  };
}

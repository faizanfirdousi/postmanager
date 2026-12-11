import { getDb } from "../store";
import {
  computePostStatus,
  isPostOverdue,
  isTaskOverdue,
} from "../status";
import { addDays, todayISO } from "../utils";
import type { SessionUser } from "../types";
import { listActivity, type ActivityEntry } from "./activity";
import {
  hydrate,
  postsInRange,
  type PostWithRelations,
} from "./posts";
import { compareTasksForWork, type TaskWithContext } from "./tasks";
import type { PublicationWithContext } from "./publications";
import { profileMap } from "./shared";

export interface DashboardData {
  summary: {
    total: number;
    today: number;
    inProgress: number;
    ready: number;
    overdue: number;
    published: number;
  };
  todayQueue: PostWithRelations[];
  myTasks: TaskWithContext[];
  myPublishing: PublicationWithContext[];
  upcoming: PostWithRelations[];
  /** Every active (non-archived) post, with derived status — powers the
   *  publishing pipeline board. */
  allPosts: PostWithRelations[];
  attention: {
    overdueTasks: TaskWithContext[];
    blockedTasks: TaskWithContext[];
    noOwnerPosts: PostWithRelations[];
    noPublisherPosts: PostWithRelations[];
    awaitingApproval: PostWithRelations[];
    readyNotPublished: PostWithRelations[];
  };
  recentActivity: ActivityEntry[];
}

export function getDashboardData(
  user: SessionUser,
  today = todayISO(),
): DashboardData {
  const db = getDb();
  const profiles = profileMap(db);

  const activePosts = db.content_posts
    .filter(
      (p) => p.organization_id === user.organization_id && !p.archived_at,
    )
    .map((p) => hydrate(db, p));

  const allTasks: TaskWithContext[] = db.post_tasks
    .filter((t) => {
      const post = db.content_posts.find((p) => p.id === t.post_id);
      return (
        post &&
        post.organization_id === user.organization_id &&
        !post.archived_at
      );
    })
    .map((t) => ({
      ...t,
      post: db.content_posts.find((p) => p.id === t.post_id),
      assignee: t.assigned_to ? profiles.get(t.assigned_to) : undefined,
    }));

  const allPubs = db.platform_publications.filter((pub) => {
    const post = db.content_posts.find((p) => p.id === pub.post_id);
    return (
      post && post.organization_id === user.organization_id && !post.archived_at
    );
  });

  const statusOf = (p: PostWithRelations) => p.status;

  const summary = {
    total: activePosts.length,
    today: activePosts.filter((p) => p.post.scheduled_date === today).length,
    inProgress: activePosts.filter((p) => statusOf(p) === "in_production").length,
    ready: activePosts.filter((p) => statusOf(p) === "ready_for_publishing")
      .length,
    overdue: activePosts.filter((p) => isPostOverdue(p.post, p.publications, today))
      .length,
    published: activePosts.filter((p) => statusOf(p) === "fully_published")
      .length,
  };

  const todayQueue = activePosts
    .filter((p) => p.post.scheduled_date === today)
    .sort((a, b) => (a.post.scheduled_time ?? "").localeCompare(b.post.scheduled_time ?? ""));

  const myTasks = allTasks
    .filter((t) => t.assigned_to === user.id)
    .sort(compareTasksForWork);

  const myPublishing: PublicationWithContext[] = allPubs
    .filter((pub) => pub.assigned_to === user.id && pub.status !== "published")
    .map((pub) => ({
      ...pub,
      post: db.content_posts.find((p) => p.id === pub.post_id),
      assignee: user.id ? profiles.get(user.id) : undefined,
    }))
    .sort((a, b) =>
      (a.post?.scheduled_date ?? "").localeCompare(b.post?.scheduled_date ?? ""),
    );

  const upcoming = postsInRange(
    user.organization_id,
    addDays(today, 1),
    addDays(today, 7),
  ).sort((a, b) => a.post.scheduled_date.localeCompare(b.post.scheduled_date));

  const attention = {
    overdueTasks: allTasks
      .filter((t) => isTaskOverdue(t))
      .sort(compareTasksForWork),
    blockedTasks: allTasks.filter((t) => t.status === "blocked"),
    noOwnerPosts: activePosts.filter((p) =>
      p.tasks.some((t) => !t.assigned_to),
    ),
    noPublisherPosts: activePosts.filter((p) =>
      p.publications.some((pub) => !pub.assigned_to),
    ),
    awaitingApproval: activePosts.filter(
      (p) => p.post.approval_status === "pending_review",
    ),
    readyNotPublished: activePosts.filter(
      (p) => p.status === "ready_for_publishing",
    ),
  };

  return {
    summary,
    todayQueue,
    myTasks,
    myPublishing,
    upcoming,
    allPosts: activePosts,
    attention,
    recentActivity: listActivity(user.organization_id, { limit: 8 }),
  };
}

export { computePostStatus };

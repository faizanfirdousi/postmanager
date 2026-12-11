import {
  computePostStatus,
  isPostOverdue,
  isTaskOverdue,
} from "../status";
import { getDb } from "../store";
import { isMockMode, isSupabaseConfigured } from "../supabase/env";
import { createSupabaseServerClient } from "../supabase/server";
import type { Profile, SessionUser } from "../types";
import { addDays, todayISO } from "../utils";
import { listActivity, type ActivityEntry } from "./activity";
import {
  hydrate,
  listPosts,
  postsInRange,
  type PostWithRelations,
} from "./posts";
import type { PublicationWithContext } from "./publications";
import { fetchOrgProfileMap, profileMap } from "./shared";
import { compareTasksForWork, type TaskWithContext } from "./tasks";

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
    readyNotPublished: PostWithRelations[];
  };
  recentActivity: ActivityEntry[];
}

function buildDashboardFromCollections(
  user: SessionUser,
  today: string,
  activePosts: PostWithRelations[],
  profiles: Map<string, Profile>,
  recentActivity: ActivityEntry[],
): DashboardData {
  const allTasks: TaskWithContext[] = [];
  const allPubs: PublicationWithContext[] = [];

  for (const entry of activePosts) {
    for (const task of entry.tasks) {
      allTasks.push({
        ...task,
        post: entry.post,
        assignee: task.assigned_to ? profiles.get(task.assigned_to) : undefined,
      });
    }
    for (const pub of entry.publications) {
      allPubs.push({
        ...pub,
        post: entry.post,
        assignee: pub.assigned_to ? profiles.get(pub.assigned_to) : undefined,
      });
    }
  }

  const statusOf = (p: PostWithRelations) => p.status;

  const summary = {
    total: activePosts.length,
    today: activePosts.filter((p) => p.post.scheduled_date === today).length,
    inProgress: activePosts.filter((p) => statusOf(p) === "in_production").length,
    ready: activePosts.filter((p) => statusOf(p) === "ready_for_publishing")
      .length,
    overdue: activePosts.filter((p) =>
      isPostOverdue(p.post, p.publications, today),
    ).length,
    published: activePosts.filter((p) => statusOf(p) === "fully_published")
      .length,
  };

  const todayQueue = activePosts
    .filter((p) => p.post.scheduled_date === today)
    .sort((a, b) =>
      (a.post.scheduled_time ?? "").localeCompare(b.post.scheduled_time ?? ""),
    );

  const myTasks = allTasks
    .filter((t) => t.assigned_to === user.id)
    .sort(compareTasksForWork);

  const myPublishing = allPubs
    .filter((pub) => pub.assigned_to === user.id && pub.status !== "published")
    .sort((a, b) =>
      (a.post?.scheduled_date ?? "").localeCompare(
        b.post?.scheduled_date ?? "",
      ),
    );

  const from = addDays(today, 1);
  const to = addDays(today, 7);
  const upcoming = activePosts
    .filter(
      (p) => p.post.scheduled_date >= from && p.post.scheduled_date <= to,
    )
    .sort((a, b) =>
      a.post.scheduled_date.localeCompare(b.post.scheduled_date),
    );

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
    recentActivity,
  };
}

export async function getDashboardData(
  user: SessionUser,
  today = todayISO(),
): Promise<DashboardData> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const [activePosts, profiles, recentActivity] = await Promise.all([
      listPosts(user.organization_id),
      fetchOrgProfileMap(supabase, user.organization_id),
      listActivity(user.organization_id, { limit: 8 }),
    ]);

    return buildDashboardFromCollections(
      user,
      today,
      activePosts,
      profiles,
      recentActivity,
    );
  }

  if (!isMockMode()) {
    return buildDashboardFromCollections(
      user,
      today,
      [],
      new Map(),
      [],
    );
  }

  const db = getDb();
  const profiles = profileMap(db);
  const activePosts = db.content_posts
    .filter(
      (p) => p.organization_id === user.organization_id && !p.archived_at,
    )
    .map((p) => hydrate(db, p));
  const upcoming = await postsInRange(
    user.organization_id,
    addDays(today, 1),
    addDays(today, 7),
  );
  const recentActivity = await listActivity(user.organization_id, { limit: 8 });

  const result = buildDashboardFromCollections(
    user,
    today,
    activePosts,
    profiles,
    recentActivity,
  );
  result.upcoming = upcoming.sort((a, b) =>
    a.post.scheduled_date.localeCompare(b.post.scheduled_date),
  );
  return result;
}

export { computePostStatus };

import { canAssignTasks, canUpdatePublication } from "../permissions";
import { isReadyToPublish } from "../status";
import { getDb, mutate } from "../store";
import { isMockMode, isSupabaseConfigured } from "../supabase/env";
import { createSupabaseServerClient } from "../supabase/server";
import type {
  ContentPost,
  PlatformPublication,
  PostTask,
  Profile,
  PublicationStatus,
  SessionUser,
} from "../types";
import { isValidUrl } from "../utils";
import { appendActivity, insertSupabaseActivity } from "./activity";
import {
  fetchOrgProfileMap,
  isMember,
  isSupabaseActiveMember,
  profileMap,
} from "./shared";

export interface PublicationWithContext extends PlatformPublication {
  post?: ContentPost;
  assignee?: Profile;
}

export async function listPublicationsForUser(
  orgId: string,
  userId: string,
): Promise<PublicationWithContext[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const [{ data: rows, error }, profiles] = await Promise.all([
      supabase
        .from("platform_publications")
        .select("*, content_posts!inner(*)")
        .eq("assigned_to", userId)
        .eq("content_posts.organization_id", orgId)
        .is("content_posts.archived_at", null),
      fetchOrgProfileMap(supabase, orgId),
    ]);
    if (error) throw new Error(error.message);

    return ((rows ?? []) as (PlatformPublication & { content_posts: ContentPost })[])
      .map(({ content_posts, ...pub }) => ({
        ...pub,
        post: content_posts,
        assignee: pub.assigned_to ? profiles.get(pub.assigned_to) : undefined,
      }))
      .sort((a, b) =>
        (a.post?.scheduled_date ?? "").localeCompare(b.post?.scheduled_date ?? ""),
      );
  }

  if (!isMockMode()) return [];
  const db = getDb();
  const posts = new Map(
    db.content_posts
      .filter((p) => p.organization_id === orgId && !p.archived_at)
      .map((p) => [p.id, p]),
  );
  const profiles = profileMap(db);
  return db.platform_publications
    .filter((p) => p.assigned_to === userId && posts.has(p.post_id))
    .map((p) => ({
      ...p,
      post: posts.get(p.post_id),
      assignee: p.assigned_to ? profiles.get(p.assigned_to) : undefined,
    }))
    .sort((a, b) =>
      (a.post?.scheduled_date ?? "").localeCompare(b.post?.scheduled_date ?? ""),
    );
}

export async function getPublication(
  id: string,
): Promise<PlatformPublication | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("platform_publications")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as PlatformPublication | null) ?? null;
  }

  if (!isMockMode()) return null;
  return getDb().platform_publications.find((p) => p.id === id) ?? null;
}

export interface PublishUpdate {
  status: PublicationStatus;
  url?: string | null;
  notes?: string | null;
}

export async function updatePublication(
  actor: SessionUser,
  pubId: string,
  update: PublishUpdate,
): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: pubRow, error: pubError } = await supabase
      .from("platform_publications")
      .select("*")
      .eq("id", pubId)
      .maybeSingle();
    if (pubError) throw new Error(pubError.message);
    if (!pubRow) throw new Error("Publishing record not found");

    const pub = pubRow as PlatformPublication;
    if (!canUpdatePublication(actor, pub)) {
      throw new Error("You are not assigned to publish on this platform.");
    }

    const [{ data: postRow, error: postError }, { data: taskRows, error: taskError }] =
      await Promise.all([
        supabase
          .from("content_posts")
          .select("*")
          .eq("id", pub.post_id)
          .maybeSingle(),
        supabase.from("post_tasks").select("*").eq("post_id", pub.post_id),
      ]);
    if (postError) throw new Error(postError.message);
    if (taskError) throw new Error(taskError.message);
    if (!postRow) throw new Error("Post not found");

    const post = postRow as ContentPost;
    const tasks = (taskRows ?? []) as PostTask[];
    const now = new Date().toISOString();

    const patch: Record<string, unknown> = { status: update.status };
    let nextPublishedUrl = pub.published_url;

    if (update.status === "published") {
      const url = update.url?.trim();
      if (!url || !isValidUrl(url)) {
        throw new Error(
          "A valid published URL (http/https) is required to mark a platform as published.",
        );
      }
      patch.published_url = url;
      patch.published_at = now;
      nextPublishedUrl = url;
    }

    if (update.status === "ready" && !isReadyToPublish(post, tasks)) {
      throw new Error(
        "A platform can only be marked ready once design and caption are complete.",
      );
    }

    if (update.notes !== undefined) {
      patch.publishing_notes = update.notes?.trim() || null;
    }

    const { error: updateError } = await supabase
      .from("platform_publications")
      .update(patch)
      .eq("id", pubId);
    if (updateError) throw new Error(updateError.message);

    await insertSupabaseActivity(supabase, {
      organization_id: actor.organization_id,
      post_id: pub.post_id,
      actor_id: actor.id,
      action:
        update.status === "published"
          ? "publication.published"
          : update.status === "failed"
            ? "publication.failed"
            : "publication.status_changed",
      entity_type: "platform_publication",
      entity_id: pub.id,
      metadata: {
        platform: pub.platform,
        status: update.status,
        url: nextPublishedUrl,
      },
    });
    return;
  }

  if (!isMockMode()) throw new Error("Database is not configured.");

  mutate((db) => {
    const pub = db.platform_publications.find((p) => p.id === pubId);
    if (!pub) throw new Error("Publishing record not found");
    if (!canUpdatePublication(actor, pub)) {
      throw new Error("You are not assigned to publish on this platform.");
    }
    const post = db.content_posts.find((p) => p.id === pub.post_id);
    if (!post) throw new Error("Post not found");
    const tasks = db.post_tasks.filter((t) => t.post_id === post.id);

    const now = new Date().toISOString();

    if (update.status === "published") {
      const url = update.url?.trim();
      if (!url || !isValidUrl(url)) {
        throw new Error(
          "A valid published URL (http/https) is required to mark a platform as published.",
        );
      }
      pub.published_url = url;
      pub.published_at = now;
    }

    if (update.status === "ready" && !isReadyToPublish(post, tasks)) {
      throw new Error(
        "A platform can only be marked ready once design and caption are complete.",
      );
    }

    pub.status = update.status;
    if (update.notes !== undefined) {
      pub.publishing_notes = update.notes?.trim() || null;
    }
    pub.updated_at = now;

    appendActivity(db, {
      organization_id: actor.organization_id,
      post_id: pub.post_id,
      actor_id: actor.id,
      action:
        update.status === "published"
          ? "publication.published"
          : update.status === "failed"
            ? "publication.failed"
            : "publication.status_changed",
      entity_type: "platform_publication",
      entity_id: pub.id,
      metadata: {
        platform: pub.platform,
        status: update.status,
        url: pub.published_url,
      },
    });
  });
}

export async function assignPublisher(
  actor: SessionUser,
  pubId: string,
  assigneeId: string | null,
): Promise<void> {
  if (!canAssignTasks(actor.role)) {
    throw new Error("You are not allowed to change publishing assignments.");
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: pubRow, error: fetchError } = await supabase
      .from("platform_publications")
      .select("*")
      .eq("id", pubId)
      .maybeSingle();
    if (fetchError) throw new Error(fetchError.message);
    if (!pubRow) throw new Error("Publishing record not found");

    if (
      assigneeId &&
      !(await isSupabaseActiveMember(supabase, actor.organization_id, assigneeId))
    ) {
      throw new Error("Selected member is not part of this workspace.");
    }

    const pub = pubRow as PlatformPublication;
    const previous = pub.assigned_to;
    const { error: updateError } = await supabase
      .from("platform_publications")
      .update({ assigned_to: assigneeId })
      .eq("id", pubId);
    if (updateError) throw new Error(updateError.message);

    await insertSupabaseActivity(supabase, {
      organization_id: actor.organization_id,
      post_id: pub.post_id,
      actor_id: actor.id,
      action: "publication.reassigned",
      entity_type: "platform_publication",
      entity_id: pub.id,
      metadata: { platform: pub.platform, from: previous, to: assigneeId },
    });
    return;
  }

  if (!isMockMode()) throw new Error("Database is not configured.");

  mutate((db) => {
    const pub = db.platform_publications.find((p) => p.id === pubId);
    if (!pub) throw new Error("Publishing record not found");
    if (assigneeId && !isMember(db, actor.organization_id, assigneeId)) {
      throw new Error("Selected member is not part of this workspace.");
    }
    const previous = pub.assigned_to;
    pub.assigned_to = assigneeId;
    pub.updated_at = new Date().toISOString();

    appendActivity(db, {
      organization_id: actor.organization_id,
      post_id: pub.post_id,
      actor_id: actor.id,
      action: "publication.reassigned",
      entity_type: "platform_publication",
      entity_id: pub.id,
      metadata: { platform: pub.platform, from: previous, to: assigneeId },
    });
  });
}

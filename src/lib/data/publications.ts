import { getDb, mutate } from "../store";
import { isReadyToPublish } from "../status";
import { canAssignTasks, canUpdatePublication } from "../permissions";
import type {
  ContentPost,
  PlatformPublication,
  Profile,
  PublicationStatus,
  SessionUser,
} from "../types";
import { isValidUrl } from "../utils";
import { appendActivity } from "./activity";
import { isMember, profileMap } from "./shared";

export interface PublicationWithContext extends PlatformPublication {
  post?: ContentPost;
  assignee?: Profile;
}

export function listPublicationsForUser(
  orgId: string,
  userId: string,
): PublicationWithContext[] {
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

export function getPublication(id: string): PlatformPublication | null {
  return getDb().platform_publications.find((p) => p.id === id) ?? null;
}

export interface PublishUpdate {
  status: PublicationStatus;
  url?: string | null;
  notes?: string | null;
}

export function updatePublication(
  actor: SessionUser,
  pubId: string,
  update: PublishUpdate,
): void {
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
        "A platform can only be marked ready once design and caption are complete and the post is approved.",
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

export function assignPublisher(
  actor: SessionUser,
  pubId: string,
  assigneeId: string | null,
): void {
  mutate((db) => {
    const pub = db.platform_publications.find((p) => p.id === pubId);
    if (!pub) throw new Error("Publishing record not found");
    if (!canAssignTasks(actor.role)) {
      throw new Error("You are not allowed to change publishing assignments.");
    }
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

import { getDb, mutate } from "../store";
import { computePostStatus } from "../status";
import type {
  AggregatedStatus,
  ContentPost,
  Database,
  Platform,
  PlatformPublication,
  PostAsset,
  PostCaption,
  PostCategory,
  PostTask,
  Priority,
  SessionUser,
} from "../types";
import { newId } from "../utils";
import { appendActivity } from "./activity";

export interface PostRelations {
  tasks: PostTask[];
  captions: PostCaption[];
  publications: PlatformPublication[];
  assets: PostAsset[];
}

export interface PostWithRelations extends PostRelations {
  post: ContentPost;
  status: AggregatedStatus;
}

function relationsFor(db: Database, postId: string): PostRelations {
  return {
    tasks: db.post_tasks.filter((t) => t.post_id === postId),
    captions: db.post_captions.filter((c) => c.post_id === postId),
    publications: db.platform_publications.filter((p) => p.post_id === postId),
    assets: db.post_assets.filter((a) => a.post_id === postId),
  };
}

export function hydrate(db: Database, post: ContentPost): PostWithRelations {
  const rel = relationsFor(db, post.id);
  return {
    post,
    ...rel,
    status: computePostStatus(post, rel.tasks, rel.publications),
  };
}

export function listPosts(
  orgId: string,
  opts: { includeArchived?: boolean } = {},
): PostWithRelations[] {
  const db = getDb();
  return db.content_posts
    .filter(
      (p) =>
        p.organization_id === orgId && (opts.includeArchived || !p.archived_at),
    )
    .sort((a, b) => {
      const byDate = a.scheduled_date.localeCompare(b.scheduled_date);
      return byDate !== 0 ? byDate : a.created_at.localeCompare(b.created_at);
    })
    .map((p) => hydrate(db, p));
}

export function getPost(id: string): PostWithRelations | null {
  const db = getDb();
  const post = db.content_posts.find((p) => p.id === id);
  if (!post) return null;
  return hydrate(db, post);
}

export function postsInRange(
  orgId: string,
  fromISO: string,
  toISO: string,
): PostWithRelations[] {
  const db = getDb();
  return db.content_posts
    .filter(
      (p) =>
        p.organization_id === orgId &&
        !p.archived_at &&
        p.scheduled_date >= fromISO &&
        p.scheduled_date <= toISO,
    )
    .map((p) => hydrate(db, p));
}

export interface PostAssignments {
  design?: string | null;
  caption?: string | null;
  review?: string | null;
  publishers?: Partial<Record<Platform, string | null>>;
}

export interface PostInput {
  title: string;
  description?: string | null;
  category: PostCategory;
  scheduled_date: string;
  scheduled_time?: string | null;
  platforms: Platform[];
  priority: Priority;
  reference_url?: string | null;
  internal_notes?: string | null;
  assignments?: PostAssignments;
}

const TASK_TYPES = ["design", "caption", "review"] as const;

function assignmentFor(a: PostAssignments | undefined, type: string) {
  if (!a) return null;
  if (type === "design") return a.design ?? null;
  if (type === "caption") return a.caption ?? null;
  if (type === "review") return a.review ?? null;
  return null;
}

export function createPost(
  actor: SessionUser,
  input: PostInput,
): ContentPost {
  return mutate((db) => {
    const now = new Date().toISOString();
    const post: ContentPost = {
      id: newId(),
      organization_id: actor.organization_id,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      category: input.category,
      scheduled_date: input.scheduled_date,
      scheduled_time: input.scheduled_time || null,
      timezone: "Asia/Kolkata",
      priority: input.priority,
      reference_url: input.reference_url?.trim() || null,
      internal_notes: input.internal_notes?.trim() || null,
      approval_status: "not_submitted",
      approval_note: null,
      created_by: actor.id,
      created_at: now,
      updated_at: now,
      archived_at: null,
    };
    db.content_posts.push(post);

    // One task per default type (PRD 4.3). Owners are optional at creation;
    // unassigned tasks surface in the "needs attention" panel.
    for (const type of TASK_TYPES) {
      db.post_tasks.push({
        id: newId(),
        post_id: post.id,
        task_type: type,
        assigned_to: assignmentFor(input.assignments, type),
        status: "not_started",
        due_at: new Date(
          `${input.scheduled_date}T18:00:00+05:30`,
        ).toISOString(),
        blocked_reason: null,
        completed_at: null,
        completed_by: null,
        created_at: now,
        updated_at: now,
      });
    }

    // One independent publishing record per selected platform (PRD 4.5).
    for (const platform of input.platforms) {
      db.platform_publications.push({
        id: newId(),
        post_id: post.id,
        platform,
        assigned_to: input.assignments?.publishers?.[platform] ?? null,
        status: "not_ready",
        published_url: null,
        scheduled_at: input.scheduled_time
          ? new Date(
              `${input.scheduled_date}T${input.scheduled_time}:00+05:30`,
            ).toISOString()
          : null,
        published_at: null,
        publishing_notes: null,
        created_at: now,
        updated_at: now,
      });
    }

    appendActivity(db, {
      organization_id: actor.organization_id,
      post_id: post.id,
      actor_id: actor.id,
      action: "post.created",
      entity_type: "post",
      entity_id: post.id,
      metadata: { title: post.title, platforms: input.platforms },
    });

    return post;
  });
}

export function updatePost(
  actor: SessionUser,
  id: string,
  input: PostInput,
): void {
  mutate((db) => {
    const post = db.content_posts.find((p) => p.id === id);
    if (!post) throw new Error("Post not found");
    const now = new Date().toISOString();

    post.title = input.title.trim();
    post.description = input.description?.trim() || null;
    post.category = input.category;
    post.scheduled_date = input.scheduled_date;
    post.scheduled_time = input.scheduled_time || null;
    post.priority = input.priority;
    post.reference_url = input.reference_url?.trim() || null;
    post.internal_notes = input.internal_notes?.trim() || null;
    post.updated_at = now;

    // Reconcile platform publication records.
    const existing = db.platform_publications.filter((p) => p.post_id === id);
    const wanted = new Set(input.platforms);
    for (const pub of existing) {
      if (!wanted.has(pub.platform) && pub.status === "not_ready") {
        db.platform_publications = db.platform_publications.filter(
          (p) => p.id !== pub.id,
        );
      }
    }
    for (const platform of input.platforms) {
      const found = existing.find((p) => p.platform === platform);
      if (!found) {
        db.platform_publications.push({
          id: newId(),
          post_id: id,
          platform,
          assigned_to: input.assignments?.publishers?.[platform] ?? null,
          status: "not_ready",
          published_url: null,
          scheduled_at: post.scheduled_time
            ? new Date(
                `${post.scheduled_date}T${post.scheduled_time}:00+05:30`,
              ).toISOString()
            : null,
          published_at: null,
          publishing_notes: null,
          created_at: now,
          updated_at: now,
        });
      }
    }

    // Update task owners if provided.
    const a = input.assignments;
    if (a) {
      const tasks = db.post_tasks.filter((t) => t.post_id === id);
      const setOwner = (type: string, owner: string | null | undefined) => {
        if (owner === undefined) return;
        const t = tasks.find((x) => x.task_type === type);
        if (t) {
          t.assigned_to = owner;
          t.updated_at = now;
        }
      };
      setOwner("design", a.design);
      setOwner("caption", a.caption);
      setOwner("review", a.review);

      if (a.publishers) {
        for (const pub of db.platform_publications.filter(
          (p) => p.post_id === id,
        )) {
          if (a.publishers[pub.platform] !== undefined) {
            pub.assigned_to = a.publishers[pub.platform] ?? null;
            pub.updated_at = now;
          }
        }
      }
    }

    appendActivity(db, {
      organization_id: actor.organization_id,
      post_id: id,
      actor_id: actor.id,
      action: "post.updated",
      entity_type: "post",
      entity_id: id,
      metadata: { title: post.title },
    });
  });
}

export function setPostArchived(
  actor: SessionUser,
  id: string,
  archived: boolean,
): void {
  mutate((db) => {
    const post = db.content_posts.find((p) => p.id === id);
    if (!post) throw new Error("Post not found");
    post.archived_at = archived ? new Date().toISOString() : null;
    post.updated_at = new Date().toISOString();
    appendActivity(db, {
      organization_id: actor.organization_id,
      post_id: id,
      actor_id: actor.id,
      action: archived ? "post.archived" : "post.unarchived",
      entity_type: "post",
      entity_id: id,
      metadata: { title: post.title },
    });
  });
}

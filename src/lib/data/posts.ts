import { getDb, mutate } from "../store";
import { computePostStatus } from "../status";
import { isMockMode, isSupabaseConfigured } from "../supabase/env";
import { createSupabaseServerClient } from "../supabase/server";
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
import { appendActivity, insertSupabaseActivity } from "./activity";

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

interface SupabasePostRow extends ContentPost {
  post_tasks?: PostTask[];
  post_captions?: PostCaption[];
  platform_publications?: PlatformPublication[];
  post_assets?: PostAsset[];
}

function hydrateSupabaseRow(row: SupabasePostRow): PostWithRelations {
  const {
    post_tasks = [],
    post_captions = [],
    platform_publications = [],
    post_assets = [],
    ...post
  } = row;
  return {
    post,
    tasks: post_tasks,
    captions: post_captions,
    publications: platform_publications,
    assets: post_assets,
    status: computePostStatus(post, post_tasks, platform_publications),
  };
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

export async function listPosts(
  orgId: string,
  opts: { includeArchived?: boolean } = {},
): Promise<PostWithRelations[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("content_posts")
      .select(
        "*, post_tasks(*), post_captions(*), platform_publications(*), post_assets(*)",
      )
      .eq("organization_id", orgId)
      .order("scheduled_date", { ascending: true })
      .order("created_at", { ascending: true });
    if (!opts.includeArchived) {
      query = query.is("archived_at", null);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return ((data ?? []) as SupabasePostRow[]).map(hydrateSupabaseRow);
  }

  if (!isMockMode()) return [];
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

export async function getPost(id: string): Promise<PostWithRelations | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("content_posts")
      .select(
        "*, post_tasks(*), post_captions(*), platform_publications(*), post_assets(*)",
      )
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return null;
    return hydrateSupabaseRow(data as SupabasePostRow);
  }

  if (!isMockMode()) return null;
  const db = getDb();
  const post = db.content_posts.find((p) => p.id === id);
  if (!post) return null;
  return hydrate(db, post);
}

export async function postsInRange(
  orgId: string,
  fromISO: string,
  toISO: string,
): Promise<PostWithRelations[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("content_posts")
      .select(
        "*, post_tasks(*), post_captions(*), platform_publications(*), post_assets(*)",
      )
      .eq("organization_id", orgId)
      .is("archived_at", null)
      .gte("scheduled_date", fromISO)
      .lte("scheduled_date", toISO);
    if (error) throw new Error(error.message);
    return ((data ?? []) as SupabasePostRow[]).map(hydrateSupabaseRow);
  }

  if (!isMockMode()) return [];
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

export async function createPost(
  actor: SessionUser,
  input: PostInput,
): Promise<ContentPost> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: post, error: postError } = await supabase
      .from("content_posts")
      .insert({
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
        created_by: actor.id,
      })
      .select("*")
      .single();

    if (postError || !post) {
      throw new Error(postError?.message ?? "Could not create post.");
    }

    const dueAt = new Date(`${input.scheduled_date}T18:00:00+05:30`).toISOString();
    const taskRows = TASK_TYPES.map((type) => ({
      post_id: post.id,
      task_type: type,
      assigned_to: assignmentFor(input.assignments, type),
      status: "not_started" as const,
      due_at: dueAt,
    }));

    const { error: taskError } = await supabase
      .from("post_tasks")
      .insert(taskRows);
    if (taskError) {
      await supabase.from("content_posts").delete().eq("id", post.id);
      throw new Error(taskError.message);
    }

    if (input.platforms.length > 0) {
      const scheduledAt = input.scheduled_time
        ? new Date(
            `${input.scheduled_date}T${input.scheduled_time}:00+05:30`,
          ).toISOString()
        : null;
      const pubRows = input.platforms.map((platform) => ({
        post_id: post.id,
        platform,
        assigned_to: input.assignments?.publishers?.[platform] ?? null,
        status: "not_ready" as const,
        scheduled_at: scheduledAt,
      }));
      const { error: pubError } = await supabase
        .from("platform_publications")
        .insert(pubRows);
      if (pubError) {
        await supabase.from("content_posts").delete().eq("id", post.id);
        throw new Error(pubError.message);
      }
    }

    await insertSupabaseActivity(supabase, {
      organization_id: actor.organization_id,
      post_id: post.id,
      actor_id: actor.id,
      action: "post.created",
      entity_type: "post",
      entity_id: post.id,
      metadata: { title: post.title, platforms: input.platforms },
    });

    return post as ContentPost;
  }

  if (!isMockMode()) {
    throw new Error("Database is not configured.");
  }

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
      created_by: actor.id,
      created_at: now,
      updated_at: now,
      archived_at: null,
    };
    db.content_posts.push(post);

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

export async function updatePost(
  actor: SessionUser,
  id: string,
  input: PostInput,
): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: post, error: updateError } = await supabase
      .from("content_posts")
      .update({
        title: input.title.trim(),
        description: input.description?.trim() || null,
        category: input.category,
        scheduled_date: input.scheduled_date,
        scheduled_time: input.scheduled_time || null,
        priority: input.priority,
        reference_url: input.reference_url?.trim() || null,
        internal_notes: input.internal_notes?.trim() || null,
      })
      .eq("id", id)
      .eq("organization_id", actor.organization_id)
      .select("*")
      .maybeSingle();

    if (updateError) throw new Error(updateError.message);
    if (!post) throw new Error("Post not found");

    const { data: existingPubs, error: pubsError } = await supabase
      .from("platform_publications")
      .select("*")
      .eq("post_id", id);
    if (pubsError) throw new Error(pubsError.message);

    const existing = (existingPubs ?? []) as PlatformPublication[];
    const wanted = new Set(input.platforms);

    const toDeleteIds = existing
      .filter((pub) => !wanted.has(pub.platform) && pub.status === "not_ready")
      .map((pub) => pub.id);
    if (toDeleteIds.length > 0) {
      const { error } = await supabase
        .from("platform_publications")
        .delete()
        .in("id", toDeleteIds);
      if (error) throw new Error(error.message);
    }

    const scheduledAt = input.scheduled_time
      ? new Date(
          `${input.scheduled_date}T${input.scheduled_time}:00+05:30`,
        ).toISOString()
      : null;

    const toInsert = input.platforms
      .filter((platform) => !existing.some((p) => p.platform === platform))
      .map((platform) => ({
        post_id: id,
        platform,
        assigned_to: input.assignments?.publishers?.[platform] ?? null,
        status: "not_ready" as const,
        scheduled_at: scheduledAt,
      }));
    if (toInsert.length > 0) {
      const { error } = await supabase
        .from("platform_publications")
        .insert(toInsert);
      if (error) throw new Error(error.message);
    }

    const a = input.assignments;
    if (a) {
      const taskUpdates: [string, string | null | undefined][] = [
        ["design", a.design],
        ["caption", a.caption],
        ["review", a.review],
      ];
      for (const [taskType, owner] of taskUpdates) {
        if (owner === undefined) continue;
        const { error } = await supabase
          .from("post_tasks")
          .update({ assigned_to: owner })
          .eq("post_id", id)
          .eq("task_type", taskType);
        if (error) throw new Error(error.message);
      }

      if (a.publishers) {
        for (const pub of existing) {
          if (a.publishers[pub.platform] !== undefined) {
            const { error } = await supabase
              .from("platform_publications")
              .update({ assigned_to: a.publishers[pub.platform] ?? null })
              .eq("id", pub.id);
            if (error) throw new Error(error.message);
          }
        }
      }
    }

    await insertSupabaseActivity(supabase, {
      organization_id: actor.organization_id,
      post_id: id,
      actor_id: actor.id,
      action: "post.updated",
      entity_type: "post",
      entity_id: id,
      metadata: { title: (post as ContentPost).title },
    });
    return;
  }

  if (!isMockMode()) {
    throw new Error("Database is not configured.");
  }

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

export async function setPostArchived(
  actor: SessionUser,
  id: string,
  archived: boolean,
): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: post, error } = await supabase
      .from("content_posts")
      .update({ archived_at: archived ? new Date().toISOString() : null })
      .eq("id", id)
      .eq("organization_id", actor.organization_id)
      .select("id, title")
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!post) throw new Error("Post not found");

    await insertSupabaseActivity(supabase, {
      organization_id: actor.organization_id,
      post_id: id,
      actor_id: actor.id,
      action: archived ? "post.archived" : "post.unarchived",
      entity_type: "post",
      entity_id: id,
      metadata: { title: post.title },
    });
    return;
  }

  if (!isMockMode()) {
    throw new Error("Database is not configured.");
  }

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

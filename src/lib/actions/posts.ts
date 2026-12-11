"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  createPost,
  setPostArchived,
  updatePost,
  type PostAssignments,
} from "@/lib/data/posts";
import {
  actionError,
  actionOk,
  errorMessage,
  field,
  type ActionResult,
} from "@/lib/form";
import { canArchivePost, canCreatePost, canEditPost } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { PLATFORMS, type Platform } from "@/lib/types";
import { postFormSchema } from "@/lib/validation";

function str(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function parsePostForm(formData: FormData) {
  return postFormSchema.safeParse({
    title: str(formData, "title"),
    description: str(formData, "description"),
    category: str(formData, "category"),
    scheduled_date: str(formData, "scheduled_date"),
    scheduled_time: str(formData, "scheduled_time"),
    priority: str(formData, "priority"),
    platforms: formData.getAll("platforms").map(String),
    reference_url: str(formData, "reference_url"),
    internal_notes: str(formData, "internal_notes"),
    design_assignee: str(formData, "design_assignee"),
    caption_assignee: str(formData, "caption_assignee"),
    review_assignee: str(formData, "review_assignee"),
  });
}

function publishersFrom(formData: FormData): Partial<Record<Platform, string | null>> {
  const publishers: Partial<Record<Platform, string | null>> = {};
  for (const platform of PLATFORMS) {
    const id = field(formData, `publisher_${platform}`);
    publishers[platform] = id ?? null;
  }
  return publishers;
}

function buildAssignments(formData: FormData): PostAssignments {
  return {
    design: field(formData, "design_assignee"),
    caption: field(formData, "caption_assignee"),
    review: field(formData, "review_assignee"),
    publishers: publishersFrom(formData),
  };
}

export async function createPostAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser();
  if (!canCreatePost(user.role)) {
    return actionError("You do not have permission to create posts.");
  }

  const parsed = parsePostForm(formData);
  if (!parsed.success) {
    return actionError(parsed.error.issues[0]?.message ?? "Check the form.");
  }
  const values = parsed.data;

  let postId: string;
  try {
    const post = await createPost(user, {
      title: values.title,
      description: values.description ?? null,
      category: values.category,
      scheduled_date: values.scheduled_date,
      scheduled_time: values.scheduled_time || null,
      platforms: values.platforms,
      priority: values.priority,
      reference_url: values.reference_url ?? null,
      internal_notes: values.internal_notes ?? null,
      assignments: buildAssignments(formData),
    });
    postId = post.id;
  } catch (err) {
    return actionError(errorMessage(err, "Could not create the post."));
  }

  revalidatePath("/posts");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  redirect(`/posts/${postId}`);
}

export async function updatePostAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser();
  if (!canEditPost(user.role)) {
    return actionError("You do not have permission to edit posts.");
  }

  const postId = field(formData, "postId");
  if (!postId) return actionError("Missing post reference.");

  const parsed = parsePostForm(formData);
  if (!parsed.success) {
    return actionError(parsed.error.issues[0]?.message ?? "Check the form.");
  }
  const values = parsed.data;

  try {
    await updatePost(user, postId, {
      title: values.title,
      description: values.description ?? null,
      category: values.category,
      scheduled_date: values.scheduled_date,
      scheduled_time: values.scheduled_time || null,
      platforms: values.platforms,
      priority: values.priority,
      reference_url: values.reference_url ?? null,
      internal_notes: values.internal_notes ?? null,
      assignments: buildAssignments(formData),
    });
  } catch (err) {
    return actionError(errorMessage(err, "Could not update the post."));
  }

  revalidatePath("/posts");
  revalidatePath(`/posts/${postId}`);
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  redirect(`/posts/${postId}`);
}

export async function archivePostAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser();
  if (!canArchivePost(user.role)) {
    return actionError("You do not have permission to archive posts.");
  }
  const postId = field(formData, "postId");
  const archived = field(formData, "archived") === "true";
  if (!postId) return actionError("Missing post reference.");

  try {
    await setPostArchived(user, postId, archived);
  } catch (err) {
    return actionError(errorMessage(err, "Could not update the post."));
  }

  revalidatePath("/posts");
  revalidatePath(`/posts/${postId}`);
  revalidatePath("/dashboard");
  return actionOk(archived ? "Post archived." : "Post restored.");
}

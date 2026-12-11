// Domain model for Post Manager.
//
// These types mirror the target Supabase Postgres schema (see
// supabase/migrations and DATABASE.md). All timestamps are ISO-8601 UTC
// strings; dates are "YYYY-MM-DD" and times are "HH:mm" in the post timezone.

export const ROLES = ["admin", "coordinator", "volunteer"] as const;
export type Role = (typeof ROLES)[number];

export const POST_CATEGORIES = [
  "speaker_announcement",
  "workshop_announcement",
  "event_announcement",
  "registration_announcement",
  "reminder",
  "sponsor_announcement",
  "community_update",
  "event_recap",
  "other",
] as const;
export type PostCategory = (typeof POST_CATEGORIES)[number];

export const PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const PLATFORMS = ["linkedin", "x", "instagram"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const TASK_TYPES = ["design", "caption", "review"] as const;
export type TaskType = (typeof TASK_TYPES)[number];

export const TASK_STATUSES = [
  "not_started",
  "in_progress",
  "completed",
  "blocked",
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const PUBLICATION_STATUSES = [
  "not_ready",
  "ready",
  "publishing",
  "published",
  "failed",
] as const;
export type PublicationStatus = (typeof PUBLICATION_STATUSES)[number];

export const APPROVAL_STATUSES = [
  "not_submitted",
  "pending_review",
  "approved",
  "changes_requested",
] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export const ASSET_TYPES = [
  "design",
  "image",
  "video",
  "document",
  "other",
] as const;
export type AssetType = (typeof ASSET_TYPES)[number];

/** Aggregated post status, always derived — never stored. */
export const AGGREGATED_STATUSES = [
  "not_started",
  "in_production",
  "ready_for_publishing",
  "partially_published",
  "fully_published",
] as const;
export type AggregatedStatus = (typeof AGGREGATED_STATUSES)[number];

export interface Organization {
  id: string;
  name: string;
  slug: string;
  created_at: string;
}

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Membership {
  id: string;
  organization_id: string;
  user_id: string;
  role: Role;
  created_at: string;
}

export interface ContentPost {
  id: string;
  organization_id: string;
  title: string;
  description: string | null;
  category: PostCategory;
  scheduled_date: string; // YYYY-MM-DD
  scheduled_time: string | null; // HH:mm
  timezone: string; // default Asia/Kolkata
  priority: Priority;
  reference_url: string | null;
  internal_notes: string | null;
  // Approval lifecycle (PRD 4.4). Stored directly so the review state is
  // unambiguous and can gate "ready to publish".
  approval_status: ApprovalStatus;
  approval_note: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}

export interface PostTask {
  id: string;
  post_id: string;
  task_type: TaskType;
  assigned_to: string | null;
  status: TaskStatus;
  due_at: string | null;
  blocked_reason: string | null;
  completed_at: string | null;
  completed_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PostCaption {
  id: string;
  post_id: string;
  platform: Platform | null; // null = general caption
  caption_text: string;
  hashtags: string | null;
  updated_by: string;
  created_at: string;
  updated_at: string;
}

export interface PlatformPublication {
  id: string;
  post_id: string;
  platform: Platform;
  assigned_to: string | null;
  status: PublicationStatus;
  published_url: string | null;
  scheduled_at: string | null;
  published_at: string | null;
  publishing_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface PostAsset {
  id: string;
  post_id: string;
  uploaded_by: string;
  file_name: string;
  storage_path: string;
  mime_type: string;
  file_size: number;
  asset_type: AssetType;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  organization_id: string;
  post_id: string | null;
  actor_id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface Database {
  organizations: Organization[];
  profiles: Profile[];
  memberships: Membership[];
  content_posts: ContentPost[];
  post_tasks: PostTask[];
  post_captions: PostCaption[];
  platform_publications: PlatformPublication[];
  post_assets: PostAsset[];
  activity_logs: ActivityLog[];
}

/** The authenticated principal used across the app (mock session today). */
export interface SessionUser {
  id: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  role: Role;
  organization_id: string;
  organization_name: string;
}

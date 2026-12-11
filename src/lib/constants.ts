import type {
  AggregatedStatus,
  ApprovalStatus,
  AssetType,
  Platform,
  PostCategory,
  Priority,
  PublicationStatus,
  Role,
  TaskStatus,
  TaskType,
} from "./types";

export const APP_NAME = "Post Manager";
export const APP_TIMEZONE = "Asia/Kolkata";

/**
 * Session cookie name. Kept here (a module with no server-only imports) so
 * `proxy.ts` can read it without pulling `next/headers` into the proxy runtime.
 */
export const SESSION_COOKIE = "pm_session";

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  coordinator: "Coordinator",
  volunteer: "Volunteer",
};

export const CATEGORY_LABELS: Record<PostCategory, string> = {
  speaker_announcement: "Speaker announcement",
  workshop_announcement: "Workshop announcement",
  event_announcement: "Event announcement",
  registration_announcement: "Registration announcement",
  reminder: "Reminder",
  sponsor_announcement: "Sponsor announcement",
  community_update: "Community update",
  event_recap: "Event recap",
  other: "Other",
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  low: "Low",
  normal: "Normal",
  high: "High",
  urgent: "Urgent",
};

export const PLATFORM_LABELS: Record<Platform, string> = {
  linkedin: "LinkedIn",
  x: "X",
  instagram: "Instagram",
};

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  design: "Design",
  caption: "Caption writing",
  review: "Review & approval",
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  completed: "Completed",
  blocked: "Blocked",
};

export const PUBLICATION_STATUS_LABELS: Record<PublicationStatus, string> = {
  not_ready: "Not ready",
  ready: "Ready to publish",
  publishing: "Publishing in progress",
  published: "Published",
  failed: "Failed / needs attention",
};

export const APPROVAL_STATUS_LABELS: Record<ApprovalStatus, string> = {
  not_submitted: "Not submitted",
  pending_review: "Pending review",
  approved: "Approved",
  changes_requested: "Changes requested",
};

export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  design: "Design",
  image: "Image",
  video: "Video",
  document: "Document",
  other: "Other",
};

export const AGGREGATED_STATUS_LABELS: Record<AggregatedStatus, string> = {
  not_started: "Not started",
  in_production: "In production",
  ready_for_publishing: "Ready for publishing",
  partially_published: "Partially published",
  fully_published: "Fully published",
};

/** Badge tone keys, mapped to classes in the Badge component. */
export type Tone =
  | "neutral"
  | "info"
  | "progress"
  | "success"
  | "warning"
  | "danger"
  | "purple";

export const TASK_STATUS_TONES: Record<TaskStatus, Tone> = {
  not_started: "neutral",
  in_progress: "progress",
  completed: "success",
  blocked: "danger",
};

export const PUBLICATION_STATUS_TONES: Record<PublicationStatus, Tone> = {
  not_ready: "neutral",
  ready: "info",
  publishing: "progress",
  published: "success",
  failed: "danger",
};

export const APPROVAL_STATUS_TONES: Record<ApprovalStatus, Tone> = {
  not_submitted: "neutral",
  pending_review: "warning",
  approved: "success",
  changes_requested: "danger",
};

export const AGGREGATED_STATUS_TONES: Record<AggregatedStatus, Tone> = {
  not_started: "neutral",
  in_production: "progress",
  ready_for_publishing: "info",
  partially_published: "purple",
  fully_published: "success",
};

export const PRIORITY_TONES: Record<Priority, Tone> = {
  low: "neutral",
  normal: "neutral",
  high: "warning",
  urgent: "danger",
};

export const ROLE_TONES: Record<Role, Tone> = {
  admin: "danger",
  coordinator: "info",
  volunteer: "neutral",
};

/** Maximum upload size for a single asset (PRD 4.7). */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const ALLOWED_UPLOAD_MIME = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
] as const;

import type { PlatformPublication, PostTask, Role, SessionUser } from "./types";

// Central authorization policy, applied by the data layer on every mutation
// (mirrors the RLS policies defined in supabase/migrations). The UI also uses
// these helpers for affordances, but the data layer is the real gate.

export function isAdmin(role: Role | undefined): boolean {
  return role === "admin";
}

export function isStaff(role: Role | undefined): boolean {
  return role === "admin" || role === "coordinator";
}

export function canManageMembers(role: Role): boolean {
  return role === "admin";
}

export function canCreatePost(role: Role): boolean {
  return isStaff(role);
}

export function canEditPost(role: Role): boolean {
  return isStaff(role);
}

export function canArchivePost(role: Role): boolean {
  return isStaff(role);
}

export function canAssignTasks(role: Role): boolean {
  return isStaff(role);
}

export function canReview(role: Role): boolean {
  return isStaff(role);
}

export function canManageSettings(role: Role): boolean {
  return role === "admin";
}

/** Volunteers may only update tasks assigned to them; staff may update any. */
export function canUpdateTask(user: SessionUser, task: PostTask): boolean {
  if (isStaff(user.role)) return true;
  return task.assigned_to === user.id;
}

export function canUpdatePublication(
  user: SessionUser,
  pub: PlatformPublication,
): boolean {
  if (isStaff(user.role)) return true;
  return pub.assigned_to === user.id;
}

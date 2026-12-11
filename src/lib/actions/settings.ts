"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { updateProfile } from "@/lib/data/members";
import {
  actionError,
  actionOk,
  errorMessage,
  type ActionResult,
} from "@/lib/form";
import { canManageSettings } from "@/lib/permissions";
import { clearSessionCookie, requireUser } from "@/lib/session";
import { resetDb } from "@/lib/store";
import { isMockMode, isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function updateProfileAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser();
  const fullName = String(formData.get("full_name") ?? "");

  try {
    await updateProfile(user, { full_name: fullName });
  } catch (err) {
    return actionError(errorMessage(err, "Could not save your profile."));
  }

  revalidatePath("/settings");
  revalidatePath("/dashboard");
  return actionOk("Profile updated.");
}

export async function updatePasswordAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  await requireUser();
  if (!isSupabaseConfigured()) {
    return actionError("Password management requires Supabase Auth.");
  }

  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm_password") ?? "");
  if (password.length < 8) {
    return actionError("Password must be at least 8 characters.");
  }
  if (password !== confirm) {
    return actionError("Passwords do not match.");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return actionError(error.message);
  }

  return actionOk("Password updated.");
}

/**
 * Regenerate the demo dataset (local dev mock mode only).
 */
export async function resetDemoDataAction(): Promise<void> {
  const user = await requireUser();
  if (!isMockMode()) {
    throw new Error("Demo reset is disabled when running with Supabase.");
  }
  if (!canManageSettings(user.role)) {
    throw new Error("Only administrators can reset demo data.");
  }
  resetDb();
  await clearSessionCookie();
  redirect("/login");
}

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

export async function updateProfileAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser();
  const fullName = String(formData.get("full_name") ?? "");

  try {
    updateProfile(user, { full_name: fullName });
  } catch (err) {
    return actionError(errorMessage(err, "Could not save your profile."));
  }

  revalidatePath("/settings");
  revalidatePath("/dashboard");
  return actionOk("Profile updated.");
}

/**
 * Regenerate the demo dataset. Because the seed assigns new ids, the current
 * session becomes invalid — we clear it and return to the sign-in screen.
 */
export async function resetDemoDataAction(): Promise<void> {
  const user = await requireUser();
  if (!canManageSettings(user.role)) {
    throw new Error("Only administrators can reset demo data.");
  }
  resetDb();
  await clearSessionCookie();
  redirect("/login");
}

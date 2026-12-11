"use server";

import { revalidatePath } from "next/cache";
import {
  createMember,
  setMemberActive,
  updateMemberRole,
} from "@/lib/data/members";
import {
  actionError,
  actionOk,
  errorMessage,
  field,
  type ActionResult,
} from "@/lib/form";
import { requireUser } from "@/lib/session";
import { ROLES, type Role } from "@/lib/types";
import { memberFormSchema } from "@/lib/validation";

function revalidateTeam(): void {
  revalidatePath("/team");
  revalidatePath("/settings");
  revalidatePath("/dashboard");
}

export async function createMemberAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = memberFormSchema.safeParse({
    full_name: String(formData.get("full_name") ?? ""),
    email: String(formData.get("email") ?? ""),
    role: String(formData.get("role") ?? ""),
    password: String(formData.get("password") ?? "").trim() || undefined,
  });
  if (!parsed.success) {
    return actionError(parsed.error.issues[0]?.message ?? "Check the form.");
  }

  let message = "Member added.";
  try {
    const result = await createMember(user, parsed.data);
    if (result.generatedPassword) {
      message = `Member added. Temporary password: ${result.generatedPassword}`;
    } else if (parsed.data.password) {
      message = "Member added. They can sign in immediately with that password.";
    }
  } catch (err) {
    return actionError(errorMessage(err, "Could not add the member."));
  }

  revalidateTeam();
  return actionOk(message);
}

export async function updateMemberRoleAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser();
  const userId = field(formData, "userId");
  const role = field(formData, "role") as Role | null;
  if (!userId || !role || !ROLES.includes(role)) {
    return actionError("Invalid role update.");
  }

  try {
    await updateMemberRole(user, userId, role);
  } catch (err) {
    return actionError(errorMessage(err, "Could not change the role."));
  }

  revalidateTeam();
  return actionOk("Role updated.");
}

export async function setMemberActiveAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser();
  const userId = field(formData, "userId");
  const active = field(formData, "active") === "true";
  if (!userId) return actionError("Invalid member.");

  try {
    await setMemberActive(user, userId, active);
  } catch (err) {
    return actionError(errorMessage(err, "Could not update member access."));
  }

  revalidateTeam();
  return actionOk(active ? "Member reactivated." : "Member deactivated.");
}

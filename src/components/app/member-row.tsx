"use client";

import { UserCheck, UserX } from "lucide-react";
import { useActionState } from "react";
import { RoleBadge } from "@/components/app/badges";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import {
  setMemberActiveAction,
  updateMemberRoleAction,
} from "@/lib/actions/members";
import { ROLES } from "@/lib/types";
import type { MemberRecord } from "@/lib/data/members";
import { ROLE_LABELS } from "@/lib/constants";

export function MemberRow({
  member,
  isAdmin,
  isSelf,
}: {
  member: MemberRecord;
  isAdmin: boolean;
  isSelf: boolean;
}) {
  const { profile } = member;
  const [roleState, roleAction] = useActionState(updateMemberRoleAction, null);
  const [activeState, activeAction] = useActionState(setMemberActiveAction, null);

  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={profile.full_name} />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold">
              {profile.full_name}
            </span>
            {isSelf ? (
              <span className="text-xs text-muted-foreground">(you)</span>
            ) : null}
            {!profile.is_active ? (
              <Badge tone="danger">Inactive</Badge>
            ) : null}
          </div>
          <p className="truncate text-xs text-muted-foreground">
            {profile.email}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {roleState && !roleState.ok ? (
          <span className="text-xs text-red-600">{roleState.error}</span>
        ) : null}
        {activeState && !activeState.ok ? (
          <span className="text-xs text-red-600">{activeState.error}</span>
        ) : null}

        {isAdmin ? (
          <form action={roleAction} className="flex items-center gap-2">
            <input type="hidden" name="userId" value={profile.id} />
            <Select
              name="role"
              aria-label="Role"
              defaultValue={member.membership.role}
              className="w-auto min-w-[140px]"
              onChange={(e) =>
                requestAnimationFrame(() => e.target.form?.requestSubmit())
              }
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </Select>
          </form>
        ) : (
          <RoleBadge role={member.membership.role} />
        )}

        {isAdmin && !isSelf ? (
          <form action={activeAction}>
            <input type="hidden" name="userId" value={profile.id} />
            <input
              type="hidden"
              name="active"
              value={profile.is_active ? "false" : "true"}
            />
            <Button
              type="submit"
              variant="outline"
              size="sm"
              className="gap-1.5"
            >
              {profile.is_active ? (
                <>
                  <UserX className="h-3.5 w-3.5" />
                  Deactivate
                </>
              ) : (
                <>
                  <UserCheck className="h-3.5 w-3.5" />
                  Reactivate
                </>
              )}
            </Button>
          </form>
        ) : null}
      </div>
    </div>
  );
}

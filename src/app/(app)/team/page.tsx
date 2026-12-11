import { UserPlus } from "lucide-react";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/app/action-form";
import { MemberRow } from "@/components/app/member-row";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/feedback";
import { createMemberAction } from "@/lib/actions/members";
import { ROLE_LABELS } from "@/lib/constants";
import { listMembers } from "@/lib/data/members";
import { canManageMembers, isStaff } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { ROLES } from "@/lib/types";

export const metadata = { title: "Team" };

export default async function TeamPage() {
  const user = await requireUser();
  if (!isStaff(user.role)) redirect("/dashboard");

  const members = await listMembers(user.organization_id);
  const admin = canManageMembers(user.role);
  const supabaseReady = isSupabaseConfigured();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team"
        description={`${members.length} ${
          members.length === 1 ? "member" : "members"
        } in ${user.organization_name}`}
      />

      {admin ? (
        <Card>
          <CardHeader>
            <CardTitle>Add a team member</CardTitle>
          </CardHeader>
          <CardContent>
            <ActionForm
              action={createMemberAction}
              submitLabel="Add member"
              submitVariant="primary"
              submitSize="sm"
              submitIcon={<UserPlus className="h-3.5 w-3.5" />}
              submitRowClassName="mt-0"
            >
              <div className={supabaseReady ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-4" : "grid gap-3 sm:grid-cols-3"}>
                <Field label="Full name" htmlFor="full_name">
                  <Input id="full_name" name="full_name" required />
                </Field>
                <Field label="Email" htmlFor="email">
                  <Input id="email" name="email" type="email" required />
                </Field>
                <Field label="Role" htmlFor="role">
                  <Select id="role" name="role" defaultValue="volunteer">
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </Select>
                </Field>
                {supabaseReady ? (
                  <Field
                    label="Temporary password"
                    htmlFor="password"
                    hint="Min 8 chars (auto-generated if blank)"
                  >
                    <Input
                      id="password"
                      name="password"
                      type="text"
                      autoComplete="off"
                      minLength={8}
                      placeholder="Auto-generate"
                    />
                  </Field>
                ) : null}
              </div>
            </ActionForm>
          </CardContent>
        </Card>
      ) : null}

      <div className="space-y-2">
        {members.map((member) => (
          <MemberRow
            key={member.profile.id}
            member={member}
            isAdmin={admin}
            isSelf={member.profile.id === user.id}
          />
        ))}
      </div>

      {!admin ? (
        <p className="text-xs text-muted-foreground">
          Only administrators can add members or change roles.
        </p>
      ) : null}
    </div>
  );
}

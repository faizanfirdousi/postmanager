import { ActionForm } from "@/components/app/action-form";
import { RoleBadge } from "@/components/app/badges";
import { ResetDemo } from "@/components/app/reset-demo";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/feedback";
import {
  updatePasswordAction,
  updateProfileAction,
} from "@/lib/actions/settings";
import { APP_NAME, APP_TIMEZONE } from "@/lib/constants";
import { canManageSettings } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { isMockMode, isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata = { title: "Settings" };

export default async function SettingsPage({
  searchParams,
}: PageProps<"/settings">) {
  const user = await requireUser();
  const params = await searchParams;
  const setupPassword = params.setup === "password";
  const supabaseReady = isSupabaseConfigured();
  const mockMode = isMockMode();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage your profile and workspace preferences."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {setupPassword ? (
            <div className="rounded-xl border border-[#b9dfc6] bg-[#ebf7ef] px-4 py-3 text-sm text-[#1e5c33]">
              Welcome! Set a password below so you can sign in anytime with your
              work email.
            </div>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Your profile</CardTitle>
            </CardHeader>
            <CardContent>
              <ActionForm
                action={updateProfileAction}
                submitLabel="Save profile"
                submitSize="sm"
                submitRowClassName="mt-0"
              >
                <Field label="Full name" htmlFor="full_name">
                  <Input
                    id="full_name"
                    name="full_name"
                    defaultValue={user.full_name}
                    required
                  />
                </Field>
                <Field
                  label="Email"
                  htmlFor="email"
                  hint="Set when you were onboarded"
                >
                  <Input id="email" defaultValue={user.email} disabled />
                </Field>
              </ActionForm>
            </CardContent>
          </Card>

          {supabaseReady ? (
            <Card>
              <CardHeader>
                <CardTitle>Password</CardTitle>
              </CardHeader>
              <CardContent>
                <ActionForm
                  action={updatePasswordAction}
                  submitLabel="Update password"
                  submitSize="sm"
                  submitRowClassName="mt-0"
                >
                  <Field
                    label="New password"
                    htmlFor="password"
                    hint="Minimum 8 characters"
                  >
                    <Input
                      id="password"
                      name="password"
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      required
                    />
                  </Field>
                  <Field label="Confirm password" htmlFor="confirm_password">
                    <Input
                      id="confirm_password"
                      name="confirm_password"
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      required
                    />
                  </Field>
                </ActionForm>
              </CardContent>
            </Card>
          ) : null}

          {mockMode && canManageSettings(user.role) ? (
            <Card>
              <CardHeader>
                <CardTitle>Danger zone</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Regenerate the demo dataset. Every post, task, caption and
                  activity log returns to its seeded state, and you will be
                  signed out.
                </p>
                <ResetDemo />
              </CardContent>
            </Card>
          ) : null}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Workspace</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Organization</span>
                <span className="font-medium">{user.organization_name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Your role</span>
                <RoleBadge role={user.role} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Timezone</span>
                <span className="font-medium">{APP_TIMEZONE}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">App</span>
                <span className="font-medium">{APP_NAME}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Data layer</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-muted-foreground">
              <p>
                {supabaseReady
                  ? "Connected to Supabase (Postgres with Row Level Security, Supabase Auth, and private Supabase Storage)."
                  : "Running on the local development JSON store (.data/db.json). Configure Supabase environment variables for production."}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

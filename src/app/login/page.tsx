import {
  ArrowRight,
  KeyRound,
  LogIn,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/app/action-form";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form";
import { Tabs } from "@/components/ui/tabs";
import {
  emailLoginAction,
  passwordLoginAction,
  quickLoginAction,
  resetPasswordRequestAction,
  signupAction,
} from "@/lib/actions/auth";
import { APP_NAME, ROLE_LABELS, ROLE_TONES } from "@/lib/constants";
import { getSessionUser } from "@/lib/session";
import { getDb } from "@/lib/store";
import { isMockMode, isSupabaseConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in" };

const ERROR_MESSAGES: Record<string, string> = {
  invalid: "Invalid email or password.",
  credentials: "Enter both your email and password.",
  inactive: "Your account is inactive or not assigned to a workspace.",
  auth_callback: "Your sign-in or reset link has expired. Request a new one.",
  unconfigured: "Authentication backend is not configured yet.",
  unknown: "No active member matches that email.",
  email: "Enter the email address you were onboarded with.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");

  const params = await searchParams;
  const error = typeof params.error === "string" ? params.error : undefined;
  const next = typeof params.next === "string" ? params.next : "/dashboard";
  const defaultTab = params.tab === "signup" ? "signup" : "signin";
  const supabaseReady = isSupabaseConfigured();
  const mockMode = isMockMode();

  const errorMessage = error
    ? (ERROR_MESSAGES[error] ?? "Please sign in to continue.")
    : null;

  const db = mockMode ? getDb() : null;
  const org = db?.organizations[0];
  const members = db
    ? db.memberships
        .filter((m) => m.organization_id === org?.id)
        .map((m) => ({
          role: m.role,
          profile: db.profiles.find((p) => p.id === m.user_id),
        }))
        .filter((m) => m.profile && m.profile.is_active)
        .sort((a, b) => {
          const order = { admin: 0, coordinator: 1, volunteer: 2 };
          return order[a.role] - order[b.role];
        })
    : [];

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#17150e] p-10 text-white lg:flex">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              "radial-gradient(circle at 20% 20%, #6d4aff 0%, transparent 45%), radial-gradient(circle at 80% 70%, #ffc53d 0%, transparent 40%)",
          }}
        />
        <div className="relative flex items-center gap-2 text-sm font-semibold">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10">
            <Sparkles className="h-4 w-4" />
          </span>
          {APP_NAME}
        </div>
        <div className="relative space-y-4">
          <h1 className="max-w-sm text-4xl font-extrabold leading-[1.1] tracking-tight">
            Plan, produce and track every post your team publishes.
          </h1>
          <p className="max-w-sm text-sm text-white/70">
            One workspace for content planning, task ownership, production
            tracking and per-platform publishing status. This is an internal
            coordination tool — publishing happens on the platforms themselves.
          </p>
          <ul className="space-y-2 pt-2 text-sm text-white/80">
            <li className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-accent" />
              Role-based access for admins, coordinators and volunteers
            </li>
            <li className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-accent" />
              Every post is tracked from production to published
            </li>
          </ul>
        </div>
        <p className="relative text-xs text-white/50">
          Asia/Kolkata · Internal tool
        </p>
      </aside>

      {/* Sign-in / Join panel */}
      <main className="flex items-center justify-center bg-background px-5 py-12">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-1 lg:hidden">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Sparkles className="h-4 w-4 text-primary" />
              {APP_NAME}
            </div>
          </div>

          <div className="space-y-1">
            <h2 className="text-2xl font-extrabold tracking-tight">
              Welcome to {APP_NAME}
            </h2>
            <p className="text-sm text-muted-foreground">
              {supabaseReady
                ? "Sign in with your account or create a new one to join the workspace."
                : mockMode
                  ? `${org?.name ?? "Workspace"} · local dev mode.`
                  : "Deployment setup required."}
            </p>
          </div>

          {errorMessage ? (
            <p className="rounded-xl border border-[#f6d7d3] bg-[#fcebea] px-3 py-2 text-sm text-[#a93226]">
              {errorMessage}
            </p>
          ) : null}

          {supabaseReady ? (
            <Tabs
              defaultTab={defaultTab}
              tabs={[
                {
                  key: "signin",
                  label: "Sign in",
                  icon: <LogIn className="h-4 w-4" />,
                  content: (
                    <div className="space-y-5 pt-1">
                      <form action={passwordLoginAction} className="space-y-3">
                        <input type="hidden" name="next" value={next} />
                        <div className="flex flex-col gap-1.5">
                          <Label htmlFor="email">Email</Label>
                          <Input
                            id="email"
                            name="email"
                            type="email"
                            autoComplete="email"
                            placeholder="you@example.com"
                            required
                          />
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <Label htmlFor="password">Password</Label>
                          <Input
                            id="password"
                            name="password"
                            type="password"
                            autoComplete="current-password"
                            required
                          />
                        </div>
                        <Button type="submit" className="w-full" size="lg">
                          Sign in
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </form>

                      <details className="rounded-xl border bg-card p-3.5 text-sm">
                        <summary className="flex cursor-pointer items-center gap-2 text-xs font-medium text-muted-foreground">
                          <KeyRound className="h-3.5 w-3.5" />
                          Forgot password?
                        </summary>
                        <div className="mt-3">
                          <ActionForm
                            action={resetPasswordRequestAction}
                            submitLabel="Send reset link"
                            submitVariant="outline"
                            submitSize="sm"
                            submitRowClassName="mt-0"
                          >
                            <div className="flex flex-col gap-1.5">
                              <Label htmlFor="reset-email">Email</Label>
                              <Input
                                id="reset-email"
                                name="email"
                                type="email"
                                placeholder="you@example.com"
                                required
                              />
                            </div>
                          </ActionForm>
                        </div>
                      </details>
                    </div>
                  ),
                },
                {
                  key: "signup",
                  label: "Create account",
                  icon: <UserPlus className="h-4 w-4" />,
                  content: (
                    <div className="space-y-4 pt-1">
                      <ActionForm
                        action={signupAction}
                        submitLabel="Create account & sign in"
                        submitSize="lg"
                        submitIcon={<UserPlus className="h-4 w-4" />}
                        submitRowClassName="mt-1"
                      >
                        <input type="hidden" name="next" value={next} />
                        <div className="flex flex-col gap-1.5">
                          <Label htmlFor="signup-name">Full name</Label>
                          <Input
                            id="signup-name"
                            name="full_name"
                            type="text"
                            autoComplete="name"
                            placeholder="Your name"
                            minLength={2}
                            required
                          />
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <Label htmlFor="signup-email">Email</Label>
                          <Input
                            id="signup-email"
                            name="email"
                            type="email"
                            autoComplete="email"
                            placeholder="you@example.com"
                            required
                          />
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <Label htmlFor="signup-password">Password</Label>
                          <Input
                            id="signup-password"
                            name="password"
                            type="password"
                            autoComplete="new-password"
                            placeholder="Minimum 8 characters"
                            minLength={8}
                            required
                          />
                        </div>
                      </ActionForm>
                      <p className="text-xs text-muted-foreground">
                        New accounts join the workspace as{" "}
                        <span className="font-medium text-foreground">
                          Volunteers
                        </span>
                        . Workspace admins can update roles anytime under Team.
                      </p>
                    </div>
                  ),
                },
              ]}
            />
          ) : mockMode ? (
            <>
              <form action={emailLoginAction} className="space-y-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="email">Work email</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    required
                  />
                </div>
                <Button type="submit" className="w-full" size="lg">
                  Continue with email
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>

              <div className="flex items-center gap-3 text-xs uppercase tracking-wide text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                or pick a demo account
                <span className="h-px flex-1 bg-border" />
              </div>

              <form action={quickLoginAction} className="space-y-2">
                {members.map(({ profile, role }) => (
                  <button
                    key={profile!.id}
                    name="userId"
                    value={profile!.id}
                    type="submit"
                    className="flex w-full items-center gap-3 rounded-2xl border bg-card px-3 py-2.5 text-left transition-colors hover:border-[var(--color-ring)] hover:bg-muted"
                  >
                    <Avatar name={profile!.full_name} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-sm font-medium">
                        {profile!.full_name}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">
                        {profile!.email}
                      </span>
                    </span>
                    <Badge tone={ROLE_TONES[role]}>{ROLE_LABELS[role]}</Badge>
                  </button>
                ))}
              </form>
            </>
          ) : (
            <div className="rounded-xl border border-[#f5d89a] bg-[#fef7e6] p-4 text-sm text-[#7a5409]">
              <p className="font-semibold">Supabase environment variables missing</p>
              <p className="mt-1 text-xs">
                Set <code>NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
                <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and{" "}
                <code>SUPABASE_SERVICE_ROLE_KEY</code> in your Vercel project
                settings, then redeploy.
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

import { ArrowRight, ShieldCheck, Sparkles } from "lucide-react";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form";
import { emailLoginAction, quickLoginAction } from "@/lib/actions/auth";
import { APP_NAME, ROLE_LABELS, ROLE_TONES } from "@/lib/constants";
import { getDb } from "@/lib/store";
import { getSessionUser } from "@/lib/session";
import { Avatar } from "@/components/ui/avatar";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");

  const params = await searchParams;
  const error = typeof params.error === "string" ? params.error : undefined;

  const db = getDb();
  const org = db.organizations[0];
  const members = db.memberships
    .filter((m) => m.organization_id === org?.id)
    .map((m) => ({
      role: m.role,
      profile: db.profiles.find((p) => p.id === m.user_id),
    }))
    .filter((m) => m.profile && m.profile.is_active)
    .sort((a, b) => {
      const order = { admin: 0, coordinator: 1, volunteer: 2 };
      return order[a.role] - order[b.role];
    });

  const errorMessage =
    error === "unknown"
      ? "No active member matches that email."
      : error === "email"
        ? "Enter the email address you were onboarded with."
        : error
          ? "Please pick a workspace member to continue."
          : null;

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#1c1b31] p-10 text-white lg:flex">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              "radial-gradient(circle at 20% 20%, #4f46e5 0%, transparent 45%), radial-gradient(circle at 80% 70%, #7c3aed 0%, transparent 40%)",
          }}
        />
        <div className="relative flex items-center gap-2 text-sm font-semibold">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10">
            <Sparkles className="h-4 w-4" />
          </span>
          {APP_NAME}
        </div>
        <div className="relative space-y-4">
          <h1 className="max-w-sm text-3xl font-semibold leading-tight">
            Plan, produce and track every post your team publishes.
          </h1>
          <p className="max-w-sm text-sm text-white/70">
            One workspace for content planning, task ownership, production
            tracking and per-platform publishing status. This is an internal
            coordination tool — publishing happens on the platforms themselves.
          </p>
          <ul className="space-y-2 pt-2 text-sm text-white/80">
            <li className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-300" />
              Role-based access for admins, coordinators and volunteers
            </li>
            <li className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-300" />
              Nothing goes out without explicit approval
            </li>
          </ul>
        </div>
        <p className="relative text-xs text-white/50">
          Asia/Kolkata · Internal tool
        </p>
      </aside>

      {/* Sign-in panel */}
      <main className="flex items-center justify-center bg-background px-5 py-12">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-1 lg:hidden">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Sparkles className="h-4 w-4 text-primary" />
              {APP_NAME}
            </div>
          </div>

          <div className="space-y-1">
            <h2 className="text-xl font-semibold tracking-tight">
              Sign in
            </h2>
            <p className="text-sm text-muted-foreground">
              {org?.name ?? "Workspace"} · choose your account to continue.
            </p>
          </div>

          {errorMessage ? (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {errorMessage}
            </p>
          ) : null}

          <form action={emailLoginAction} className="space-y-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">Work email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@acme.dev"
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
                className="flex w-full items-center gap-3 rounded-xl border bg-card px-3 py-2.5 text-left shadow-sm transition-colors hover:border-[var(--color-ring)] hover:bg-muted"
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
        </div>
      </main>
    </div>
  );
}

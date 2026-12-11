"use client";

import { LogOut, Menu, Plus, Sparkles, UserRound, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SidebarNav } from "@/components/app/nav";
import { logoutAction } from "@/lib/actions/auth";
import { APP_NAME, ROLE_LABELS, ROLE_TONES } from "@/lib/constants";
import type { SessionUser } from "@/lib/types";
import { cn } from "@/lib/utils";

function Brand() {
  return (
    <Link href="/dashboard" className="flex items-center gap-2 px-2 py-1">
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Sparkles className="h-4 w-4" />
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-sm font-semibold">{APP_NAME}</span>
        <span className="text-xs text-muted-foreground">Internal workspace</span>
      </span>
    </Link>
  );
}

function SidebarContent({
  user,
  onNavigate,
}: {
  user: SessionUser;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col gap-4 p-3">
      <Brand />
      <div className="px-1">
        <SidebarNav role={user.role} onNavigate={onNavigate} />
      </div>
      <div className="mt-auto rounded-xl border bg-muted/40 p-3">
        <div className="flex items-center gap-2">
          <Avatar name={user.full_name} />
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-medium">
              {user.full_name}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {user.organization_name}
            </span>
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between gap-2">
          <Badge tone={ROLE_TONES[user.role]}>{ROLE_LABELS[user.role]}</Badge>
          <form action={logoutAction}>
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              className="gap-1.5"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

function UserMenu({ user }: { user: SessionUser }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [open]);

  return (
    <div className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-lg border bg-card px-2 py-1.5 text-left shadow-sm transition-colors hover:bg-muted"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Avatar name={user.full_name} size="sm" />
        <span className="hidden text-sm font-medium sm:inline">
          {user.full_name}
        </span>
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-60 rounded-xl border bg-card p-1.5 shadow-lg"
        >
          <div className="flex items-center gap-2 px-2 py-2">
            <Avatar name={user.full_name} />
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-medium">
                {user.full_name}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {user.email}
              </span>
            </div>
          </div>
          <div className="px-2 pb-1">
            <Badge tone={ROLE_TONES[user.role]}>
              {ROLE_LABELS[user.role]}
            </Badge>
          </div>
          <div className="my-1 h-px bg-border" />
          <Link
            href="/settings"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <UserRound className="h-4 w-4" />
            Profile & settings
          </Link>
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

export function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isStaff = user.role === "admin" || user.role === "coordinator";

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r bg-sidebar lg:block">
        <SidebarContent user={user} />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-72 border-r bg-sidebar shadow-xl">
            <div className="flex items-center justify-end p-2">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-2 text-muted-foreground hover:bg-muted"
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <SidebarContent
              user={user}
              onNavigate={() => setMobileOpen(false)}
            />
          </div>
        </div>
      ) : null}

      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/85 px-3 backdrop-blur sm:px-5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-2 text-muted-foreground hover:bg-muted lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2 lg:hidden">
            <Sparkles className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold">{APP_NAME}</span>
          </div>

          <div className="ml-auto flex items-center gap-2">
            {isStaff ? (
              <Link href="/posts/new">
                <Button size="sm" className="gap-1.5">
                  <Plus className="h-4 w-4" />
                  <span className="hidden sm:inline">New post</span>
                  <span className="sm:hidden">New</span>
                </Button>
              </Link>
            ) : null}
            <UserMenu user={user} />
          </div>
        </header>

        <main
          className={cn("flex-1 px-4 py-6 sm:px-6 lg:px-8")}
        >
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

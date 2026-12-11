"use client";

import {
  CalendarDays,
  LayoutDashboard,
  ListChecks,
  Newspaper,
  ScrollText,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Route } from "next";
import { cn } from "@/lib/utils";
import type { Role } from "@/lib/types";

interface NavItem {
  href: Route;
  label: string;
  icon: LucideIcon;
  staffOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/calendar", label: "Content Calendar", icon: CalendarDays },
  { href: "/posts", label: "All Posts", icon: Newspaper },
  { href: "/my-tasks", label: "My Tasks", icon: ListChecks },
  { href: "/team", label: "Team", icon: Users, staffOnly: true },
  { href: "/activity", label: "Activity Log", icon: ScrollText },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function visibleNavItems(role: Role): NavItem[] {
  const isStaff = role === "admin" || role === "coordinator";
  return NAV_ITEMS.filter((item) => !item.staffOnly || isStaff);
}

export function SidebarNav({
  role,
  onNavigate,
}: {
  role: Role;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const items = visibleNavItems(role);

  return (
    <nav className="flex flex-col gap-1">
      {items.map((item) => {
        const active =
          pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
              active
                ? "bg-muted font-semibold text-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon
              className={cn(
                "h-4 w-4 shrink-0",
                active ? "text-grape" : undefined,
              )}
            />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

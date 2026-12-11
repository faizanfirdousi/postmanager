import { ArrowUpRight, CalendarClock, CircleCheck } from "lucide-react";
import Link from "next/link";
import { PostRow } from "@/components/app/post-row";
import { TaskItem } from "@/components/app/task-item";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { getDashboardData } from "@/lib/data/dashboard";
import { listMembers } from "@/lib/data/members";
import { canAssignTasks, canUpdateTask } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { isTaskOverdue } from "@/lib/status";
import { cn, formatDayMonth, formatRelative, todayISO } from "@/lib/utils";

export const metadata = { title: "Dashboard" };

function HeroStat({
  label,
  value,
  className,
}: {
  label: string;
  value: number;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-24 w-24 flex-col justify-between rounded-lg p-3 sm:h-28 sm:w-28",
        className,
      )}
    >
      <span className="text-3xl font-extrabold leading-none">{value}</span>
      <span className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
        {label}
      </span>
    </div>
  );
}

export default async function DashboardPage() {
  const user = await requireUser();
  const today = todayISO();
  const data = await getDashboardData(user, today);
  const members = (await listMembers(user.organization_id)).map((m) => m.profile);
  const canAssign = canAssignTasks(user.role);

  const attention = [
    {
      label: "Overdue tasks",
      value: data.attention.overdueTasks.length,
      href: "/my-tasks",
    },
    {
      label: "Blocked",
      value: data.attention.blockedTasks.length,
      href: "/posts",
    },
    {
      label: "Ready to publish",
      value: data.attention.readyNotPublished.length,
      href: "/posts?status=ready_for_publishing",
    },
    {
      label: "No publisher",
      value: data.attention.noPublisherPosts.length,
      href: "/posts",
    },
  ].filter((item) => item.value > 0);

  const todaysPosts = data.todayQueue;
  const allPosts = [...data.allPosts].sort((a, b) =>
    a.post.scheduled_date.localeCompare(b.post.scheduled_date),
  );
  const inProduction = allPosts.filter(
    (p) => p.status === "not_started" || p.status === "in_production",
  ).length;
  const ready = allPosts.filter(
    (p) => p.status === "ready_for_publishing" || p.status === "partially_published",
  ).length;
  const published = allPosts.filter(
    (p) => p.status === "fully_published",
  ).length;

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-lg bg-hero p-6 text-foreground sm:p-8">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-4">
            <p className="text-sm font-medium text-foreground/60">
              Hi, {user.full_name.split(" ")[0]}! · {formatDayMonth(today)}
            </p>
            <h1 className="max-w-xl text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
              {todaysPosts.length === 0
                ? "Nothing going out today"
                : `${todaysPosts.length} ${
                    todaysPosts.length === 1 ? "post" : "posts"
                  } going out today`}
            </h1>
            <Link href="/calendar">
              <Button variant="accent" size="lg" className="gap-2">
                View calendar
                <ArrowUpRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>

          <div className="grid shrink-0 grid-cols-3 gap-3">
            <HeroStat
              label="In production"
              value={inProduction}
              className="bg-accent text-accent-foreground"
            />
            <HeroStat
              label="Ready"
              value={ready}
              className="bg-grape text-white"
            />
            <HeroStat
              label="Published"
              value={published}
              className="bg-foreground text-background"
            />
          </div>
        </div>
      </section>

      {attention.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {attention.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-semibold transition-colors hover:bg-muted"
            >
              <span className="text-muted-foreground">{item.label}</span>
              <span className="rounded-full bg-muted px-1.5 text-[11px] font-bold">
                {item.value}
              </span>
            </Link>
          ))}
        </div>
      ) : null}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Today&apos;s posts</h2>
          <Link href="/calendar" className="text-xs text-primary hover:underline">
            Calendar
          </Link>
        </div>
        {todaysPosts.length === 0 ? (
          <EmptyState
            icon={<CalendarClock className="h-4 w-4" />}
            title="No posts scheduled today"
            description="Nothing is due to go out today."
          />
        ) : (
          <div className="space-y-2">
            {todaysPosts.map((entry) => (
              <PostRow key={entry.post.id} entry={entry} />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">All posts</h2>
          <Link href="/posts" className="text-xs text-primary hover:underline">
            All posts
          </Link>
        </div>
        {allPosts.length === 0 ? (
          <EmptyState
            icon={<CalendarClock className="h-4 w-4" />}
            title="No posts yet"
            description="Create a post to start planning content."
          />
        ) : (
          <div className="space-y-2">
            {allPosts.map((entry) => (
              <PostRow key={entry.post.id} entry={entry} />
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">My tasks</h2>
            <Link
              href="/my-tasks"
              className="text-xs text-primary hover:underline"
            >
              All my tasks
            </Link>
          </div>
          {data.myTasks.length === 0 ? (
            <EmptyState
              icon={<CircleCheck className="h-4 w-4" />}
              title="No tasks assigned to you"
              description="When you're assigned work it will show up here."
            />
          ) : (
            <div className="space-y-2">
              {data.myTasks.slice(0, 4).map((task) => (
                <TaskItem
                  key={task.id}
                  task={task}
                  post={task.post}
                  assignee={task.assignee}
                  members={members}
                  overdue={isTaskOverdue(task)}
                  canUpdate={canUpdateTask(user, task)}
                  canAssign={canAssign}
                />
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-bold">Recent activity</h2>
          <Card>
            <CardContent className="space-y-3 pt-5">
              {data.recentActivity.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No activity yet.
                </p>
              ) : (
                data.recentActivity.map((entry) => (
                  <div key={entry.id} className="flex items-start gap-2.5">
                    <Avatar name={entry.actor?.full_name ?? "?"} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs">
                        <span className="font-medium">
                          {entry.actor?.full_name ?? "Someone"}
                        </span>{" "}
                        <span className="text-muted-foreground">
                          {entry.action.replace(/[._]/g, " ")}
                        </span>
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {formatRelative(entry.created_at)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  );
}

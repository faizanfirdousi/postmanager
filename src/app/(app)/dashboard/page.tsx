import { CalendarClock, CircleCheck } from "lucide-react";
import Link from "next/link";
import { PostRow } from "@/components/app/post-row";
import { TaskItem } from "@/components/app/task-item";
import { Avatar } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/feedback";
import { getDashboardData } from "@/lib/data/dashboard";
import { listMembers } from "@/lib/data/members";
import { canAssignTasks, canUpdateTask } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { isTaskOverdue } from "@/lib/status";
import { formatDayMonth, formatRelative, todayISO } from "@/lib/utils";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireUser();
  const today = todayISO();
  const data = getDashboardData(user, today);
  const members = listMembers(user.organization_id).map((m) => m.profile);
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
      label: "Awaiting approval",
      value: data.attention.awaitingApproval.length,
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

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Hi, ${user.full_name.split(" ")[0]}`}
        description={`${formatDayMonth(today)} · ${user.organization_name}`}
      />

      {attention.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {attention.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium transition-colors hover:bg-muted"
            >
              <span className="text-muted-foreground">{item.label}</span>
              <span className="rounded-full bg-muted px-1.5 text-[11px] font-semibold">
                {item.value}
              </span>
            </Link>
          ))}
        </div>
      ) : null}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Today&apos;s posts</h2>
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
          <h2 className="text-sm font-semibold">All posts</h2>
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
            <h2 className="text-sm font-semibold">My tasks</h2>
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
          <h2 className="text-sm font-semibold">Recent activity</h2>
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

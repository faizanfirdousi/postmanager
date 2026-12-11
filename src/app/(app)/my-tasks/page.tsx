import { CircleCheck, ListChecks } from "lucide-react";
import { TaskItem } from "@/components/app/task-item";
import { EmptyState, PageHeader } from "@/components/ui/feedback";
import { listMembers } from "@/lib/data/members";
import { compareTasksForWork, listTasksForUser } from "@/lib/data/tasks";
import { canAssignTasks, canUpdateTask } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { isTaskOverdue } from "@/lib/status";
import type { TaskWithContext } from "@/lib/data/tasks";
import { diffDays, todayISO } from "@/lib/utils";

export const metadata = { title: "My Tasks" };

function group(tasks: TaskWithContext[]) {
  const today = todayISO();
  const overdue: TaskWithContext[] = [];
  const dueToday: TaskWithContext[] = [];
  const upcoming: TaskWithContext[] = [];
  const completed: TaskWithContext[] = [];
  for (const task of tasks) {
    if (task.status === "completed") {
      completed.push(task);
      continue;
    }
    const dueDate = task.due_at?.slice(0, 10);
    if (!dueDate) {
      upcoming.push(task);
      continue;
    }
    const delta = diffDays(dueDate, today);
    if (delta < 0) overdue.push(task);
    else if (delta === 0) dueToday.push(task);
    else upcoming.push(task);
  }
  return { overdue, dueToday, upcoming, completed };
}

export default async function MyTasksPage() {
  const user = await requireUser();
  const [memberRecords, rawTasks] = await Promise.all([
    listMembers(user.organization_id),
    listTasksForUser(user.organization_id, user.id),
  ]);
  const members = memberRecords.map((m) => m.profile);
  const canAssign = canAssignTasks(user.role);
  const tasks = rawTasks.sort(compareTasksForWork);
  const { overdue, dueToday, upcoming, completed } = group(tasks);

  const sections: { title: string; items: TaskWithContext[]; tone?: string }[] = [
    { title: "Overdue", items: overdue, tone: "text-[#d94f3d]" },
    { title: "Due today", items: dueToday },
    { title: "Upcoming", items: upcoming },
    { title: "Completed", items: completed },
  ];

  const total = tasks.length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My tasks"
        description={
          total === 0
            ? "No tasks are assigned to you."
            : `${total} ${total === 1 ? "task" : "tasks"} assigned to you`
        }
      />

      {total === 0 ? (
        <EmptyState
          icon={<ListChecks className="h-4 w-4" />}
          title="You're all caught up"
          description="Tasks assigned to you will appear here."
        />
      ) : (
        <div className="space-y-6">
          {sections.map((section) =>
            section.items.length === 0 ? null : (
              <section key={section.title} className="space-y-2">
                <h2
                  className={`text-sm font-semibold ${section.tone ?? ""}`}
                >
                  {section.title} · {section.items.length}
                </h2>
                <div className="space-y-2">
                  {section.items.map((task) => (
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
              </section>
            ),
          )}
        </div>
      )}

      {completed.length === 0 && overdue.length === 0 && total > 0 ? (
        <p className="text-xs text-muted-foreground">
          <CircleCheck className="mr-1 inline h-3.5 w-3.5 text-[#3fa45b]" />
          Nothing overdue.
        </p>
      ) : null}
    </div>
  );
}

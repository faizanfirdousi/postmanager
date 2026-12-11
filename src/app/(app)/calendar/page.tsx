import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarFilters } from "@/components/app/calendar-filters";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/feedback";
import { AGGREGATED_STATUS_LABELS } from "@/lib/constants";
import { postsInRange, type PostWithRelations } from "@/lib/data/posts";
import { requireUser } from "@/lib/session";
import { AGGREGATED_STATUSES, type AggregatedStatus } from "@/lib/types";
import {
  addDays,
  cn,
  formatDate,
  formatDateShort,
  formatTime,
  todayISO,
} from "@/lib/utils";

export const metadata = { title: "Content Calendar" };

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const DOT: Record<AggregatedStatus, string> = {
  not_started: "bg-zinc-400",
  in_production: "bg-indigo-500",
  ready_for_publishing: "bg-blue-500",
  partially_published: "bg-violet-500",
  fully_published: "bg-emerald-500",
};

function weekdayIndex(dateISO: string): number {
  return (new Date(`${dateISO}T00:00:00Z`).getUTCDay() + 6) % 7;
}
function startOfWeekISO(dateISO: string): string {
  return addDays(dateISO, -weekdayIndex(dateISO));
}
function shiftMonth(anchorISO: string, delta: number): string {
  const [y, m] = anchorISO.split("-").map(Number);
  const base = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${base.getUTCFullYear()}-${String(base.getUTCMonth() + 1).padStart(
    2,
    "0",
  )}-01`;
}

export default async function CalendarPage({
  searchParams,
}: PageProps<"/calendar">) {
  const user = await requireUser();
  const params = await searchParams;
  const view =
    params.view === "week" || params.view === "day" ? params.view : "month";
  const anchor =
    typeof params.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : todayISO();
  const platform = typeof params.platform === "string" ? params.platform : "";
  const category = typeof params.category === "string" ? params.category : "";
  const priority = typeof params.priority === "string" ? params.priority : "";

  const base = new URLSearchParams();
  base.set("view", view);
  base.set("date", anchor);
  for (const [key, value] of Object.entries({ platform, category, priority })) {
    if (value) base.set(key, value);
  }
  const linkFor = (patch: Record<string, string | null>) => {
    const sp = new URLSearchParams(base.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    return `/calendar?${sp.toString()}`;
  };

  // Range + navigation
  let from: string;
  let to: string;
  let prevDate: string;
  let nextDate: string;
  let label: string;

  if (view === "day") {
    from = to = anchor;
    prevDate = addDays(anchor, -1);
    nextDate = addDays(anchor, 1);
    label = formatDate(anchor);
  } else if (view === "week") {
    from = startOfWeekISO(anchor);
    to = addDays(from, 6);
    prevDate = addDays(anchor, -7);
    nextDate = addDays(anchor, 7);
    label = `${formatDateShort(from)} – ${formatDateShort(to)}`;
  } else {
    const [y, m] = anchor.split("-").map(Number);
    const first = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-01`;
    from = startOfWeekISO(first);
    to = addDays(from, 41);
    prevDate = shiftMonth(anchor, -1);
    nextDate = shiftMonth(anchor, 1);
    label = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      month: "long",
      year: "numeric",
    }).format(new Date(`${anchor.slice(0, 7)}-01T12:00:00Z`));
  }

  let entries = postsInRange(user.organization_id, from, to);
  if (platform) {
    entries = entries.filter((e) =>
      e.publications.some((p) => p.platform === platform),
    );
  }
  if (category) entries = entries.filter((e) => e.post.category === category);
  if (priority) entries = entries.filter((e) => e.post.priority === priority);

  const byDate = new Map<string, PostWithRelations[]>();
  for (const entry of entries) {
    const key = entry.post.scheduled_date;
    const list = byDate.get(key) ?? [];
    list.push(entry);
    byDate.set(key, list);
  }
  for (const list of byDate.values()) {
    list.sort((a, b) =>
      (a.post.scheduled_time ?? "").localeCompare(b.post.scheduled_time ?? ""),
    );
  }

  const today = todayISO();
  const days =
    view === "day"
      ? [anchor]
      : Array.from(
          { length: view === "week" ? 7 : 42 },
          (_, i) => addDays(from, i),
        );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Content calendar"
        description={`${entries.length} scheduled ${
          entries.length === 1 ? "post" : "posts"
        } in view`}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href={linkFor({ date: prevDate })}>
            <Button variant="outline" size="icon" aria-label="Previous">
              <ChevronLeft className="h-4 w-4" />
            </Button>
          </Link>
          <Link href={linkFor({ date: today })}>
            <Button variant="outline" size="sm">
              Today
            </Button>
          </Link>
          <Link href={linkFor({ date: nextDate })}>
            <Button variant="outline" size="icon" aria-label="Next">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </Link>
          <span className="ml-1 text-sm font-semibold">{label}</span>
        </div>

        <div className="flex items-center gap-1 rounded-lg border bg-card p-0.5">
          {(["month", "week", "day"] as const).map((v) => (
            <Link
              key={v}
              href={linkFor({ view: v })}
              className={cn(
                "rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors",
                view === v
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted",
              )}
            >
              {v}
            </Link>
          ))}
        </div>
      </div>

      <Suspense>
        <CalendarFilters />
      </Suspense>

      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        {AGGREGATED_STATUSES.map((status) => (
          <span key={status} className="inline-flex items-center gap-1.5">
            <span className={cn("h-2.5 w-2.5 rounded-full", DOT[status])} />
            {AGGREGATED_STATUS_LABELS[status]}
          </span>
        ))}
      </div>

      {view === "day" ? (
        <div className="space-y-2">
          {(byDate.get(anchor) ?? []).length === 0 ? (
            <p className="rounded-xl border border-dashed bg-card/50 px-4 py-8 text-center text-sm text-muted-foreground">
              Nothing scheduled on {formatDate(anchor)}.
            </p>
          ) : (
            (byDate.get(anchor) ?? []).map((entry) => (
              <Link
                key={entry.post.id}
                href={`/posts/${entry.post.id}`}
                className="flex items-center justify-between gap-3 rounded-xl border bg-card p-4 shadow-sm hover:bg-muted/40"
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className={cn("h-2.5 w-2.5 rounded-full", DOT[entry.status])}
                  />
                  <span className="text-sm font-medium">{entry.post.title}</span>
                </span>
                <span className="text-xs text-muted-foreground">
                  {formatTime(entry.post.scheduled_time)}
                </span>
              </Link>
            ))
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <div className="grid grid-cols-7 border-b bg-muted/40 text-center text-xs font-medium text-muted-foreground">
            {WEEKDAYS.map((d) => (
              <div key={d} className="px-2 py-2">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {days.map((day) => {
              const items = byDate.get(day) ?? [];
              const inMonth =
                view === "week" || day.slice(0, 7) === anchor.slice(0, 7);
              return (
                <div
                  key={day}
                  className={cn(
                    "min-h-[104px] border-b border-r p-1.5 last:border-r-0",
                    !inMonth && "bg-muted/20",
                  )}
                >
                  <div className="mb-1 flex items-center justify-between px-0.5">
                    <span
                      className={cn(
                        "text-[11px]",
                        day === today
                          ? "inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground"
                          : inMonth
                            ? "text-muted-foreground"
                            : "text-muted-foreground/50",
                      )}
                    >
                      {Number(day.slice(8, 10))}
                    </span>
                    {items.length > 3 ? (
                      <Link
                        href={linkFor({ view: "day", date: day })}
                        className="text-[10px] text-primary hover:underline"
                      >
                        +{items.length - 3}
                      </Link>
                    ) : null}
                  </div>
                  <div className="space-y-1">
                    {items.slice(0, 3).map((entry) => (
                      <Link
                        key={entry.post.id}
                        href={`/posts/${entry.post.id}`}
                        className="flex items-start gap-1.5 rounded-md px-1 py-0.5 text-[11px] leading-tight hover:bg-muted"
                      >
                        <span
                          className={cn(
                            "mt-1 h-2 w-2 shrink-0 rounded-full",
                            DOT[entry.status],
                          )}
                        />
                        <span className="line-clamp-2">{entry.post.title}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

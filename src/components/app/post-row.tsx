import { CalendarClock } from "lucide-react";
import Link from "next/link";
import {
  PlatformProgress,
  PostStatusBadge,
  PriorityBadge,
} from "@/components/app/badges";
import type { PostWithRelations } from "@/lib/data/posts";
import { formatDate, formatTime, todayISO } from "@/lib/utils";

export function PostRow({ entry }: { entry: PostWithRelations }) {
  const { post, publications, status } = entry;
  const isToday = post.scheduled_date === todayISO();
  const highlighted = post.priority === "urgent" || post.priority === "high";

  return (
    <Link
      href={`/posts/${post.id}`}
      className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm transition-colors hover:border-[var(--color-ring)] hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate text-sm font-semibold">{post.title}</span>
          {highlighted ? <PriorityBadge priority={post.priority} /> : null}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <CalendarClock className="h-3.5 w-3.5" />
            {isToday ? "Today" : formatDate(post.scheduled_date)}
            {post.scheduled_time ? ` · ${formatTime(post.scheduled_time)}` : ""}
          </span>
          <PlatformProgress publications={publications} />
        </div>
      </div>
      <div className="shrink-0">
        <PostStatusBadge status={status} />
      </div>
    </Link>
  );
}

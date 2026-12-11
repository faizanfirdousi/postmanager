import { ScrollText } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/feedback";
import { listActivity } from "@/lib/data/activity";
import { listPosts } from "@/lib/data/posts";
import { requireUser } from "@/lib/session";
import { formatDateTime, formatRelative } from "@/lib/utils";

export const metadata = { title: "Activity Log" };

export default async function ActivityPage() {
  const user = await requireUser();
  const [entries, posts] = await Promise.all([
    listActivity(user.organization_id, { limit: 150 }),
    listPosts(user.organization_id, { includeArchived: true }),
  ]);
  const titleById = new Map(posts.map((p) => [p.post.id, p.post.title]));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity log"
        description="Every change across the workspace, newest first."
      />

      {entries.length === 0 ? (
        <EmptyState
          icon={<ScrollText className="h-4 w-4" />}
          title="No activity yet"
          description="Actions taken in the workspace will appear here."
        />
      ) : (
        <Card>
          <CardContent className="divide-y p-0">
            {entries.map((entry) => (
              <div key={entry.id} className="flex items-start gap-3 px-5 py-3">
                <Avatar name={entry.actor?.full_name ?? "?"} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <span className="font-medium">
                      {entry.actor?.full_name ?? "Someone"}
                    </span>{" "}
                    <span className="text-muted-foreground">
                      {entry.action.replace(/[._]/g, " ")}
                    </span>
                    {entry.post_id && titleById.get(entry.post_id) ? (
                      <>
                        {" · "}
                        <Link
                          href={`/posts/${entry.post_id}`}
                          className="text-primary hover:underline"
                        >
                          {titleById.get(entry.post_id)}
                        </Link>
                      </>
                    ) : null}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatRelative(entry.created_at)} ·{" "}
                    {formatDateTime(entry.created_at)}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

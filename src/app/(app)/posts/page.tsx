import { Archive, ArchiveRestore, Newspaper, Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { PostRow } from "@/components/app/post-row";
import { PostsFilters } from "@/components/app/posts-filters";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/feedback";
import { listPosts, type PostWithRelations } from "@/lib/data/posts";
import { canCreatePost } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import type { Priority } from "@/lib/types";

export const metadata = { title: "All Posts" };

const PRIORITY_ORDER: Record<Priority, number> = {
  urgent: 0,
  high: 1,
  normal: 2,
  low: 3,
};

function sortPosts(entries: PostWithRelations[], sort: string) {
  const copy = [...entries];
  if (sort === "date_desc") {
    return copy.sort((a, b) =>
      b.post.scheduled_date.localeCompare(a.post.scheduled_date),
    );
  }
  if (sort === "priority") {
    return copy.sort(
      (a, b) =>
        PRIORITY_ORDER[a.post.priority] - PRIORITY_ORDER[b.post.priority] ||
        a.post.scheduled_date.localeCompare(b.post.scheduled_date),
    );
  }
  if (sort === "status") {
    return copy.sort(
      (a, b) =>
        a.status.localeCompare(b.status) ||
        a.post.scheduled_date.localeCompare(b.post.scheduled_date),
    );
  }
  return copy.sort((a, b) =>
    a.post.scheduled_date.localeCompare(b.post.scheduled_date),
  );
}

export default async function PostsPage({ searchParams }: PageProps<"/posts">) {
  const user = await requireUser();
  const params = await searchParams;
  const archived = params.archived === "1";
  const q = typeof params.q === "string" ? params.q.toLowerCase() : "";
  const status = typeof params.status === "string" ? params.status : "";
  const platform = typeof params.platform === "string" ? params.platform : "";
  const category = typeof params.category === "string" ? params.category : "";
  const priority = typeof params.priority === "string" ? params.priority : "";
  const sort = typeof params.sort === "string" ? params.sort : "date_asc";

  let entries = await listPosts(user.organization_id, { includeArchived: archived });

  if (q) {
    entries = entries.filter((e) => e.post.title.toLowerCase().includes(q));
  }
  if (status) entries = entries.filter((e) => e.status === status);
  if (category) entries = entries.filter((e) => e.post.category === category);
  if (priority) entries = entries.filter((e) => e.post.priority === priority);
  if (platform) {
    entries = entries.filter((e) =>
      e.publications.some((p) => p.platform === platform),
    );
  }
  entries = sortPosts(entries, sort);

  const archivedHref = archived ? "/posts" : "/posts?archived=1";

  return (
    <div className="space-y-6">
      <PageHeader
        title="All posts"
        description={`${entries.length} ${archived ? "archived" : "active"} ${
          entries.length === 1 ? "post" : "posts"
        }`}
        actions={
          <>
            <Link href={archivedHref}>
              <Button variant="outline" size="sm" className="gap-1.5">
                {archived ? (
                  <>
                    <ArchiveRestore className="h-4 w-4" />
                    Show active
                  </>
                ) : (
                  <>
                    <Archive className="h-4 w-4" />
                    Archived
                  </>
                )}
              </Button>
            </Link>
            {canCreatePost(user.role) ? (
              <Link href="/posts/new">
                <Button size="sm" className="gap-1.5">
                  <Plus className="h-4 w-4" />
                  New post
                </Button>
              </Link>
            ) : null}
          </>
        }
      />

      <Suspense>
        <PostsFilters />
      </Suspense>

      {entries.length === 0 ? (
        <EmptyState
          icon={<Newspaper className="h-4 w-4" />}
          title={archived ? "No archived posts" : "No posts match your filters"}
          description={
            archived
              ? "Archived posts will appear here."
              : "Try clearing the filters, or create a new post."
          }
        />
      ) : (
        <div className="space-y-2">
          {entries.map((entry) => (
            <PostRow key={entry.post.id} entry={entry} />
          ))}
        </div>
      )}
    </div>
  );
}

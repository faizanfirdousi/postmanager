import {
  CalendarClock,
  ExternalLink,
  Images,
  Info,
  ListChecks,
  MessageSquareText,
  Pencil,
  ScrollText,
  Share2,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/app/action-form";
import { AssetManager } from "@/components/app/asset-manager";
import { PostStatusBadge, PriorityBadge } from "@/components/app/badges";
import { CaptionEditor } from "@/components/app/caption-editor";
import { PublicationItem } from "@/components/app/publication-item";
import { TaskItem } from "@/components/app/task-item";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/feedback";
import { Tabs } from "@/components/ui/tabs";
import { archivePostAction } from "@/lib/actions/posts";
import { CATEGORY_LABELS } from "@/lib/constants";
import { listActivity } from "@/lib/data/activity";
import { listAssetsForPost } from "@/lib/data/assets";
import { listMembers } from "@/lib/data/members";
import { getPost } from "@/lib/data/posts";
import {
  canArchivePost,
  canAssignTasks,
  canEditPost,
  canUpdatePublication,
  canUpdateTask,
} from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { isTaskOverdue } from "@/lib/status";
import { TASK_TYPES } from "@/lib/types";
import { formatDate, formatRelative, formatTime } from "@/lib/utils";

export const metadata = { title: "Post" };

export default async function PostDetailPage({
  params,
}: PageProps<"/posts/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const entry = await getPost(id);
  if (!entry) notFound();
  const { post, tasks, captions, publications, status } = entry;

  const [memberRecords, assets, activity] = await Promise.all([
    listMembers(user.organization_id),
    listAssetsForPost(post.id),
    listActivity(user.organization_id, {
      postId: post.id,
      limit: 30,
    }),
  ]);
  const members = memberRecords.map((m) => m.profile);
  const profileById = new Map(members.map((m) => [m.id, m]));

  const orderedTasks = [...tasks].sort(
    (a, b) => TASK_TYPES.indexOf(a.task_type) - TASK_TYPES.indexOf(b.task_type),
  );
  const tasksDone = orderedTasks.filter((t) => t.status === "completed").length;
  const publishedCount = publications.filter(
    (p) => p.status === "published",
  ).length;
  const platforms = publications.map((p) => p.platform);
  const canAssign = canAssignTasks(user.role);
  const canEditAssets =
    canEditPost(user.role) ||
    tasks.some(
      (t) =>
        t.assigned_to === user.id &&
        (t.task_type === "design" || t.task_type === "caption"),
    );

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <PageHeader
          title={post.title}
          description={`${CATEGORY_LABELS[post.category]} · ${formatDate(
            post.scheduled_date,
          )}${post.scheduled_time ? ` · ${formatTime(post.scheduled_time)}` : ""} · Asia/Kolkata`}
          actions={
            <>
              {canEditPost(user.role) ? (
                <Link href={`/posts/${post.id}/edit`}>
                  <Button variant="outline" size="sm" className="gap-1.5">
                    <Pencil className="h-4 w-4" />
                    Edit
                  </Button>
                </Link>
              ) : null}
              {canArchivePost(user.role) ? (
                <ActionForm
                  action={archivePostAction}
                  submitLabel={post.archived_at ? "Restore" : "Archive"}
                  submitVariant="ghost"
                  submitSize="sm"
                  layout="row"
                  submitRowClassName="mt-0"
                >
                  <input type="hidden" name="postId" value={post.id} />
                  <input
                    type="hidden"
                    name="archived"
                    value={post.archived_at ? "false" : "true"}
                  />
                </ActionForm>
              ) : null}
            </>
          }
        />

        <div className="flex flex-wrap items-center gap-2">
          <PostStatusBadge status={status} />
          <PriorityBadge priority={post.priority} />
          {post.archived_at ? (
            <span className="text-xs text-muted-foreground">Archived</span>
          ) : null}
        </div>
      </div>

      <Tabs
        tabs={[
          {
            key: "publishing",
            label: "Publishing",
            icon: <Share2 className="h-4 w-4" />,
            badge: `${publishedCount}/${publications.length}`,
            content:
              publications.length === 0 ? (
                <p className="rounded-lg border border-dashed bg-card/50 px-4 py-6 text-center text-sm text-muted-foreground">
                  No platforms selected for this post.
                </p>
              ) : (
                <div className="space-y-3">
                  {publications.map((pub) => (
                    <PublicationItem
                      key={pub.id}
                      pub={pub}
                      post={post}
                      assignee={
                        pub.assigned_to
                          ? profileById.get(pub.assigned_to)
                          : undefined
                      }
                      members={members}
                      canUpdate={canUpdatePublication(user, pub)}
                      canAssign={canAssign}
                    />
                  ))}
                </div>
              ),
          },
          {
            key: "tasks",
            label: "Production tasks",
            icon: <ListChecks className="h-4 w-4" />,
            badge: `${tasksDone}/${orderedTasks.length}`,
            content: (
              <div className="space-y-3">
                {orderedTasks.map((task) => (
                  <TaskItem
                    key={task.id}
                    task={task}
                    post={post}
                    assignee={
                      task.assigned_to
                        ? profileById.get(task.assigned_to)
                        : undefined
                    }
                    members={members}
                    overdue={isTaskOverdue(task)}
                    canUpdate={canUpdateTask(user, task)}
                    canAssign={canAssign}
                    showPost={false}
                  />
                ))}
              </div>
            ),
          },
          {
            key: "captions",
            label: "Captions",
            icon: <MessageSquareText className="h-4 w-4" />,
            badge: captions.length,
            content: (
              <CaptionEditor
                postId={post.id}
                captions={captions}
                platforms={platforms}
                canEdit={canEditAssets}
              />
            ),
          },
          {
            key: "assets",
            label: "Assets",
            icon: <Images className="h-4 w-4" />,
            badge: assets.length,
            content: (
              <AssetManager
                postId={post.id}
                assets={assets}
                canEdit={canEditAssets}
              />
            ),
          },
          {
            key: "details",
            label: "Details",
            icon: <Info className="h-4 w-4" />,
            content: (
              <div className="space-y-3 text-sm">
                {post.description ? (
                  <p className="whitespace-pre-wrap text-foreground">
                    {post.description}
                  </p>
                ) : (
                  <p className="text-muted-foreground">No description.</p>
                )}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <CalendarClock className="h-3.5 w-3.5" />
                    {formatDate(post.scheduled_date)}
                    {post.scheduled_time
                      ? ` · ${formatTime(post.scheduled_time)}`
                      : ""}
                  </span>
                  <span>
                    Created by {profileById.get(post.created_by)?.full_name ?? "—"}
                  </span>
                </div>
                {post.reference_url ? (
                  <a
                    href={post.reference_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Reference brief
                  </a>
                ) : null}
                {post.internal_notes ? (
                  <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                    Internal: {post.internal_notes}
                  </p>
                ) : null}
              </div>
            ),
          },
          {
            key: "activity",
            label: "Activity",
            icon: <ScrollText className="h-4 w-4" />,
            content: (
              <div className="space-y-3">
                {activity.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No activity yet.
                  </p>
                ) : (
                  activity.map((item) => (
                    <div key={item.id} className="flex items-start gap-2.5">
                      <Avatar name={item.actor?.full_name ?? "?"} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs">
                          <span className="font-medium">
                            {item.actor?.full_name ?? "Someone"}
                          </span>{" "}
                          <span className="text-muted-foreground">
                            {item.action.replace(/[._]/g, " ")}
                          </span>
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {formatRelative(item.created_at)}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}

import { redirect } from "next/navigation";
import { PostForm } from "@/components/app/post-form";
import { PageHeader } from "@/components/ui/feedback";
import { updatePostAction } from "@/lib/actions/posts";
import { listMembers } from "@/lib/data/members";
import { getPost } from "@/lib/data/posts";
import { canEditPost } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import type { PostFormValues } from "@/lib/validation";

export const metadata = { title: "Edit post" };

export default async function EditPostPage({
  params,
}: PageProps<"/posts/[id]/edit">) {
  const user = await requireUser();
  if (!canEditPost(user.role)) redirect("/posts");

  const { id } = await params;
  const entry = await getPost(id);
  if (!entry) redirect("/posts");
  const { post, tasks, publications } = entry;

  const members = (await listMembers(user.organization_id)).map((m) => m.profile);
  const taskOwner = (type: string) =>
    tasks.find((t) => t.task_type === type)?.assigned_to ?? "";
  const publisher = (platform: string) =>
    publications.find((p) => p.platform === platform)?.assigned_to ?? "";

  const defaultValues: Partial<PostFormValues> = {
    title: post.title,
    description: post.description ?? "",
    category: post.category,
    scheduled_date: post.scheduled_date,
    scheduled_time: post.scheduled_time ?? "",
    priority: post.priority,
    platforms: publications.map((p) => p.platform),
    reference_url: post.reference_url ?? "",
    internal_notes: post.internal_notes ?? "",
    design_assignee: taskOwner("design"),
    caption_assignee: taskOwner("caption"),
    review_assignee: taskOwner("review"),
    publisher_linkedin: publisher("linkedin"),
    publisher_x: publisher("x"),
    publisher_instagram: publisher("instagram"),
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit post"
        description={post.title}
      />
      <PostForm
        mode="edit"
        postId={post.id}
        action={updatePostAction}
        members={members}
        defaultValues={defaultValues}
      />
    </div>
  );
}

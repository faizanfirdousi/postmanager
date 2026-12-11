import { redirect } from "next/navigation";
import { PostForm } from "@/components/app/post-form";
import { PageHeader } from "@/components/ui/feedback";
import { createPostAction } from "@/lib/actions/posts";
import { listMembers } from "@/lib/data/members";
import { canCreatePost } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { todayISO } from "@/lib/utils";

export const metadata = { title: "New post" };

export default async function NewPostPage() {
  const user = await requireUser();
  if (!canCreatePost(user.role)) redirect("/posts");

  const members = (await listMembers(user.organization_id)).map((m) => m.profile);

  return (
    <div className="space-y-6">
      <PageHeader
        title="New post"
        description="Create a content post, choose its platforms and assign owners."
      />
      <PostForm
        mode="create"
        action={createPostAction}
        members={members}
        defaultValues={{ scheduled_date: todayISO() }}
      />
    </div>
  );
}

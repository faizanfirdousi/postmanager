import { NextResponse } from "next/server";
import { getAsset } from "@/lib/data/assets";
import { getPost } from "@/lib/data/posts";
import { readUpload } from "@/lib/data/storage";
import { getSessionUser } from "@/lib/session";

// Authenticated asset access. Mirrors a Supabase signed URL: the file is never
// publicly served, and every request is checked against the session and the
// workspace that owns the post.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const { id } = await params;
  const asset = getAsset(id);
  if (!asset) {
    return new NextResponse("Not found", { status: 404 });
  }

  const post = getPost(asset.post_id);
  if (!post || post.post.organization_id !== user.organization_id) {
    return new NextResponse("Not found", { status: 404 });
  }

  const buffer = await readUpload(asset.storage_path);
  if (!buffer) {
    return new NextResponse("File missing", { status: 404 });
  }

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": asset.mime_type,
      "Content-Length": String(buffer.byteLength),
      "Content-Disposition": `attachment; filename="${encodeURIComponent(
        asset.file_name,
      )}"`,
    },
  });
}

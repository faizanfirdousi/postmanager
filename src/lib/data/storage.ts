import fs from "node:fs/promises";
import path from "node:path";

// Local stand-in for Supabase Storage. Binaries are written under .data/uploads
// and are never stored inside the database, matching the PRD's storage model.
// Access is mediated by an authenticated route handler (the signed-URL
// equivalent) rather than direct public file serving.

export const UPLOAD_DIR = path.join(process.cwd(), ".data", "uploads");

export function resolveStoragePath(storagePath: string): string {
  // Guard against path traversal.
  const safe = path.basename(storagePath);
  return path.join(UPLOAD_DIR, safe);
}

export async function writeUpload(
  storagePath: string,
  data: Buffer,
): Promise<void> {
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.writeFile(resolveStoragePath(storagePath), data);
}

export async function readUpload(storagePath: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(resolveStoragePath(storagePath));
  } catch {
    return null;
  }
}

export async function deleteUpload(storagePath: string): Promise<void> {
  try {
    await fs.unlink(resolveStoragePath(storagePath));
  } catch {
    // ignore missing files
  }
}

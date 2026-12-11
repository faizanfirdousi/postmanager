import fs from "node:fs";
import path from "node:path";
import type { Database } from "./types";
import { buildSeed } from "./seed";

// Local, file-backed persistence used while Supabase is not yet wired up.
// The shape is identical to the target Postgres schema, so swapping the
// data-access layer (src/lib/data/*) to Supabase later requires no changes
// to routes, components, or this file's callers.
//
// A single Node process hosts both the RSC renderer and Server Actions, so a
// module-level singleton is sufficient and safe for a 5-10 person team.

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_PATH = path.join(DATA_DIR, "db.json");

let cache: Database | null = null;

function readFromDisk(): Database | null {
  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, "utf8");
      return JSON.parse(raw) as Database;
    }
  } catch (err) {
    console.error("[store] Failed to read db.json, reseeding.", err);
  }
  return null;
}

function writeToDisk(db: Database): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), "utf8");
  } catch (err) {
    console.error("[store] Failed to persist db.json.", err);
  }
}

export function getDb(): Database {
  if (cache) return cache;
  const db = readFromDisk() ?? buildSeed();
  cache = db;
  writeToDisk(db);
  return db;
}

/** Run a mutation against the store and persist the result. */
export function mutate<T>(fn: (db: Database) => T): T {
  const db = getDb();
  const result = fn(db);
  writeToDisk(db);
  return result;
}

/** Rebuild the store from a fresh seed (used by the Settings demo reset). */
export function resetDb(): void {
  cache = buildSeed();
  writeToDisk(cache);
}

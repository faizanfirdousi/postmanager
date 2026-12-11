import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { APP_TIMEZONE } from "./constants";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Today's date as "YYYY-MM-DD" in the app timezone. */
export function todayISO(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Add days to a "YYYY-MM-DD" string, returning a "YYYY-MM-DD" string. */
export function addDays(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

/** Difference in whole days between two "YYYY-MM-DD" strings (a - b). */
export function diffDays(aISO: string, bISO: string): number {
  const a = Date.parse(aISO + "T00:00:00Z");
  const b = Date.parse(bISO + "T00:00:00Z");
  return Math.round((a - b) / 86_400_000);
}

function parseDateOnly(dateISO: string): Date {
  // Anchor at noon UTC so timezone rendering never shifts the calendar day.
  return new Date(dateISO + "T12:00:00Z");
}

export function formatDate(dateISO: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: APP_TIMEZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(parseDateOnly(dateISO));
}

export function formatDateShort(dateISO: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: APP_TIMEZONE,
    day: "numeric",
    month: "short",
  }).format(parseDateOnly(dateISO));
}

export function formatDayMonth(dateISO: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: APP_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(parseDateOnly(dateISO));
}

export function formatTime(time: string | null): string {
  if (!time) return "—";
  const [h, m] = time.split(":").map(Number);
  const dt = new Date(Date.UTC(2000, 0, 1, h, m));
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(dt);
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: APP_TIMEZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

export function formatRelative(iso: string | null): string {
  if (!iso) return "—";
  const then = new Date(iso).getTime();
  const now = Date.now();
  const diff = now - then;
  const abs = Math.abs(diff);
  const min = 60_000;
  const hour = 3_600_000;
  const day = 86_400_000;
  const fmt = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (abs < min) return "just now";
  if (abs < hour) return fmt.format(-Math.round(diff / min), "minute");
  if (abs < day) return fmt.format(-Math.round(diff / hour), "hour");
  if (abs < 30 * day) return fmt.format(-Math.round(diff / day), "day");
  return formatDate(iso.slice(0, 10));
}

/** Human-friendly due-date label relative to today in the app timezone. */
export function dueLabel(dateISO: string | null): string {
  if (!dateISO) return "No due date";
  const today = todayISO();
  const d = diffDays(dateISO, today);
  if (d === 0) return "Due today";
  if (d === 1) return "Due tomorrow";
  if (d === -1) return "1 day overdue";
  if (d < 0) return `${Math.abs(d)} days overdue`;
  return `Due ${formatDateShort(dateISO)}`;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("");
}

/** Anonymous id generator. */
export function newId(): string {
  return crypto.randomUUID();
}

export function isValidUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

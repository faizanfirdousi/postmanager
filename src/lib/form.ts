// Shared shape for Server Action results consumed by `useActionState` forms.
// Kept in a plain module (no "use server") so both server actions and client
// components can import the type.

export type ActionResult =
  | { ok: true; message?: string }
  | { ok: false; error: string };

export const actionOk = (message?: string): ActionResult => ({
  ok: true,
  message,
});

export const actionError = (error: string): ActionResult => ({
  ok: false,
  error,
});

/** Read a trimmed string field from FormData, returning null when empty. */
export function field(form: FormData, name: string): string | null {
  const value = form.get(name);
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Read a required trimmed string field, throwing when absent. */
export function requiredField(form: FormData, name: string): string {
  const value = field(form, name);
  if (!value) throw new Error(`${name} is required.`);
  return value;
}

export function boolField(form: FormData, name: string): boolean {
  const value = form.get(name);
  return value === "on" || value === "true" || value === "1";
}

export function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

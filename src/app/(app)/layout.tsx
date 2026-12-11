import type { ReactNode } from "react";
import { AppShell } from "@/components/app/app-shell";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

// Every route inside this group requires an authenticated session. `requireUser`
// redirects to /login when the session is missing or invalid — this is the real
// authorization gate (the proxy only does an optimistic cookie check).
export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  return <AppShell user={user}>{children}</AppShell>;
}

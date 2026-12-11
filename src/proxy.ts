import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/constants";

// Next 16 renamed `middleware` to `proxy`. This performs an optimistic
// "is there a session cookie?" check and redirects accordingly. It is NOT the
// authorization boundary — every protected route independently validates the
// session via `requireUser()` (see src/lib/session.ts), which is where the real
// gate lives.
//
// We deliberately read the cookie only (no data-store access) so the proxy
// stays fast and free of server-only imports.

const PUBLIC_PATHS = new Set(["/login"]);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);

  if (pathname === "/login") {
    if (hasSession) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
    return NextResponse.next();
  }

  if (!hasSession && !PUBLIC_PATHS.has(pathname)) {
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  // Run on every route except Next internals, API handlers (which do their own
  // auth checks) and files with an extension (static assets in /public).
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};

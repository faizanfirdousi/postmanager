import { NextResponse } from "next/server";
import { isMockMode, isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase
        .from("organizations")
        .select("id", { count: "exact", head: true });
      if (error && !error.code) {
        return NextResponse.json(
          { ok: false, backend: "supabase", error: "Unreachable" },
          { status: 503 },
        );
      }
      return NextResponse.json({
        ok: true,
        backend: "supabase",
        timestamp: new Date().toISOString(),
      });
    } catch {
      return NextResponse.json(
        { ok: false, backend: "supabase" },
        { status: 503 },
      );
    }
  }

  if (isMockMode()) {
    return NextResponse.json({
      ok: true,
      backend: "local",
      timestamp: new Date().toISOString(),
    });
  }

  return NextResponse.json(
    { ok: false, backend: "unconfigured" },
    { status: 503 },
  );
}

"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Select } from "@/components/ui/form";
import {
  CATEGORY_LABELS,
  PLATFORM_LABELS,
  PRIORITY_LABELS,
} from "@/lib/constants";
import { PLATFORMS, POST_CATEGORIES, PRIORITIES } from "@/lib/types";

export function CalendarFilters() {
  const router = useRouter();
  const params = useSearchParams();

  function update(patch: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    router.replace(`/calendar?${next.toString()}`);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        aria-label="Platform"
        defaultValue={params.get("platform") ?? ""}
        onChange={(e) => update({ platform: e.target.value || null })}
        className="w-auto min-w-[140px]"
      >
        <option value="">All platforms</option>
        {PLATFORMS.map((p) => (
          <option key={p} value={p}>
            {PLATFORM_LABELS[p]}
          </option>
        ))}
      </Select>
      <Select
        aria-label="Category"
        defaultValue={params.get("category") ?? ""}
        onChange={(e) => update({ category: e.target.value || null })}
        className="w-auto min-w-[160px]"
      >
        <option value="">All categories</option>
        {POST_CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {CATEGORY_LABELS[c]}
          </option>
        ))}
      </Select>
      <Select
        aria-label="Priority"
        defaultValue={params.get("priority") ?? ""}
        onChange={(e) => update({ priority: e.target.value || null })}
        className="w-auto min-w-[130px]"
      >
        <option value="">All priorities</option>
        {PRIORITIES.map((p) => (
          <option key={p} value={p}>
            {PRIORITY_LABELS[p]}
          </option>
        ))}
      </Select>
    </div>
  );
}

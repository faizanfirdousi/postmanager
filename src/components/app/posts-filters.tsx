"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import {
  AGGREGATED_STATUS_LABELS,
  CATEGORY_LABELS,
  PLATFORM_LABELS,
  PRIORITY_LABELS,
} from "@/lib/constants";
import {
  AGGREGATED_STATUSES,
  PLATFORMS,
  POST_CATEGORIES,
  PRIORITIES,
} from "@/lib/types";

const SORTS = [
  { value: "date_asc", label: "Date (soonest)" },
  { value: "date_desc", label: "Date (latest)" },
  { value: "priority", label: "Priority" },
  { value: "status", label: "Status" },
] as const;

export function PostsFilters() {
  const router = useRouter();
  const params = useSearchParams();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [showMore, setShowMore] = useState(false);

  function update(patch: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    router.replace(`/posts?${next.toString()}`);
  }

  const hasFilters =
    params.get("q") ||
    params.get("status") ||
    params.get("platform") ||
    params.get("category") ||
    params.get("priority") ||
    params.get("archived");

  return (
    <div className="space-y-2 rounded-xl border bg-card p-3 shadow-sm">
      <div className="flex flex-wrap items-end gap-2">
        <form
          className="flex min-w-[200px] flex-1 items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            update({ q: query || null });
          }}
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search posts…"
              className="pl-8"
            />
          </div>
          <Button type="submit" variant="outline" size="sm">
            Search
          </Button>
        </form>

        <Select
          aria-label="Status"
          defaultValue={params.get("status") ?? ""}
          onChange={(e) => update({ status: e.target.value || null })}
          className="w-auto min-w-[150px]"
        >
          <option value="">All statuses</option>
          {AGGREGATED_STATUSES.map((s) => (
            <option key={s} value={s}>
              {AGGREGATED_STATUS_LABELS[s]}
            </option>
          ))}
        </Select>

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

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={() => setShowMore((v) => !v)}
          aria-expanded={showMore}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          More
        </Button>

        {hasFilters ? (
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5"
            onClick={() => router.replace("/posts")}
          >
            <X className="h-3.5 w-3.5" />
            Clear
          </Button>
        ) : null}
      </div>

      {showMore ? (
        <div className="flex flex-wrap items-end gap-2 border-t pt-2">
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

          <Select
            aria-label="Sort"
            defaultValue={params.get("sort") ?? "date_asc"}
            onChange={(e) => update({ sort: e.target.value })}
            className="w-auto min-w-[150px]"
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </div>
      ) : null}
    </div>
  );
}

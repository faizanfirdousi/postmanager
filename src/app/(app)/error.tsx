"use client";

import { CircleExclamationPoint } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#fcebea] text-[#d94f3d]">
        <CircleExclamationPoint className="h-5 w-5" />
      </span>
      <h1 className="text-lg font-bold">Something went wrong</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        {error.message || "An unexpected error occurred while loading this page."}
      </p>
      <Button onClick={reset} variant="outline" size="sm">
        Try again
      </Button>
    </div>
  );
}

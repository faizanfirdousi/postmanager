"use client";

import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resetDemoDataAction } from "@/lib/actions/settings";

export function ResetDemo() {
  return (
    <form
      action={resetDemoDataAction}
      onSubmit={(e) => {
        if (
          !window.confirm(
            "Reset all demo data? This discards every change and signs you out.",
          )
        ) {
          e.preventDefault();
        }
      }}
    >
      <Button type="submit" variant="danger" className="gap-1.5">
        <RotateCcw className="h-4 w-4" />
        Reset demo data
      </Button>
    </form>
  );
}

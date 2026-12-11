import type { ReactNode } from "react";
import type { Tone } from "@/lib/constants";
import { cn } from "@/lib/utils";

/* Tags stay neutral (cream + hairline border); the tone lives in the small
   coloured dot — the same treatment the reference UI uses for its chips. */

const dotClasses: Record<Tone, string> = {
  neutral: "bg-[#a9a08c]",
  info: "bg-[#4e7fd6]",
  progress: "bg-grape",
  success: "bg-[#4f9d63]",
  warning: "bg-[#e0a32e]",
  danger: "bg-[#d94f3d]",
  purple: "bg-grape",
};

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border bg-card px-2 py-0.5 text-xs font-semibold text-foreground",
        className,
      )}
    >
      <span
        className={cn("h-1.5 w-1.5 shrink-0 rounded-full", dotClasses[tone])}
      />
      {children}
    </span>
  );
}

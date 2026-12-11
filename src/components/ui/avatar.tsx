import type { HTMLAttributes } from "react";
import { cn, initials } from "@/lib/utils";

const sizeClasses = {
  sm: "h-6 w-6 text-[10px]",
  md: "h-8 w-8 text-xs",
  lg: "h-10 w-10 text-sm",
};

export function Avatar({
  name,
  size = "md",
  className,
  ...props
}: { name: string; size?: keyof typeof sizeClasses } & HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 font-semibold text-white",
        sizeClasses[size],
        className,
      )}
      title={name}
      {...props}
    >
      {initials(name)}
    </div>
  );
}

export function AvatarWithName({
  name,
  sub,
  size = "md",
}: {
  name?: string | null;
  sub?: string | null;
  size?: keyof typeof sizeClasses;
}) {
  if (!name) {
    return (
      <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
        <span
          className={cn(
            "inline-flex items-center justify-center rounded-full border border-dashed text-muted-foreground",
            sizeClasses[size],
          )}
        >
          ?
        </span>
        Unassigned
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2">
      <Avatar name={name} size={size} />
      <span className="flex flex-col leading-tight">
        <span className="text-sm font-medium">{name}</span>
        {sub ? (
          <span className="text-xs text-muted-foreground">{sub}</span>
        ) : null}
      </span>
    </span>
  );
}

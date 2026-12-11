import { Spinner } from "@/components/ui/feedback";

export default function Loading() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24 text-muted-foreground">
      <Spinner className="h-6 w-6" />
      <p className="text-sm">Loading…</p>
    </div>
  );
}

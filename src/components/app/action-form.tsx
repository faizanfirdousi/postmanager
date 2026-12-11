"use client";

import { useActionState, type ReactNode } from "react";
import {
  Button,
  type ButtonSize,
  type ButtonVariant,
} from "@/components/ui/button";
import { Spinner } from "@/components/ui/feedback";
import type { ActionResult } from "@/lib/form";
import { cn } from "@/lib/utils";

export type FormAction = (
  state: ActionResult | null,
  formData: FormData,
) => Promise<ActionResult>;

/**
 * Thin wrapper over `useActionState` for server-action-driven forms. Renders the
 * action's error / success message inline so forms never fail silently.
 */
export function ActionForm({
  action,
  children,
  submitLabel,
  submitVariant = "primary",
  submitSize = "md",
  submitIcon,
  submitDisabled = false,
  className,
  submitRowClassName,
  layout = "column",
  successMessage,
}: {
  action: FormAction;
  children?: ReactNode;
  submitLabel: string;
  submitVariant?: ButtonVariant;
  submitSize?: ButtonSize;
  submitIcon?: ReactNode;
  submitDisabled?: boolean;
  className?: string;
  submitRowClassName?: string;
  layout?: "column" | "row";
  successMessage?: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);

  return (
    <form
      action={formAction}
      className={cn(
        layout === "row" ? "flex items-end gap-2" : "space-y-3",
        className,
      )}
    >
      {children}
      <div
        className={cn(
          "flex flex-wrap items-center gap-3",
          layout === "column" && "pt-0.5",
          submitRowClassName,
        )}
      >
        <Button
          type="submit"
          variant={submitVariant}
          size={submitSize}
          disabled={pending || submitDisabled}
          className="gap-1.5"
        >
          {pending ? <Spinner /> : submitIcon}
          {submitLabel}
        </Button>
        {state && !state.ok ? (
          <span className="text-xs text-[#d94f3d]">{state.error}</span>
        ) : null}
        {state?.ok ? (
          <span className="text-xs text-[#3fa45b]">
            {state.message ?? successMessage ?? "Saved."}
          </span>
        ) : null}
      </div>
    </form>
  );
}

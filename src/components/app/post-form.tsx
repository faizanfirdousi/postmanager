"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Save } from "lucide-react";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import {
  CATEGORY_LABELS,
  PLATFORM_LABELS,
  PRIORITY_LABELS,
} from "@/lib/constants";
import type { ActionResult } from "@/lib/form";
import {
  PLATFORMS,
  POST_CATEGORIES,
  PRIORITIES,
  type Platform,
  type Profile,
} from "@/lib/types";
import { postFormSchema, type PostFormValues } from "@/lib/validation";

type SubmitAction = (
  prev: ActionResult | null,
  formData: FormData,
) => Promise<ActionResult>;

/**
 * Shared create/edit form. Client-side validation mirrors the server action
 * (both use `postFormSchema`); the server remains the authority.
 */
export function PostForm({
  action,
  mode,
  postId,
  members,
  defaultValues,
}: {
  action: SubmitAction;
  mode: "create" | "edit";
  postId?: string;
  members: Profile[];
  defaultValues?: Partial<PostFormValues>;
}) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<PostFormValues>({
    resolver: zodResolver(postFormSchema),
    defaultValues: {
      title: "",
      description: "",
      category: "event_announcement",
      scheduled_date: "",
      scheduled_time: "",
      priority: "normal",
      platforms: [],
      reference_url: "",
      internal_notes: "",
      design_assignee: "",
      caption_assignee: "",
      review_assignee: "",
      publisher_linkedin: "",
      publisher_x: "",
      publisher_instagram: "",
      ...defaultValues,
    },
  });

  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const selectedPlatforms = useWatch({ control, name: "platforms" }) ?? [];

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    const fd = new FormData();
    fd.set("title", values.title);
    fd.set("description", values.description ?? "");
    fd.set("category", values.category);
    fd.set("scheduled_date", values.scheduled_date);
    fd.set("scheduled_time", values.scheduled_time ?? "");
    fd.set("priority", values.priority);
    for (const platform of values.platforms) fd.append("platforms", platform);
    fd.set("reference_url", values.reference_url ?? "");
    fd.set("internal_notes", values.internal_notes ?? "");
    fd.set("design_assignee", values.design_assignee ?? "");
    fd.set("caption_assignee", values.caption_assignee ?? "");
    fd.set("review_assignee", values.review_assignee ?? "");
    for (const platform of PLATFORMS) {
      fd.set(`publisher_${platform}`, values[`publisher_${platform}`] ?? "");
    }
    if (postId) fd.set("postId", postId);

    startTransition(async () => {
      const result = await action(null, fd);
      if (result && !result.ok) setServerError(result.error);
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main details */}
        <div className="space-y-5 lg:col-span-2">
          <Field label="Title" htmlFor="title" error={errors.title?.message}>
            <Input
              id="title"
              placeholder="e.g. Speaker Announcement — Anish Bista"
              {...register("title")}
            />
          </Field>

          <Field
            label="Description"
            htmlFor="description"
            hint="Optional summary of the post"
            error={errors.description?.message}
          >
            <Textarea
              id="description"
              rows={3}
              placeholder="What is this post about?"
              {...register("description")}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" htmlFor="category" error={errors.category?.message}>
              <Select id="category" {...register("category")}>
                {POST_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Priority" htmlFor="priority" error={errors.priority?.message}>
              <Select id="priority" {...register("priority")}>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABELS[p]}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Scheduled date"
              htmlFor="scheduled_date"
              error={errors.scheduled_date?.message}
            >
              <Input
                id="scheduled_date"
                type="date"
                {...register("scheduled_date")}
              />
            </Field>
            <Field
              label="Scheduled time"
              htmlFor="scheduled_time"
              hint="IST"
              error={errors.scheduled_time?.message}
            >
              <Input id="scheduled_time" type="time" {...register("scheduled_time")} />
            </Field>
          </div>

          <Field
            label="Reference URL"
            htmlFor="reference_url"
            hint="Optional brief / source link"
            error={errors.reference_url?.message}
          >
            <Input
              id="reference_url"
              type="url"
              placeholder="https://…"
              {...register("reference_url")}
            />
          </Field>

          <Field
            label="Internal notes"
            htmlFor="internal_notes"
            hint="Only visible to the team"
            error={errors.internal_notes?.message}
          >
            <Textarea
              id="internal_notes"
              rows={3}
              placeholder="Anything the team should know…"
              {...register("internal_notes")}
            />
          </Field>
        </div>

        {/* Platforms + assignments */}
        <div className="space-y-5">
          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <p className="text-sm font-semibold">Platforms</p>
            <p className="mb-3 text-xs text-muted-foreground">
              One publishing record is created per platform.
            </p>
            <div className="space-y-2">
              {PLATFORMS.map((platform) => (
                <label
                  key={platform}
                  className="flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm"
                >
                  <input
                    type="checkbox"
                    value={platform}
                    {...register("platforms")}
                    className="h-4 w-4 rounded border-[var(--color-input)] accent-[var(--color-primary)]"
                  />
                  {PLATFORM_LABELS[platform]}
                </label>
              ))}
            </div>
            {errors.platforms ? (
              <p className="mt-2 text-xs text-red-600">
                {errors.platforms.message}
              </p>
            ) : null}

            {selectedPlatforms.length > 0 ? (
              <div className="mt-4 space-y-3 border-t pt-3">
                <p className="text-xs font-medium text-muted-foreground">
                  Publisher per platform
                </p>
                {selectedPlatforms.map((platform: Platform) => (
                  <Field
                    key={platform}
                    label={PLATFORM_LABELS[platform]}
                    htmlFor={`publisher_${platform}`}
                  >
                    <Select
                      id={`publisher_${platform}`}
                      {...register(`publisher_${platform}`)}
                    >
                      <option value="">Unassigned</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.full_name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                ))}
              </div>
            ) : null}
          </div>

          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <p className="text-sm font-semibold">Task owners</p>
            <p className="mb-3 text-xs text-muted-foreground">
              Design, caption and review tasks are created automatically.
            </p>
            <div className="space-y-3">
              <Field label="Design" htmlFor="design_assignee">
                <Select id="design_assignee" {...register("design_assignee")}>
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Caption" htmlFor="caption_assignee">
                <Select id="caption_assignee" {...register("caption_assignee")}>
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Review" htmlFor="review_assignee">
                <Select id="review_assignee" {...register("review_assignee")}>
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 border-t pt-4">
        <Button type="submit" disabled={pending} className="gap-1.5">
          {pending ? <Spinner /> : <Save className="h-4 w-4" />}
          {mode === "create" ? "Create post" : "Save changes"}
        </Button>
        {serverError ? (
          <span className="text-xs text-red-600">{serverError}</span>
        ) : null}
      </div>
    </form>
  );
}

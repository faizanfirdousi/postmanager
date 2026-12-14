import { z } from "zod";
import { PLATFORMS, POST_CATEGORIES, PRIORITIES, ROLES } from "./types";

// Schemas shared by the client forms (React Hook Form resolver) and the server
// actions (authoritative validation). PRD §8: validate server-side.

export const postFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Use at least 3 characters.")
    .max(160, "Keep the title under 160 characters."),
  description: z.string().trim().max(2000).optional(),
  category: z.enum(POST_CATEGORIES),
  scheduled_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a scheduled date."),
  scheduled_time: z
    .string()
    .optional()
    .refine(
      (v) => !v || /^([01]\d|2[0-3]):[0-5]\d$/.test(v),
      "Use a valid time (HH:mm).",
    ),
  priority: z.enum(PRIORITIES),
  platforms: z.array(z.enum(PLATFORMS)).min(1, "Select at least one platform."),
  reference_url: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || /^https?:\/\/\S+$/.test(v),
      "Enter a valid http(s) URL.",
    ),
  internal_notes: z.string().trim().max(2000).optional(),
  design_assignee: z.string().optional(),
  caption_assignee: z.string().optional(),
  review_assignee: z.string().optional(),
  // One optional publisher per platform (PRD 4.5). Only the selected
  // platforms are submitted by the form; extras are ignored server-side.
  publisher_linkedin: z.string().optional(),
  publisher_x: z.string().optional(),
  publisher_instagram: z.string().optional(),
});

export type PostFormValues = z.infer<typeof postFormSchema>;

export const memberFormSchema = z.object({
  full_name: z.string().trim().min(2, "Enter the member's name.").max(120),
  email: z
    .string()
    .trim()
    .refine(
      (v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v),
      "Enter a valid email address.",
    ),
  role: z.enum(ROLES),
  password: z
    .string()
    .optional()
    .refine(
      (v) => !v || v.length >= 8,
      "Password must be at least 8 characters.",
    ),
});

export type MemberFormValues = z.infer<typeof memberFormSchema>;

export const signupFormSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name.").max(120),
  email: z
    .string()
    .trim()
    .refine(
      (v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v),
      "Enter a valid email address.",
    ),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Keep the password under 128 characters."),
});

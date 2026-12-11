# Post Manager — Implementation Plan

Source of truth: [prd.md](./prd.md) (internal social media operations platform).

## 0. Delivery strategy

The PRD targets Next.js + Supabase. Per the explicit instruction **"worry about Supabase later"**, this
build follows a **mock-first, swappable data layer** strategy:

- The application is fully functional **now** with a local persistence layer (JSON file on disk) whose
  entities mirror the PRD's Supabase schema 1:1.
- All reads/writes go through a single data-access module (`src/lib/data/*`). Swapping to Supabase later
  means reimplementing those functions against `@supabase/supabase-js` with **no UI/route changes**.
- Auth is a cookie-based mock session with the three PRD roles. Swapping to Supabase Auth later touches
  only `src/lib/session.ts` and the login action.
- SQL migrations for the target Supabase schema are authored and kept in `supabase/migrations/` so the
  real backend can be provisioned without redesign.

This keeps the deliverable genuinely working and testable today, while staying faithful to the PRD's
production architecture.

## 1. Tech stack

| Concern | Choice |
|---|---|
| Framework | Next.js 15 (App Router), React 19 |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS v4 |
| Components | Hand-rolled shadcn-style primitives in `src/components/ui` |
| Icons | lucide-react |
| Forms | react-hook-form + zod |
| Dates | date-fns (+ manual Asia/Kolkata handling) |
| Persistence (now) | JSON file store (`.data/db.json`) behind a data-access layer |
| Persistence (later) | Supabase Postgres + RLS + Storage |
| Mutations | Next.js Server Actions |
| Auth (now) | Cookie session, mock users |
| Auth (later) | Supabase Auth (SSR) |

Rationale for hand-rolled primitives over the shadcn CLI: identical conventions/output, no registry
network dependency, and faster to keep consistent. Kept minimal and purposeful per PRD §10.

## 2. Domain model (mirrors PRD §7)

- `organizations`, `profiles`, `memberships`
- `content_posts` (category, priority, scheduled_date/time, timezone, archived_at)
- `post_tasks` (task_type: design|caption|review, status, blocked_reason, completed_at)
- `post_captions` (general + platform-specific variations, hashtags)
- `platform_publications` (one row per post×platform, status, published_url, published_at)
- `post_assets` (metadata only; binaries never in a DB)
- `activity_logs` (append-only)

Enums, statuses, and validation rules follow the PRD exactly.

### Derived logic (PRD §4.5, §9)

- **Aggregated post status**: `not_started | in_production | ready_for_publishing | partially_published | fully_published`
  computed from tasks + platform_publications (never stored as a manual counter).
- **Overdue**: task `due_at < now` (Asia/Kolkata) and not completed; post publishing date in the past
  with non-published platform records.
- **Ready to publish**: design + caption tasks completed AND review approved.
- **Validation**: a platform cannot be `published` without a valid URL + published_at; publishing one
  platform never mutates others.

## 3. Roles & permissions (PRD §3)

- **admin**: full workspace management, member/role management, settings.
- **coordinator**: create/edit posts, assign/reassign tasks, review & approve, all dashboards.
- **volunteer**: view workspace, update **assigned** tasks, add captions/assets, add publishing URLs.

Enforced in **both** the data layer (authorization checks on every mutation) and the UI, so backend
enforcement is the real gate (PRD §8). `src/lib/permissions.ts` is the single authority.

## 4. Routes / pages (PRD §5)

- `/login`
- `/dashboard` — summary cards, today's publishing queue, my tasks, upcoming content, needs attention
- `/posts` — all posts (filter/sort), archive
- `/posts/new` — create post (platforms → creates platform records + default tasks)
- `/posts/[id]` — detail: tasks, captions, assets, per-platform publishing tracker, activity
- `/calendar` — month/week/day views, filters, status indicators
- `/my-tasks` — assigned tasks sorted overdue → today → upcoming
- `/team` — members, roles (admin/coordinator)
- `/activity` — activity log
- `/settings` — profile + workspace settings

All routes except `/login` require auth via `proxy.ts` (Next 16 middleware) + server-side session check (`requireUser()`).

## 5. Build phases

**Phase A — Foundation**
1. Scaffold Next.js (TS, Tailwind). Configure strict TS, path aliases, scripts.
2. `lib/types.ts`, enums, status + permission helpers, utils (`cn`, formatting, TZ).
3. UI primitives: button, card, badge, input, textarea, select, label, dialog, table, tabs,
   avatar, dropdown, toast/sonner-ish, empty/loading/skeleton states.
4. JSON store + seed data (org, 6 users covering all roles, sample posts incl. today/overdue/upcoming).
5. Mock session + login/logout + middleware.

**Phase B — Shell & dashboard**
6. App shell: responsive sidebar + topbar (nav, current user, role badge, logout).
7. Dashboard with all PRD §4.1 sections, DB-derived.

**Phase C — Content management**
8. Create-post form (RHF + zod) → post + platform records + default tasks.
9. Post list with filters.
10. Post detail: task assignment/status updates (blocked reason, completion timestamp), caption editor.
11. Post editing + archive.

**Phase D — Review + publishing**
12. Submit for review; approve / request changes (reopen tasks).
13. Ready-to-publish gating.
14. Per-platform publishing tracker: assign publisher, status transitions, URL-required publish,
    partial/fully published aggregation.

**Phase E — Calendar, team, activity, settings, assets**
15. Calendar (month/week/day) + filters + status indicators.
16. Team page + role management.
17. Activity log + per-post activity.
18. Settings.
19. Asset metadata management (inline/mocked upload; Supabase Storage later).

**Phase F — Hardening & docs**
20. Loading/empty/error states, confirmation dialogs for destructive actions, mobile responsiveness.
21. Supabase SQL migrations (schema + RLS) authored for later.
22. Verify: `tsc --noEmit`, `next lint`, production build, smoke-test every route.
23. Docs: README, ARCHITECTURE, DATABASE, DEPLOYMENT, SOP, `.env.example`.

## 6. Acceptance mapping (PRD §11)

Every checkbox in PRD §11 is tracked as a task above; verification requires the app to build and each
workflow to run end-to-end against real persisted data. Features that depend on Supabase specifically
(RLS enforcement, signed URLs, Supabase Auth) are implemented as the local equivalent now
(authorization checks, protected asset access, cookie auth) with the Supabase migration ready.

## 7. Explicit non-goals (PRD §2)

No auto-publishing, no social OAuth, no analytics, no AI generation, no chat, no payments, no
always-on background services, no paid infra.

## 8. Environment variables

`.env.example` with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY` (server-only). Unused by the mock build; required for the Supabase swap.

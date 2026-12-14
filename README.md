# Shipost

**Shipost** is an internal social media operations platform for teams to plan content, coordinate design and caption handoffs, store creative assets, and track per-platform publishing from draft to live.

Live app: **[https://shipost.vercel.app](https://shipost.vercel.app)**

---

## What it solves

Community, event, and marketing teams often lose track of posts across spreadsheets, chat threads, and shared drives. Shipost gives everyone one structured workspace where:

- Every post has clear owners for **Design**, **Caption writing**, and **Review**.
- **LinkedIn**, **X**, and **Instagram** each have an independent publishing status, assignee, and required published URL.
- Aggregated post status (`not_started` → `in_production` → `ready_for_publishing` → `partially_published` → `fully_published`) is always derived from actual task and platform states.

> Shipost is a planning and coordination control room — actual publishing happens directly on the social platforms, and team members log the live URLs back into Shipost.

---

## Core features

- **Operations Dashboard** — Today's publishing queue, production pipeline counts, attention badges (overdue tasks, blocked work, unassigned publishers, ready-to-publish posts), personal task queue, and recent workspace activity.
- **Content Calendar** — Month, week, and day views with status indicators and filtering by platform, category, and priority (`Asia/Kolkata` timezone).
- **Production Task Tracking** — Dedicated **My Tasks** queue sorted by overdue → due today → upcoming → completed, with inline status updates and required reasons for blocked tasks.
- **Captions & Platform Variations** — General caption + hashtags alongside optional LinkedIn, X, and Instagram variations.
- **Private Asset Storage** — Direct-to-storage signed uploads (up to 10 MB for PNG, JPEG, WebP, GIF, and PDF) stored in a private Supabase Storage bucket and served through an authenticated download endpoint.
- **Per-Platform Publishing Tracker** — Independent assignees and statuses per platform; marking a platform `published` enforces a valid `http(s)` URL and records the publish timestamp.
- **Team & Role-Based Access Control** — Three workspace roles enforced in both server actions and Supabase Row Level Security (RLS):
  - **Admin**: full workspace management, member onboarding (manual password setup or auto-generated temporary password), role changes, and account activation/deactivation.
  - **Coordinator**: create/edit/archive posts, assign tasks and publishers, review and publish.
  - **Volunteer**: update assigned tasks, contribute captions/assets on assigned posts, and log published URLs for assigned platforms.
- **Activity Log** — Append-only workspace and per-post audit trail.

---

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router, Server Actions, Proxy) |
| UI | React 19, TypeScript, Tailwind CSS v4, `lucide-react` |
| Validation | `react-hook-form` + `zod` |
| Database & RLS | Supabase Postgres with Row Level Security |
| Authentication | Supabase Auth (`@supabase/ssr`, self-signup + admin-provisioned accounts) |
| File Storage | Supabase Storage (private `post-assets` bucket) |
| Hosting | Vercel |

---

## Local development

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and fill in your Supabase credentials:

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-or-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-secret-service-role-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

*(In local development without `.env.local`, the app falls back to a local `.data/db.json` store for offline testing. Production builds require Supabase.)*

### 3. Apply Supabase migrations

Run the SQL files in [`supabase/migrations/`](./supabase/migrations/) in order against your Supabase project:

1. `0001_initial_schema.sql` — tables, constraints, indexes, and RLS policies
2. `0002_storage_bucket.sql` — private `post-assets` storage bucket and policies
3. `0003_security_and_rls_hardening.sql` — private-schema RLS helpers and covering indexes

### 4. Start the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for the complete Supabase + Vercel production setup checklist.

### Health check

`GET /api/health` returns `200 OK` with the active backend status (`supabase` or `local`).

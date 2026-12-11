# Production Deployment Guide (Supabase + Vercel)

## 1. Create and initialize the Supabase project

1. Create a new Supabase project (recommended region: **Mumbai `ap-south-1`** to match Vercel `bom1` and team `Asia/Kolkata` timezone).
2. Run the SQL migrations in order via the Supabase **SQL Editor** (or `supabase db push` if using the Supabase CLI):
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_storage_bucket.sql`
   - `supabase/migrations/0003_security_and_rls_hardening.sql`
3. In **Authentication → Providers → Email**:
   - Disable **Allow new users to sign up** (admins onboard members from `/team`).
4. In **Authentication → URL Configuration**:
   - Set **Site URL** to your production URL (e.g. `https://shipost.vercel.app`).
   - Add Redirect URLs:
     - `https://*.vercel.app/auth/callback`
     - `https://shipost.vercel.app/auth/callback`
     - `http://localhost:3000/auth/callback` (for local testing)

## 2. Seed initial organization and users (optional demo data or first admin)

Copy `.env.example` to `.env.local` and fill in your Supabase keys, then run:

```bash
SEED_DEFAULT_PASSWORD='YourStrongPassword!' npm run db:seed
```

This creates the `Acme Events 2027` organization, 6 team accounts, and 8 sample posts idempotently.

## 3. Deploy to Vercel

1. Import the GitHub repository in Vercel and name the project `shipost`.
2. Add these **Environment Variables** in Vercel Project Settings (Production & Preview):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (Server-only; keep secret)
   - `NEXT_PUBLIC_APP_URL` (your production HTTPS URL, e.g. `https://your-app.vercel.app`)
3. Deploy! Vercel will build with `next build` and deploy to `bom1` (Mumbai).

## 4. Post-deploy verification

- `GET /api/health` returns `{"ok":true,"backend":"supabase",...}`.
- Sign in on `/login` with your admin email and password.
- Test creating a post, uploading an image asset (signed direct upload to private `post-assets` bucket), downloading it via `/api/assets/[id]`, and inviting a member on `/team`.


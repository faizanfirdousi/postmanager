/**
 * Idempotent production/staging seed script for Supabase.
 *
 * Usage:
 *   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... SEED_DEFAULT_PASSWORD=... npm run db:seed
 *
 * Automatically reads `.env.local` or `.env` if present.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(process.cwd(), ".env.local"));
loadEnvFile(path.join(process.cwd(), ".env"));

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

if (!supabaseUrl || !serviceKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.",
  );
  process.exit(1);
}

const seedPassword =
  process.env.SEED_DEFAULT_PASSWORD?.trim() ||
  crypto.randomBytes(12).toString("base64url");

const supabase = createClient(supabaseUrl, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function todayISO() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function addDays(dateISO, delta) {
  const [y, m, d] = dateISO.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

function atIST(dateISO, time) {
  return new Date(`${dateISO}T${time}:00+05:30`).toISOString();
}

async function ensureOrg() {
  const slug = "acme-events-2027";
  const { data: existing, error: fetchErr } = await supabase
    .from("organizations")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  if (fetchErr) throw fetchErr;
  if (existing) return existing;

  const { data, error } = await supabase
    .from("organizations")
    .insert({ name: "Acme Events 2027", slug })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

async function ensureUser(orgId, person) {
  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("id")
    .eq("email", person.email)
    .maybeSingle();

  let userId = existingProfile?.id;

  if (!userId) {
    // Check auth users list in case auth user exists without profile
    const { data: listData, error: listErr } =
      await supabase.auth.admin.listUsers({ perPage: 200 });
    if (listErr) throw listErr;
    const foundAuth = listData.users.find(
      (u) => u.email?.toLowerCase() === person.email.toLowerCase(),
    );

    if (foundAuth) {
      userId = foundAuth.id;
    } else {
      const { data: created, error: createErr } =
        await supabase.auth.admin.createUser({
          email: person.email,
          password: seedPassword,
          email_confirm: true,
          user_metadata: { full_name: person.full_name },
        });
      if (createErr) throw createErr;
      userId = created.user.id;
    }
  }

  const { error: profErr } = await supabase.from("profiles").upsert(
    {
      id: userId,
      full_name: person.full_name,
      email: person.email,
      is_active: true,
    },
    { onConflict: "id" },
  );
  if (profErr) throw profErr;

  const { error: memErr } = await supabase.from("memberships").upsert(
    {
      organization_id: orgId,
      user_id: userId,
      role: person.role,
    },
    { onConflict: "organization_id,user_id" },
  );
  if (memErr) throw memErr;

  return { ...person, id: userId };
}

async function main() {
  const org = await ensureOrg();
  const peopleInput = [
    { full_name: "Aarav Sharma", email: "admin@acme.dev", role: "admin" },
    { full_name: "Rahul Verma", email: "rahul@acme.dev", role: "coordinator" },
    { full_name: "Priya Nair", email: "priya@acme.dev", role: "volunteer" },
    { full_name: "Faizan Khan", email: "faizan@acme.dev", role: "volunteer" },
    { full_name: "Anish Bista", email: "anish@acme.dev", role: "volunteer" },
    { full_name: "Sneha Iyer", email: "sneha@acme.dev", role: "volunteer" },
  ];

  const people = [];
  for (const person of peopleInput) {
    people.push(await ensureUser(org.id, person));
  }
  const [, rahul, priya, faizan, anish, sneha] = people;

  const { count, error: countErr } = await supabase
    .from("content_posts")
    .select("*", { count: "exact", head: true })
    .eq("organization_id", org.id);
  if (countErr) throw countErr;

  if ((count ?? 0) > 0) {
    console.log(
      `Organization "${org.name}" already has ${count} posts; skipping sample post seed.`,
    );
    return;
  }

  const today = todayISO();
  const d = (offset) => addDays(today, offset);

  async function addPost(input) {
    const { data, error } = await supabase
      .from("content_posts")
      .insert({
        organization_id: org.id,
        title: input.title,
        description: input.description,
        category: input.category,
        scheduled_date: input.date,
        scheduled_time: input.time,
        timezone: "Asia/Kolkata",
        priority: input.priority,
        reference_url: input.referenceUrl ?? null,
        internal_notes: input.notes ?? null,
        created_by: rahul.id,
      })
      .select("*")
      .single();
    if (error) throw error;
    return data;
  }

  async function addTask(post, taskType, assignedTo, status, opts = {}) {
    const { error } = await supabase.from("post_tasks").insert({
      post_id: post.id,
      task_type: taskType,
      assigned_to: assignedTo,
      status,
      due_at: atIST(opts.dueDate ?? post.scheduled_date, "18:00"),
      blocked_reason: opts.blockedReason ?? null,
      completed_at: opts.completedAt ?? null,
      completed_by: opts.completedBy ?? null,
    });
    if (error) throw error;
  }

  async function addPub(post, platform, assignedTo, status, opts = {}) {
    const { error } = await supabase.from("platform_publications").insert({
      post_id: post.id,
      platform,
      assigned_to: assignedTo,
      status,
      published_url: opts.publishedUrl ?? null,
      scheduled_at: atIST(post.scheduled_date, post.scheduled_time ?? "10:00"),
      published_at: opts.publishedAt ?? null,
      publishing_notes: opts.notes ?? null,
    });
    if (error) throw error;
  }

  async function addCaption(post, platform, text, hashtags, by) {
    const { error } = await supabase.from("post_captions").insert({
      post_id: post.id,
      platform,
      caption_text: text,
      hashtags,
      updated_by: by,
    });
    if (error) throw error;
  }

  async function addActivity(post, actorId, action, entityType, entityId, metadata = {}) {
    const { error } = await supabase.from("activity_logs").insert({
      organization_id: org.id,
      post_id: post?.id ?? null,
      actor_id: actorId,
      action,
      entity_type: entityType,
      entity_id: entityId,
      metadata,
    });
    if (error) throw error;
  }

  // p1
  const p1 = await addPost({
    title: "Speaker Announcement — Anish Bista",
    description:
      "Announcing Anish Bista, Platform Engineer, speaking on scaling Kubernetes.",
    category: "speaker_announcement",
    date: d(0),
    time: "11:00",
    priority: "high",
    referenceUrl: "https://acmeevents.dev/speakers/anish",
    notes: "Use the official headshot from the speaker pack.",
  });
  await addTask(p1, "design", priya.id, "completed", {
    dueDate: d(-2),
    completedBy: priya.id,
    completedAt: atIST(d(-2), "16:20"),
  });
  await addTask(p1, "caption", faizan.id, "completed", {
    dueDate: d(-2),
    completedBy: faizan.id,
    completedAt: atIST(d(-1), "09:40"),
  });
  await addTask(p1, "review", anish.id, "completed", {
    dueDate: d(-1),
    completedBy: anish.id,
    completedAt: atIST(d(-1), "12:10"),
  });
  await addPub(p1, "linkedin", rahul.id, "published", {
    publishedUrl:
      "https://www.linkedin.com/posts/acmeevents_speaker-announcement-anish-bista",
    publishedAt: atIST(d(0), "11:05"),
  });
  await addPub(p1, "x", faizan.id, "ready");
  await addPub(p1, "instagram", sneha.id, "ready");
  await addCaption(
    p1,
    null,
    "Meet Anish Bista — Platform Engineer joining us at Acme Events 2027 to talk about scaling Kubernetes for real-world platforms. Save your seat!",
    "#AcmeEvents #Kubernetes #CloudNative #AcmeEvents2027",
    faizan.id,
  );
  await addActivity(p1, rahul.id, "post.created", "post", p1.id, {
    title: p1.title,
  });

  // p2
  const p2 = await addPost({
    title: "Workshop: Kubernetes 101 for Beginners",
    description: "Hands-on beginner workshop. Bring a laptop.",
    category: "workshop_announcement",
    date: d(0),
    time: "18:30",
    priority: "normal",
    notes: "Coordinate with the workshop lead on venue capacity.",
  });
  await addTask(p2, "design", priya.id, "completed", {
    dueDate: d(-1),
    completedBy: priya.id,
    completedAt: atIST(d(-1), "20:00"),
  });
  await addTask(p2, "caption", faizan.id, "completed", {
    dueDate: d(0),
    completedBy: faizan.id,
    completedAt: atIST(d(0), "08:30"),
  });
  await addTask(p2, "review", anish.id, "in_progress", { dueDate: d(0) });
  await addPub(p2, "linkedin", rahul.id, "not_ready");
  await addPub(p2, "x", faizan.id, "not_ready");
  await addCaption(
    p2,
    null,
    "New to cloud native? Join our hands-on Kubernetes 101 workshop at Acme Events 2027. Beginners welcome — laptops required.",
    "#AcmeEvents #Kubernetes101 #Workshop",
    faizan.id,
  );

  // p3
  const p3 = await addPost({
    title: "Early-bird registration closes tonight",
    description: "Final reminder for early-bird pricing.",
    category: "registration_announcement",
    date: d(-1),
    time: "09:00",
    priority: "urgent",
  });
  await addTask(p3, "design", priya.id, "completed", {
    dueDate: d(-3),
    completedBy: priya.id,
    completedAt: atIST(d(-3), "15:00"),
  });
  await addTask(p3, "caption", faizan.id, "completed", {
    dueDate: d(-3),
    completedBy: faizan.id,
    completedAt: atIST(d(-3), "17:30"),
  });
  await addTask(p3, "review", anish.id, "completed", {
    dueDate: d(-2),
    completedBy: anish.id,
    completedAt: atIST(d(-2), "10:00"),
  });
  await addPub(p3, "linkedin", rahul.id, "published", {
    publishedUrl:
      "https://www.linkedin.com/posts/acmeevents_earlybird-registration",
    publishedAt: atIST(d(-1), "09:02"),
  });
  await addPub(p3, "instagram", sneha.id, "not_ready");

  // p4
  const p4 = await addPost({
    title: "Sponsor Spotlight — Zoho",
    description: "Sponsor spotlight carousel.",
    category: "sponsor_announcement",
    date: d(3),
    time: "12:00",
    priority: "normal",
  });
  await addTask(p4, "design", null, "not_started", { dueDate: d(1) });
  await addTask(p4, "caption", null, "not_started", { dueDate: d(1) });
  await addTask(p4, "review", null, "not_started", { dueDate: d(2) });
  await addPub(p4, "linkedin", null, "not_ready");

  // p5
  const p5 = await addPost({
    title: "Community Meetup Recap",
    description: "Recap of the pre-event community meetup.",
    category: "event_recap",
    date: d(2),
    time: "10:00",
    priority: "normal",
  });
  await addTask(p5, "design", priya.id, "completed", {
    dueDate: d(-1),
    completedBy: priya.id,
    completedAt: atIST(d(-1), "11:00"),
  });
  await addTask(p5, "caption", faizan.id, "completed", {
    dueDate: d(0),
    completedBy: faizan.id,
    completedAt: atIST(d(0), "09:00"),
  });
  await addTask(p5, "review", anish.id, "completed", {
    dueDate: d(1),
    completedBy: anish.id,
    completedAt: atIST(d(1), "09:30"),
  });
  await addPub(p5, "linkedin", rahul.id, "ready");
  await addPub(p5, "x", faizan.id, "ready");
  await addPub(p5, "instagram", sneha.id, "ready");

  // p6
  const p6 = await addPost({
    title: "Call for Speakers — Final Week",
    description: "Speakers CFP closes this Sunday.",
    category: "event_announcement",
    date: d(5),
    time: "13:00",
    priority: "high",
  });
  await addTask(p6, "design", priya.id, "blocked", {
    dueDate: d(3),
    blockedReason:
      "Waiting for verified speaker lineup graphic from the CFP team.",
  });
  await addTask(p6, "caption", faizan.id, "in_progress", { dueDate: d(3) });
  await addTask(p6, "review", anish.id, "not_started", { dueDate: d(4) });
  await addPub(p6, "linkedin", rahul.id, "not_ready");
  await addPub(p6, "x", faizan.id, "not_ready");

  // p7
  const p7 = await addPost({
    title: "Event Agenda Announced",
    description: "Full agenda is now live.",
    category: "event_announcement",
    date: d(-3),
    time: "10:30",
    priority: "normal",
  });
  await addTask(p7, "design", priya.id, "completed", {
    dueDate: d(-5),
    completedBy: priya.id,
    completedAt: atIST(d(-5), "13:00"),
  });
  await addTask(p7, "caption", faizan.id, "completed", {
    dueDate: d(-5),
    completedBy: faizan.id,
    completedAt: atIST(d(-5), "15:00"),
  });
  await addTask(p7, "review", anish.id, "completed", {
    dueDate: d(-4),
    completedBy: anish.id,
    completedAt: atIST(d(-4), "10:00"),
  });
  await addPub(p7, "linkedin", rahul.id, "published", {
    publishedUrl:
      "https://www.linkedin.com/posts/acmeevents_agenda-announced",
    publishedAt: atIST(d(-3), "10:31"),
  });
  await addPub(p7, "x", faizan.id, "published", {
    publishedUrl: "https://x.com/acmeevents/status/1234567890",
    publishedAt: atIST(d(-3), "10:40"),
  });

  // p8
  const p8 = await addPost({
    title: "Volunteer Onboarding Session",
    description: "Internal onboarding for new volunteers.",
    category: "community_update",
    date: d(6),
    time: "17:00",
    priority: "low",
  });
  await addTask(p8, "design", priya.id, "not_started", { dueDate: d(4) });
  await addTask(p8, "caption", faizan.id, "not_started", { dueDate: d(4) });
  await addTask(p8, "review", anish.id, "not_started", { dueDate: d(5) });
  await addPub(p8, "instagram", sneha.id, "not_ready");

  console.log("Seeded organization, 6 users, and 8 sample posts.");
  if (!process.env.SEED_DEFAULT_PASSWORD) {
    console.log(`Generated password for newly created users: ${seedPassword}`);
  }
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});


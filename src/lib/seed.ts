import { addDays, newId, todayISO } from "./utils";
import type {
  ActivityLog,
  ContentPost,
  Database,
  Membership,
  Organization,
  Platform,
  PlatformPublication,
  PostAsset,
  PostCaption,
  PostTask,
  Profile,
  Role,
} from "./types";

/**
 * Deterministic-ish demo dataset for Acme Events 2027.
 *
 * Dates are generated relative to "today" in Asia/Kolkata so the dashboard,
 * calendar and "needs attention" panels are meaningful whenever the app is
 * first started. Settings → "Reset demo data" regenerates this dataset.
 */
export function buildSeed(): Database {
  const now = new Date().toISOString();
  const today = todayISO();
  const d = (offset: number) => addDays(today, offset);
  /** Build a UTC ISO timestamp from an Asia/Kolkata wall-clock time. */
  const at = (dateISO: string, time: string) =>
    new Date(`${dateISO}T${time}:00+05:30`).toISOString();

  // ---- Organization -------------------------------------------------------
  const org: Organization = {
    id: newId(),
    name: "Acme Events 2027",
    slug: "acme-events-2027",
    created_at: now,
  };

  // ---- Profiles -----------------------------------------------------------
  const people: { id: string; full_name: string; email: string; role: Role }[] =
    [
      { id: newId(), full_name: "Aarav Sharma", email: "admin@acme.dev", role: "admin" },
      { id: newId(), full_name: "Rahul Verma", email: "rahul@acme.dev", role: "coordinator" },
      { id: newId(), full_name: "Priya Nair", email: "priya@acme.dev", role: "volunteer" },
      { id: newId(), full_name: "Faizan Khan", email: "faizan@acme.dev", role: "volunteer" },
      { id: newId(), full_name: "Anish Bista", email: "anish@acme.dev", role: "volunteer" },
      { id: newId(), full_name: "Sneha Iyer", email: "sneha@acme.dev", role: "volunteer" },
    ];

  const profiles: Profile[] = people.map((p) => ({
    id: p.id,
    full_name: p.full_name,
    email: p.email,
    avatar_url: null,
    is_active: true,
    created_at: now,
    updated_at: now,
  }));

  const memberships: Membership[] = people.map((p) => ({
    id: newId(),
    organization_id: org.id,
    user_id: p.id,
    role: p.role,
    created_at: now,
  }));

  const [, rahul, priya, faizan, anish, sneha] = people;

  // ---- Posts --------------------------------------------------------------
  const posts: ContentPost[] = [];
  const tasks: PostTask[] = [];
  const captions: PostCaption[] = [];
  const publications: PlatformPublication[] = [];
  const assets: PostAsset[] = [];
  const activity: ActivityLog[] = [];

  const makePosts = (): void => {
    // Helper to create a post with tasks + publications in a compact form.
    const addPost = (input: {
      title: string;
      description: string | null;
      category: ContentPost["category"];
      date: string;
      time: string | null;
      priority: ContentPost["priority"];
      approval: ContentPost["approval_status"];
      approvalNote?: string | null;
      referenceUrl?: string | null;
      notes?: string | null;
      archivedAt?: string | null;
    }): ContentPost => {
      const post: ContentPost = {
        id: newId(),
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
        approval_status: input.approval,
        approval_note: input.approvalNote ?? null,
        created_by: rahul.id,
        created_at: now,
        updated_at: now,
        archived_at: input.archivedAt ?? null,
      };
      posts.push(post);
      return post;
    };

    const addTask = (
      post: ContentPost,
      task_type: PostTask["task_type"],
      assigned_to: string | null,
      status: PostTask["status"],
      opts: {
        dueDate?: string;
        blockedReason?: string | null;
        completedBy?: string | null;
        completedAt?: string | null;
      } = {},
    ): PostTask => {
      const task: PostTask = {
        id: newId(),
        post_id: post.id,
        task_type,
        assigned_to,
        status,
        due_at: opts.dueDate ? at(opts.dueDate, "18:00") : at(post.scheduled_date, "18:00"),
        blocked_reason: opts.blockedReason ?? null,
        completed_at: opts.completedAt ?? null,
        completed_by: opts.completedBy ?? null,
        created_at: now,
        updated_at: now,
      };
      tasks.push(task);
      return task;
    };

    const addPublication = (
      post: ContentPost,
      platform: Platform,
      assigned_to: string | null,
      status: PlatformPublication["status"],
      opts: {
        publishedUrl?: string | null;
        publishedAt?: string | null;
        notes?: string | null;
      } = {},
    ): PlatformPublication => {
      const pub: PlatformPublication = {
        id: newId(),
        post_id: post.id,
        platform,
        assigned_to,
        status,
        published_url: opts.publishedUrl ?? null,
        scheduled_at: at(post.scheduled_date, post.scheduled_time ?? "10:00"),
        published_at: opts.publishedAt ?? null,
        publishing_notes: opts.notes ?? null,
        created_at: now,
        updated_at: now,
      };
      publications.push(pub);
      return pub;
    };

    const addCaption = (
      post: ContentPost,
      platform: Platform | null,
      text: string,
      hashtags: string,
      by: string,
    ): void => {
      captions.push({
        id: newId(),
        post_id: post.id,
        platform,
        caption_text: text,
        hashtags,
        updated_by: by,
        created_at: now,
        updated_at: now,
      });
    };

    const addActivity = (
      post: ContentPost | null,
      actor_id: string,
      action: string,
      entity_type: string,
      entity_id: string,
      metadata: Record<string, unknown> = {},
      createdAt = now,
    ): void => {
      activity.push({
        id: newId(),
        organization_id: org.id,
        post_id: post?.id ?? null,
        actor_id,
        action,
        entity_type,
        entity_id,
        metadata,
        created_at: createdAt,
      });
    };

    // p1 — Today, approved, partially published (LinkedIn live, others ready)
    const p1 = addPost({
      title: "Speaker Announcement — Anish Bista",
      description:
        "Announcing Anish Bista, Platform Engineer, speaking on scaling Kubernetes.",
      category: "speaker_announcement",
      date: d(0),
      time: "11:00",
      priority: "high",
      approval: "approved",
      referenceUrl: "https://acmeevents.dev/speakers/anish",
      notes: "Use the official headshot from the speaker pack.",
    });
    addTask(p1, "design", priya.id, "completed", {
      dueDate: d(-2),
      completedBy: priya.id,
      completedAt: at(d(-2), "16:20"),
    });
    addTask(p1, "caption", faizan.id, "completed", {
      dueDate: d(-2),
      completedBy: faizan.id,
      completedAt: at(d(-1), "09:40"),
    });
    addTask(p1, "review", anish.id, "completed", {
      dueDate: d(-1),
      completedBy: anish.id,
      completedAt: at(d(-1), "12:10"),
    });
    addPublication(p1, "linkedin", rahul.id, "published", {
      publishedUrl: "https://www.linkedin.com/posts/acmeevents_speaker-announcement-anish-bista",
      publishedAt: at(d(0), "11:05"),
    });
    addPublication(p1, "x", faizan.id, "ready");
    addPublication(p1, "instagram", sneha.id, "ready");
    addCaption(
      p1,
      null,
      "Meet Anish Bista — Platform Engineer joining us at Acme Events 2027 to talk about scaling Kubernetes for real-world platforms. Save your seat!",
      "#AcmeEvents #Kubernetes #CloudNative #AcmeEvents2027",
      faizan.id,
    );
    addAsset(p1, priya.id, "anish-bista-speaker.png", "image/png", 1_842_000, "design");
    addActivity(p1, rahul.id, "post.created", "post", p1.id, { title: p1.title });
    addActivity(p1, rahul.id, "post.approved", "post", p1.id, {}, at(d(-1), "12:10"));
    addActivity(p1, rahul.id, "publication.published", "platform_publication", p1.id, {
      platform: "linkedin",
    }, at(d(0), "11:05"));

    // p2 — Today, in production (caption done, review pending)
    const p2 = addPost({
      title: "Workshop: Kubernetes 101 for Beginners",
      description: "Hands-on beginner workshop. Bring a laptop.",
      category: "workshop_announcement",
      date: d(0),
      time: "18:30",
      priority: "normal",
      approval: "pending_review",
      notes: "Coordinate with the workshop lead on venue capacity.",
    });
    addTask(p2, "design", priya.id, "completed", {
      dueDate: d(-1),
      completedBy: priya.id,
      completedAt: at(d(-1), "20:00"),
    });
    addTask(p2, "caption", faizan.id, "completed", {
      dueDate: d(0),
      completedBy: faizan.id,
      completedAt: at(d(0), "08:30"),
    });
    addTask(p2, "review", anish.id, "in_progress", { dueDate: d(0) });
    addPublication(p2, "linkedin", rahul.id, "not_ready");
    addPublication(p2, "x", faizan.id, "not_ready");
    addCaption(
      p2,
      null,
      "New to cloud native? Join our hands-on Kubernetes 101 workshop at Acme Events 2027. Beginners welcome — laptops required.",
      "#AcmeEvents #Kubernetes101 #Workshop",
      faizan.id,
    );
    addActivity(p2, faizan.id, "task.completed", "post_task", p2.id, {
      task_type: "caption",
    }, at(d(0), "08:30"));

    // p3 — Overdue: yesterday, Instagram not published yet
    const p3 = addPost({
      title: "Early-bird registration closes tonight",
      description: "Final reminder for early-bird pricing.",
      category: "registration_announcement",
      date: d(-1),
      time: "09:00",
      priority: "urgent",
      approval: "approved",
    });
    addTask(p3, "design", priya.id, "completed", {
      dueDate: d(-3),
      completedBy: priya.id,
      completedAt: at(d(-3), "15:00"),
    });
    addTask(p3, "caption", faizan.id, "completed", {
      dueDate: d(-3),
      completedBy: faizan.id,
      completedAt: at(d(-3), "17:30"),
    });
    addTask(p3, "review", anish.id, "completed", {
      dueDate: d(-2),
      completedBy: anish.id,
      completedAt: at(d(-2), "10:00"),
    });
    addPublication(p3, "linkedin", rahul.id, "published", {
      publishedUrl: "https://www.linkedin.com/posts/acmeevents_earlybird-registration",
      publishedAt: at(d(-1), "09:02"),
    });
    addPublication(p3, "instagram", sneha.id, "not_ready");
    addCaption(
      p3,
      null,
      "Last call! Early-bird registration for Acme Events 2027 closes tonight at 11:59 PM. Secure your spot now.",
      "#AcmeEvents #RegisterNow #AcmeEvents2027",
      faizan.id,
    );
    addActivity(p3, sneha.id, "task.blocked", "post_task", p3.id, {
      reason: "Instagram asset not received",
    }, at(d(-1), "18:00"));

    // p4 — Needs attention: no owners, no publisher
    const p4 = addPost({
      title: "Sponsor Spotlight — Zoho",
      description: "Sponsor spotlight carousel.",
      category: "sponsor_announcement",
      date: d(3),
      time: "12:00",
      priority: "normal",
      approval: "not_submitted",
    });
    addTask(p4, "design", null, "not_started", { dueDate: d(1) });
    addTask(p4, "caption", null, "not_started", { dueDate: d(1) });
    addTask(p4, "review", null, "not_started", { dueDate: d(2) });
    addPublication(p4, "linkedin", null, "not_ready");
    addActivity(p4, rahul.id, "post.created", "post", p4.id, { title: p4.title });

    // p5 — Ready to publish (all platforms ready)
    const p5 = addPost({
      title: "Community Meetup Recap",
      description: "Recap of the pre-event community meetup.",
      category: "event_recap",
      date: d(2),
      time: "10:00",
      priority: "normal",
      approval: "approved",
    });
    addTask(p5, "design", priya.id, "completed", {
      dueDate: d(-1),
      completedBy: priya.id,
      completedAt: at(d(-1), "11:00"),
    });
    addTask(p5, "caption", faizan.id, "completed", {
      dueDate: d(0),
      completedBy: faizan.id,
      completedAt: at(d(0), "09:00"),
    });
    addTask(p5, "review", anish.id, "completed", {
      dueDate: d(1),
      completedBy: anish.id,
      completedAt: at(d(1), "09:30"),
    });
    addPublication(p5, "linkedin", rahul.id, "ready");
    addPublication(p5, "x", faizan.id, "ready");
    addPublication(p5, "instagram", sneha.id, "ready");
    addCaption(
      p5,
      null,
      "What a turnout at our community meetup! Thanks to everyone who joined. See you at Acme Events 2027.",
      "#AcmeEvents #Community #CloudNative",
      faizan.id,
    );
    addActivity(p5, anish.id, "post.approved", "post", p5.id, {}, at(d(1), "09:30"));

    // p6 — In production, blocked on design
    const p6 = addPost({
      title: "Call for Speakers — Final Week",
      description: "Speakers CFP closes this Sunday.",
      category: "event_announcement",
      date: d(5),
      time: "13:00",
      priority: "high",
      approval: "changes_requested",
      approvalNote: "Please verify the CFP deadline date before publishing.",
    });
    addTask(p6, "design", priya.id, "blocked", {
      dueDate: d(3),
      blockedReason: "Waiting for verified speaker lineup graphic from the CFP team.",
    });
    addTask(p6, "caption", faizan.id, "in_progress", { dueDate: d(3) });
    addTask(p6, "review", anish.id, "not_started", { dueDate: d(4) });
    addPublication(p6, "linkedin", rahul.id, "not_ready");
    addPublication(p6, "x", faizan.id, "not_ready");
    addActivity(p6, priya.id, "task.blocked", "post_task", p6.id, {
      reason: "Waiting for verified speaker lineup graphic",
    }, at(d(-1), "14:00"));

    // p7 — Fully published (a few days ago)
    const p7 = addPost({
      title: "Event Agenda Announced",
      description: "Full agenda is now live.",
      category: "event_announcement",
      date: d(-3),
      time: "10:30",
      priority: "normal",
      approval: "approved",
    });
    addTask(p7, "design", priya.id, "completed", {
      dueDate: d(-5),
      completedBy: priya.id,
      completedAt: at(d(-5), "13:00"),
    });
    addTask(p7, "caption", faizan.id, "completed", {
      dueDate: d(-5),
      completedBy: faizan.id,
      completedAt: at(d(-5), "15:00"),
    });
    addTask(p7, "review", anish.id, "completed", {
      dueDate: d(-4),
      completedBy: anish.id,
      completedAt: at(d(-4), "10:00"),
    });
    addPublication(p7, "linkedin", rahul.id, "published", {
      publishedUrl: "https://www.linkedin.com/posts/acmeevents_agenda-announced",
      publishedAt: at(d(-3), "10:31"),
    });
    addPublication(p7, "x", faizan.id, "published", {
      publishedUrl: "https://x.com/acmeevents/status/1234567890",
      publishedAt: at(d(-3), "10:40"),
    });
    addCaption(
      p7,
      null,
      "The full agenda for Acme Events 2027 is live! Explore the sessions and plan your day.",
      "#AcmeEvents #Agenda #Kubernetes",
      faizan.id,
    );
    addActivity(p7, faizan.id, "publication.published", "platform_publication", p7.id, {
      platform: "x",
    }, at(d(-3), "10:40"));

    // p8 — Upcoming, unassigned-but-scheduled start
    const p8 = addPost({
      title: "Volunteer Onboarding Session",
      description: "Internal onboarding for new volunteers.",
      category: "community_update",
      date: d(6),
      time: "17:00",
      priority: "low",
      approval: "not_submitted",
    });
    addTask(p8, "design", priya.id, "not_started", { dueDate: d(4) });
    addTask(p8, "caption", faizan.id, "not_started", { dueDate: d(4) });
    addTask(p8, "review", anish.id, "not_started", { dueDate: d(5) });
    addPublication(p8, "instagram", sneha.id, "not_ready");
    addActivity(p8, rahul.id, "post.created", "post", p8.id, { title: p8.title });
  };

  /** Attach an asset metadata row (binaries live in storage, never in the DB). */
  function addAsset(
    post: ContentPost,
    uploadedBy: string,
    fileName: string,
    mimeType: string,
    fileSize: number,
    assetType: PostAsset["asset_type"],
  ): void {
    assets.push({
      id: newId(),
      post_id: post.id,
      uploaded_by: uploadedBy,
      file_name: fileName,
      storage_path: `${org.id}/${post.id}/${fileName}`,
      mime_type: mimeType,
      file_size: fileSize,
      asset_type: assetType,
      created_at: now,
    });
  }

  makePosts();

  return {
    organizations: [org],
    profiles,
    memberships,
    content_posts: posts,
    post_tasks: tasks,
    post_captions: captions,
    platform_publications: publications,
    post_assets: assets,
    activity_logs: activity.sort((a, b) => b.created_at.localeCompare(a.created_at)),
  };
}

# Post Manager
## Product Requirements Document (PRD) + Standard Operating Procedure (SOP)

**Project:** Internal Social Media Operations Platform  
**Document version:** 1.0  
**Status:** Ready for implementation  
**Primary users:** Social media and content volunteers  
**Initial team size:** 5–10 volunteers  
**Initial platforms:** LinkedIn, X (Twitter), Instagram  
**Primary objective:** Centralize social media content planning, task ownership, production tracking and publishing status.

---

# PART 1 — PRODUCT REQUIREMENTS DOCUMENT

## 1. Product Overview

### 1.1 Problem Statement

The social media team distributes responsibilities across multiple volunteers.

For example:
- One volunteer designs the graphics.
- Another writes captions.
- Another reviews content.
- Another publishes on LinkedIn.
- Another publishes on X or Instagram.

Although responsibilities are distributed, there is no centralized system to track the complete lifecycle of a social media post.

This creates several problems:

1. Volunteers don't always know what needs to be published today.
2. The team has difficulty identifying pending work.
3. There is no clear visibility into who is responsible for a particular task.
4. Completed designs and captions may not reach the publishing volunteer on time.
5. A post may be published on one platform but forgotten on another.
6. Publishing links are scattered across WhatsApp conversations.
7. Coordinators spend time asking for updates instead of managing content.

### 1.2 Proposed Solution

Build Post Manager, a lightweight internal web application that acts as the single source of truth for social media operations.

The application will allow volunteers to:

- Create and schedule content.
- Assign responsibilities to team members.
- Track design, caption, review and publishing progress.
- View posts scheduled for today.
- Identify overdue and blocked tasks.
- Store design assets and captions.
- Track publication separately across platforms.
- Record the final URL of published posts.
- Review activity and accountability.

**The product is a coordination and tracking platform, NOT a social media publishing platform.**

No automatic publishing, social media API integration or AI-generated content is required in the MVP.

---

## 2. Product Goals

### Primary goals

1. Every planned social media post must be visible in one centralized workspace.
2. Every task must have a clearly assigned owner.
3. Volunteers must know what they need to work on without asking the coordinator.
4. Coordinators must identify today's pending and overdue posts immediately.
5. Publishing must be tracked independently for each social media platform.
6. Every published post should have its final live URL recorded.

### Success metrics

| Metric | Target |
|---|---|
| Posts tracked centrally | 100% |
| Posts with assigned owners | 100% |
| Posts with scheduled dates | 100% |
| Published posts with live URLs | 100% |
| Untracked publishing tasks | 0 |
| Daily coordination overhead | Reduced significantly |

### Non-goals

The following are explicitly outside MVP scope:

- Automatic posting to LinkedIn, X or Instagram.
- Social media account OAuth integrations.
- Analytics and engagement tracking.
- AI caption generation.
- AI graphic generation.
- Advanced project management features.
- Public-facing event website.
- Chat or direct messaging.
- Complex notification infrastructure.
- Payments or subscriptions.

---

## 3. User Roles and Permissions

The application will initially support three roles.

### 3.1 Admin

The administrator manages the entire workspace.

Permissions:
- Invite or create team members.
- Change member roles.
- Create, edit and delete posts.
- Assign tasks to volunteers.
- View all posts and tasks.
- Approve or reject content.
- Manage platform publishing assignments.
- View activity logs.
- Configure workspace settings.

### 3.2 Coordinator

The coordinator manages daily social media operations.

Permissions:
- Create and edit posts.
- Assign designers, writers and publishers.
- Schedule posts.
- Monitor all tasks.
- Review content.
- Mark content as approved.
- View all dashboards and reports.
- Reassign tasks when necessary.

The coordinator cannot manage administrator accounts or system-level configuration.

### 3.3 Volunteer

Volunteers work on assigned responsibilities.

Permissions:
- View the workspace.
- View posts relevant to their assignments.
- Update their assigned task status.
- Add captions and content.
- Upload design assets.
- Add publishing URLs for assigned platforms.
- View deadlines and upcoming tasks.

Volunteers cannot:
- Change other people's assignments.
- Manage team members.
- Delete posts.
- Modify workspace configuration.
- Approve their own work unless separately authorized.

All permissions must be enforced by the backend/database, not merely by hiding frontend buttons.

---

## 4. Core Product Modules

### 4.1 Dashboard

The dashboard is the primary landing page after login.

It should answer four questions immediately:

1. What needs attention today?
2. What is currently in progress?
3. What is ready to publish?
4. What is overdue?

#### Dashboard sections

**A. Summary cards**

- Total planned posts.
- Posts scheduled for today.
- Posts currently in progress.
- Posts ready to publish.
- Posts overdue.
- Posts published.

These should be calculated from database records, not manually maintained counters.

**B. Today's publishing queue**

Display posts whose scheduled publishing date is today.

Each entry should show:

- Post title.
- Platform.
- Assigned publisher.
- Design status.
- Caption status.
- Review status.
- Publishing status.
- Deadline.

Provide a clear indication of posts that are ready versus blocked.

**C. My tasks**

Display all tasks assigned to the currently authenticated user.

Sort by:
1. Overdue tasks.
2. Tasks due today.
3. Upcoming tasks.

**D. Upcoming content**

Display content scheduled for the next seven days.

**E. Needs attention**

Display:
- Overdue tasks.
- Blocked tasks.
- Posts without assigned owners.
- Posts scheduled without a publisher.
- Posts awaiting approval.
- Posts ready but not published.

---

### 4.2 Content Management

This module manages the actual content units.

A content post represents one piece of content, such as:

- Speaker announcement.
- Workshop announcement.
- Event reminder.
- Community announcement.
- Registration announcement.
- Event recap.
- Sponsor announcement.

#### Create post form

Required fields:

| Field | Type | Required |
|---|---|---|
| Post title | Text | Yes |
| Content description | Textarea | No |
| Content category | Dropdown | Yes |
| Scheduled date | Date | Yes |
| Scheduled time | Time | No |
| Platforms | Multi-select | Yes |
| Priority | Dropdown | Yes |
| Reference URL | URL | No |
| Internal notes | Textarea | No |

Content categories:

- Speaker announcement.
- Workshop announcement.
- Event announcement.
- Registration announcement.
- Reminder.
- Sponsor announcement.
- Community update.
- Event recap.
- Other.

Priority:

- Low.
- Normal.
- High.
- Urgent.

A single content post can be associated with multiple platforms.

Example:

Post: Speaker Announcement – Anish Bista

Platforms:
- LinkedIn
- X
- Instagram

The application must create separate platform publishing records for each selected platform.

This is important because the same content may be published at different times or by different volunteers on different platforms.

---

### 4.3 Task Assignment and Workflow

Each content post has independently assignable tasks.

Default task types:

1. Design.
2. Caption writing.
3. Review and approval.
4. Platform publishing.

A post can have:
- One designer.
- One caption writer.
- One reviewer.
- Different publishers for each platform.

A task must contain:

- Task type.
- Assigned volunteer.
- Status.
- Due date.
- Completion timestamp.
- Optional comments.

Task statuses:

- Not started.
- In progress.
- Completed.
- Blocked.

When a task is blocked, the volunteer must be able to provide a short reason.

Examples:
- Waiting for speaker photograph.
- Waiting for approval.
- Caption needs revision.
- Design assets unavailable.

The coordinator should be able to reassign a task.

Task completion must record who completed it and when.

---

### 4.4 Content Review and Approval

A post cannot be marked ready to publish until:

1. Design is completed.
2. Caption is completed.
3. Required content has been reviewed.
4. Approval is recorded.

Approval statuses:

- Not submitted.
- Pending review.
- Approved.
- Changes requested.

If changes are requested, the reviewer should provide a reason.

The relevant design or caption task should be reopened when revisions are needed.

A reviewer should not be able to accidentally approve incomplete content.

---

### 4.5 Platform Publishing Tracker

This is one of the most important modules.

Each platform must have its own independent publishing record.

Example:

Content: Speaker Announcement – Anish Bista

| Platform | Publisher | Status |
|---|---|---|
| LinkedIn | Rahul | Published |
| X | Faizan | Ready to publish |
| Instagram | Priya | Pending |

Publishing statuses:

- Not ready.
- Ready to publish.
- Publishing in progress.
- Published.
- Failed / needs attention.

When a publisher marks a platform as published, require:

- Published URL.
- Actual publishing date and time.

Optional:
- Publishing notes.
- Screenshot or reference asset.

Validation:

A platform cannot be marked published without a valid URL.

Publishing one platform must never automatically mark the other platforms as published.

The parent post should display an aggregated status such as:

- Not started.
- In production.
- Ready for publishing.
- Partially published.
- Fully published.

The aggregated status must be calculated from its tasks and platform records.

---

### 4.6 Content Calendar

Provide calendar views:

- Monthly.
- Weekly.
- Daily.

Each scheduled content item should be visible on the appropriate date.

Use distinguishable visual indicators for:

- Planned.
- In production.
- Ready.
- Partially published.
- Published.
- Overdue.

Clicking a calendar entry should open its content detail page.

Users should be able to filter by:

- Platform.
- Assigned volunteer.
- Content category.
- Workflow status.

The calendar should use the Asia/Kolkata timezone.

---

### 4.7 Asset and Caption Management

Every post should have a dedicated content workspace.

It should store:

**Caption**
- Main caption.
- Platform-specific caption variations.
- Hashtags.
- Optional internal notes.

**Design assets**
- Final graphic.
- Alternate graphics.
- Video or reel assets.
- Supporting photographs.

**Reference materials**
- Speaker information.
- Event details.
- Official URLs.
- Supporting documents.

Store uploaded files in a private Supabase Storage bucket.

Use signed URLs for authenticated access.

For the MVP, enforce a reasonable upload limit of 10 MB per file and allow common image formats and PDFs.

Do not store file binaries directly inside PostgreSQL.

---

### 4.8 Activity Log

Maintain a record of important actions.

Examples:

- Post created.
- Post scheduled.
- Designer assigned.
- Caption updated.
- Design uploaded.
- Task completed.
- Review approved.
- Publishing status changed.
- Published URL added.
- Task reassigned.

Each activity should record:

- User.
- Action.
- Related post.
- Timestamp.
- Relevant change metadata.

Display the latest activities on the dashboard and post detail pages.

Activity logs should be append-only for normal users.

---

## 5. Application Pages and Navigation

Use a clean dashboard layout with a persistent sidebar.

### Sidebar navigation

1. Dashboard
2. Content Calendar
3. All Posts
4. My Tasks
5. Team
6. Activity Log
7. Settings

### Required routes

- `/login`
- `/dashboard`
- `/posts`
- `/posts/new`
- `/posts/[id]`
- `/calendar`
- `/my-tasks`
- `/team`
- `/activity`
- `/settings`

All application routes except login must require authentication.

The UI must be responsive and usable on desktop and mobile.

---

## 6. Technology Stack and Hosting Architecture

### 6.1 Frontend

- Next.js (App Router).
- TypeScript.
- Tailwind CSS.
- shadcn/ui.
- Lucide icons.
- React Hook Form.
- Zod validation.

Use a consistent component system.

Avoid introducing unnecessary UI libraries.

### 6.2 Backend and Database

Use Supabase as the backend platform.

Components:

- Supabase PostgreSQL.
- Supabase Auth.
- Supabase Storage.
- Supabase Row Level Security.
- Supabase JavaScript client.

Prefer the Supabase official SSR integration for Next.js authentication.

Use server-side validation for sensitive operations.

Do not create a separate Go backend for this MVP. The application is small enough to use Supabase directly with its database APIs and secure server-side operations.

### 6.3 Hosting

Preferred architecture:

- Frontend: Vercel Hobby, subject to its personal/non-commercial eligibility requirements.
- Database: Supabase Free.
- Authentication: Supabase Auth Free.
- File storage: Supabase Storage Free.
- Source control: GitHub.

Alternative hosting:

- Cloudflare Pages/Workers for the frontend.
- Keep Supabase as the backend.

The codebase must not depend on Vercel-specific APIs.

Use standard Next.js functionality that can be deployed to a compatible alternative hosting environment.

### 6.4 Free-tier requirements

The application must be designed to remain within free-tier quotas under normal usage by a 5–10-person volunteer team.

Avoid:
- Always-running background servers.
- Paid third-party APIs.
- Paid email providers.
- Unnecessary external integrations.
- Large media uploads.
- Frequent unnecessary database queries.
- Excessive realtime subscriptions.

Supabase Free currently offers 500 MB database storage and 1 GB file storage. Design around these limits.

Important operational constraint: Supabase Free projects may pause after seven days of inactivity. Do not treat free-tier availability as an uptime guarantee.

The application must handle temporary database unavailability gracefully.

---

## 7. Database Design

Use UUID primary keys, foreign keys, timestamps and appropriate indexes.

All timestamps should be stored in UTC and displayed in Asia/Kolkata.

### 7.1 organizations

Purpose: Keep the schema ready for future reuse by other communities.

Fields:
- id: UUID, primary key.
- name: Text.
- slug: Text, unique.
- created_at: Timestamp.

Initially, seed one example organization.

### 7.2 profiles

Fields:
- id: UUID, references auth.users.
- full_name: Text.
- email: Text.
- avatar_url: Text, nullable.
- is_active: Boolean.
- created_at: Timestamp.
- updated_at: Timestamp.

### 7.3 memberships

Fields:
- id: UUID, primary key.
- organization_id: UUID.
- user_id: UUID.
- role: Enum (admin, coordinator, volunteer).
- created_at: Timestamp.

Constraint:
- Unique organization_id + user_id.

### 7.4 content_posts

Fields:
- id: UUID.
- organization_id: UUID.
- title: Text.
- description: Text, nullable.
- category: Enum.
- scheduled_date: Date.
- scheduled_time: Time, nullable.
- timezone: Text, default Asia/Kolkata.
- priority: Enum.
- reference_url: Text, nullable.
- internal_notes: Text, nullable.
- created_by: UUID.
- created_at: Timestamp.
- updated_at: Timestamp.
- archived_at: Timestamp, nullable.

### 7.5 post_tasks

Fields:
- id: UUID.
- post_id: UUID.
- task_type: Enum (design, caption, review).
- assigned_to: UUID.
- status: Enum (not_started, in_progress, completed, blocked).
- due_at: Timestamp, nullable.
- blocked_reason: Text, nullable.
- completed_at: Timestamp, nullable.
- created_at: Timestamp.
- updated_at: Timestamp.

### 7.6 post_captions

Fields:
- id: UUID.
- post_id: UUID.
- platform: Enum, nullable.
- caption_text: Text.
- hashtags: Text, nullable.
- updated_by: UUID.
- created_at: Timestamp.
- updated_at: Timestamp.

Allow one general caption and optional platform-specific variations.

### 7.7 platform_publications

Fields:
- id: UUID.
- post_id: UUID.
- platform: Enum (linkedin, x, instagram).
- assigned_to: UUID.
- status: Enum (not_ready, ready, publishing, published, failed).
- published_url: Text, nullable.
- scheduled_at: Timestamp, nullable.
- published_at: Timestamp, nullable.
- publishing_notes: Text, nullable.
- created_at: Timestamp.
- updated_at: Timestamp.

Constraint:
- Unique post_id + platform.

### 7.8 post_assets

Fields:
- id: UUID.
- post_id: UUID.
- uploaded_by: UUID.
- file_name: Text.
- storage_path: Text.
- mime_type: Text.
- file_size: BigInt.
- asset_type: Enum (design, image, video, document, other).
- created_at: Timestamp.

### 7.9 activity_logs

Fields:
- id: UUID.
- organization_id: UUID.
- post_id: UUID, nullable.
- actor_id: UUID.
- action: Text.
- entity_type: Text.
- entity_id: UUID.
- metadata: JSONB.
- created_at: Timestamp.

### Database constraints

Implement:
- Foreign key constraints.
- Unique constraints.
- Appropriate indexes.
- NOT NULL constraints.
- Valid status checks.
- Date validation.
- Referential integrity.

Recommended indexes:

- content_posts (organization_id, scheduled_date).
- content_posts (created_by).
- post_tasks (assigned_to, status).
- post_tasks (due_at).
- platform_publications (assigned_to, status).
- platform_publications (scheduled_at).
- activity_logs (organization_id, created_at).

---

## 8. Security Requirements

Security is mandatory even though this is an internal volunteer application.

### Authentication

- Disable public account registration.
- Only administrator-created or invited accounts can access the application.
- Use Supabase Auth.
- Implement protected routes.
- Implement proper logout.
- Handle expired sessions.

### Row Level Security

Enable RLS on every application table.

Policies must ensure:

1. Users can only access organizations where they are active members.
2. Volunteers can update only their permitted tasks.
3. Coordinators can manage content within their organization.
4. Admins have workspace-level management permissions.
5. Users cannot assign tasks to arbitrary non-members.
6. Users cannot access another organization's data.

Never rely only on frontend role checks.

### Secrets

Never expose:
- Supabase service role key.
- Database passwords.
- Private API credentials.

The Supabase anon/publishable key may be used in the frontend with correctly configured RLS.

Service role operations, if required, must execute only in trusted server-side environments.

### File security

- Use private storage buckets.
- Validate file size and MIME type.
- Restrict uploads to authorized members.
- Do not allow arbitrary public file access.
- Generate short-lived signed URLs.

---

## 9. Automation Requirements

Automation must be minimal and should not introduce paid services.

### MVP automation

1. Automatically calculate aggregated post status.
2. Automatically identify overdue tasks.
3. Automatically identify posts scheduled for today.
4. Record task completion timestamps.
5. Automatically create activity log entries for important actions.

### Optional Phase 2 automation

Daily pending-post digest.

Potential implementation:
- One scheduled function per day.
- Query today's scheduled posts.
- Identify unpublished platform records.
- Generate a summary.

The digest can initially appear inside the application.

External email or WhatsApp notifications are not required.

Do not assume free-tier email delivery is unlimited.

Do not introduce an external workflow platform unless there is a genuine requirement.

---

## 10. UI/UX Requirements

The application should feel like a polished internal SaaS dashboard.

Design direction:

- Clean and minimal.
- Professional developer-community aesthetic.
- Neutral background.
- Clear typography.
- Restrained use of colors.
- Consistent spacing.
- Good visual hierarchy.
- No unnecessary gradients.
- No excessive animations.

### Important UI principles

- Status should be visible without opening every post.
- Today's pending posts should be immediately accessible.
- Assigned volunteers should be clearly identifiable.
- Important actions should require minimal clicks.
- Mobile layout must remain usable.
- Loading, empty, success and error states must be implemented.
- Use confirmation dialogs for destructive actions.

Do not build a generic admin dashboard template with meaningless cards.

Every component must serve the actual content workflow.

---

## 11. Functional Acceptance Criteria

The MVP is not complete until all of the following work.

### Authentication
- [ ] Admin can create or invite team members.
- [ ] Users can log in and log out.
- [ ] Public registration is disabled.
- [ ] Protected routes work.
- [ ] Roles are enforced.

### Content management
- [ ] Admin/coordinator can create posts.
- [ ] Posts can be edited.
- [ ] Posts can be archived.
- [ ] Posts can be assigned to multiple platforms.
- [ ] Posts appear in the calendar.

### Task management
- [ ] Tasks can be assigned.
- [ ] Volunteers can update their assigned tasks.
- [ ] Blocked tasks require a reason.
- [ ] Completed tasks record completion time.
- [ ] Coordinators can reassign tasks.

### Review
- [ ] Posts can be submitted for review.
- [ ] Reviewers can approve or request changes.
- [ ] Unapproved content cannot become ready to publish.

### Publishing
- [ ] Each platform has an independent publishing record.
- [ ] Publishing assignments can be changed.
- [ ] Published URLs are required.
- [ ] Published timestamps are recorded.
- [ ] Partial publishing is represented correctly.
- [ ] Fully published status is calculated correctly.

### Dashboard
- [ ] Today's pending posts are displayed.
- [ ] Upcoming posts are displayed.
- [ ] My tasks are displayed.
- [ ] Overdue items are identified.
- [ ] Ready-to-publish posts are displayed.

### Security
- [ ] RLS is enabled.
- [ ] Cross-organization access is blocked.
- [ ] Unauthorized task updates are blocked.
- [ ] Private storage access is protected.
- [ ] No secret keys are exposed.

### General
- [ ] Mobile responsive.
- [ ] Loading and error states.
- [ ] Empty states.
- [ ] Activity log.
- [ ] Production deployment.
- [ ] Database migrations documented.

---

## 12. Implementation Plan for AI Coding Agent

Implement incrementally. Do not generate the entire application in one pass.

### Phase 0 — Repository and architecture

Tasks:
1. Inspect existing repository.
2. Confirm the technology stack.
3. Create project structure.
4. Configure TypeScript.
5. Configure Tailwind and UI components.
6. Configure Supabase client and SSR authentication.
7. Create `.env.example`.
8. Document environment setup.

Deliverable: Running application shell.

### Phase 1 — Database and authentication

Tasks:
1. Write SQL migrations.
2. Create enums and tables.
3. Configure indexes.
4. Enable RLS.
5. Implement membership-based access.
6. Implement authentication.
7. Implement role management.
8. Create initial admin setup procedure.

Deliverable: Secure login and workspace.

### Phase 2 — Core content management

Tasks:
1. Create dashboard layout.
2. Implement create-post flow.
3. Implement post detail page.
4. Implement post editing.
5. Implement task assignments.
6. Implement task status updates.
7. Implement caption management.

Deliverable: Working content management system.

### Phase 3 — Publishing and calendar

Tasks:
1. Implement platform selection.
2. Implement separate publishing records.
3. Implement publisher assignment.
4. Implement publishing URL validation.
5. Implement calendar.
6. Implement aggregated post statuses.

Deliverable: Complete social media tracking workflow.

### Phase 4 — Assets and activity

Tasks:
1. Configure Supabase Storage.
2. Implement file upload.
3. Implement private asset access.
4. Implement activity logging.
5. Add activity history to post details.

Deliverable: Complete content workspace.

### Phase 5 — Polish and deployment

Tasks:
1. Add responsive layouts.
2. Add empty states.
3. Add error handling.
4. Add loading states.
5. Add database and RLS tests.
6. Add end-to-end workflow tests.
7. Configure production environment variables.
8. Deploy.
9. Test with actual volunteer accounts.

Deliverable: Production-ready MVP.

---

# PART 2 — STANDARD OPERATING PROCEDURE (SOP)

## 13. Purpose of the SOP

This SOP defines how volunteers should use Post Manager to coordinate social media work.

The application is the official source of truth for content status.

WhatsApp can continue to be used for discussions and communication, but important workflow updates must be reflected in the application.

A WhatsApp message saying "design done" does not count as a completed task until the relevant status is updated.

---

## 14. Team Responsibilities

### Content Coordinator

Responsible for:
- Maintaining the content calendar.
- Adding new content.
- Assigning tasks.
- Setting publishing deadlines.
- Monitoring progress.
- Following up on overdue tasks.
- Ensuring all platforms are covered.

### Designer

Responsible for:
- Creating assigned graphics.
- Following event branding guidelines.
- Uploading final designs.
- Updating task status.
- Informing the coordinator if assets or information are missing.

### Caption Writer

Responsible for:
- Writing platform-appropriate captions.
- Checking speaker and event information.
- Adding relevant hashtags.
- Uploading or entering captions.
- Updating task status.

### Reviewer

Responsible for:
- Checking spelling and grammar.
- Verifying names, designations and event details.
- Reviewing design and caption.
- Approving or requesting changes.

### Publisher

Responsible for:
- Checking the approved caption and design.
- Publishing on the assigned platform manually.
- Updating publishing status.
- Adding the actual published URL.
- Reporting failed or delayed publishing.

One person can have multiple responsibilities.

However, each individual task must have one clearly assigned owner.

---

## 15. Standard Content Lifecycle

Every content item follows this workflow:

### Step 1 — Content planning

The coordinator creates a post in Post Manager.

They must specify:
- Content title.
- Content category.
- Scheduled date.
- Target platforms.
- Priority.
- Reference material.

The coordinator assigns:
- Designer.
- Caption writer.
- Reviewer.
- Publisher for each platform.

No post should remain without a scheduled date or responsible owner.

### Step 2 — Design production

The designer:
1. Opens My Tasks.
2. Finds the assigned design task.
3. Changes status to In Progress.
4. Creates the design.
5. Uploads the final asset.
6. Marks the task Completed.

If information is missing, mark the task Blocked and add a reason.

### Step 3 — Caption production

The writer:
1. Opens the assigned caption task.
2. Changes status to In Progress.
3. Writes the caption.
4. Adds relevant hashtags.
5. Adds platform-specific variations if required.
6. Updates the task to Completed.

### Step 4 — Review and approval

The reviewer:
1. Opens the content post.
2. Checks design and caption.
3. Verifies all event details.
4. Approves the content or requests changes.

If changes are requested:
- Add a clear reason.
- Reopen the relevant task.
- Notify the assigned volunteer.

### Step 5 — Ready to publish

Once the design and caption are completed and the reviewer approves the post, the platform publishing records can be marked Ready.

The assigned publishers should be able to see the content in their publishing queue.

### Step 6 — Publishing

The publisher:
1. Opens the publishing task.
2. Checks the approved graphic.
3. Copies the approved caption.
4. Publishes manually on the assigned platform.
5. Opens the published post.
6. Copies its actual URL.
7. Updates publishing status to Published.
8. Records the actual publishing time.

The same procedure applies independently to LinkedIn, X and Instagram.

### Step 7 — Completion

A content item is considered fully published only when all selected platforms have been marked Published.

The coordinator should verify:
- All platform statuses.
- All published URLs.
- Correct publishing dates.

The post can then be considered complete.

---

## 16. Daily Operating Routine

### Morning — Coordinator

At the beginning of the day:

1. Open the dashboard.
2. Review today's scheduled posts.
3. Check overdue tasks.
4. Identify content that is not ready.
5. Check task ownership.
6. Follow up on blockers.
7. Confirm publishing responsibilities.

### During the day — Volunteers

Every volunteer should:

1. Open My Tasks.
2. Review assigned work.
3. Update task status when work starts.
4. Upload relevant deliverables.
5. Mark work completed only after the deliverable is available.
6. Report blockers immediately.

### Before publishing — Publisher

Check:

- Correct graphic.
- Correct caption.
- Correct platform.
- Correct speaker name and designation.
- Correct event date and venue.
- Approved content.

### After publishing — Publisher

Within a reasonable time after publication:

1. Update status.
2. Paste the live URL.
3. Record publishing time.
4. Confirm that the post is publicly accessible.

### End of day — Coordinator

1. Review today's publishing queue.
2. Identify unpublished items.
3. Review blocked tasks.
4. Confirm publishing URLs.
5. Reschedule posts if necessary.
6. Ensure tomorrow's content has owners.

---

## 17. Rules and Team Guidelines

These rules should be followed by everyone.

**Rule 1 — One source of truth**

All official content tasks and statuses must be tracked in Post Manager.

**Rule 2 — Every task has one owner**

Multiple people may collaborate, but one person must be accountable for completion.

**Rule 3 — Statuses must reflect reality**

Never mark something completed just because it has been discussed or promised.

**Rule 4 — Blockers must be documented**

If a task is blocked, explain why.

**Rule 5 — Publishing is platform-specific**

Publishing on LinkedIn does not mean publishing on X or Instagram is complete.

**Rule 6 — URLs are mandatory**

A published task without its actual post URL is incomplete.

**Rule 7 — No unapproved publishing**

Only approved content should be published, unless an administrator explicitly authorizes an exception.

**Rule 8 — Communicate delays early**

Volunteers should communicate when a deadline cannot be met rather than waiting until it is missed.

**Rule 9 — Avoid duplicate posts**

Check the content calendar before creating a new post.

**Rule 10 — Archive instead of deleting**

Completed or cancelled posts should generally be archived so the team retains historical context.

---

## 18. Handling Exceptions

### Scenario A — Designer misses the deadline

1. Task becomes overdue.
2. Coordinator checks the blocker.
3. Coordinator decides whether to extend or reassign.
4. The new owner and deadline are updated.

### Scenario B — Caption needs revision

1. Reviewer requests changes.
2. Reason is documented.
3. Caption task is reopened.
4. Writer updates the caption.
5. Reviewer approves the revision.

### Scenario C — LinkedIn is published but X is not

1. LinkedIn is marked Published.
2. Its URL is recorded.
3. X remains Ready or Pending.
4. The parent post displays Partially Published.
5. Coordinator follows up with the X publisher.

### Scenario D — Scheduled post is cancelled

1. Coordinator changes the post to Archived or Cancelled.
2. Relevant volunteers are informed.
3. No publishing task should remain active.

### Scenario E — Wrong post published

1. Publisher immediately informs the coordinator.
2. Coordinator determines corrective action.
3. Publishing notes are updated.
4. The correct replacement post is published if necessary.
5. The activity log preserves the history.

---

## 19. Recommended Team Communication Policy

WhatsApp remains the communication channel for:

- Discussions.
- Quick clarifications.
- Urgent announcements.
- Coordination.

Post Manager is used for:

- Assignments.
- Deadlines.
- Task progress.
- Final assets.
- Captions.
- Approval.
- Publishing status.
- Published URLs.

Avoid sending repeated status messages in WhatsApp when the application already displays the information.

---

## 20. Future Improvements

Only consider these once the MVP is being used consistently.

Potential additions:

1. Automated daily pending-content digest.
2. In-app notifications.
3. WhatsApp notification integration.
4. Reusable content templates.
5. Event-specific branding guidelines.
6. Content performance tracking.
7. Historical content analytics.
8. Multiple community workspaces.
9. Public read-only content calendar.
10. Optional AI assistance for caption proofreading.

These are not MVP requirements.

---

# PART 3 — INSTRUCTIONS FOR THE AI CODING AGENT

## 21. How to Approach This Project

You are acting as a senior full-stack engineer responsible for implementing Post Manager.

Your job is to build a working, maintainable and secure application based on this PRD.

Do not treat this document as a request to generate a static UI mockup.

The final application must have real database persistence, authentication, authorization and working workflows.

### Engineering principles

1. Prefer simplicity over unnecessary abstraction.
2. Use TypeScript strictly.
3. Keep database logic organized.
4. Use migrations for all schema changes.
5. Never bypass RLS.
6. Do not expose service-role credentials.
7. Avoid unnecessary third-party dependencies.
8. Avoid premature microservices.
9. Build reusable components where appropriate.
10. Ensure the application works on mobile.
11. Test actual workflows, not just individual components.
12. Do not introduce paid infrastructure without explicit approval.

### Development workflow

Before writing substantial code:

1. Inspect the repository.
2. Read existing project documentation.
3. Identify existing dependencies.
4. Create an implementation plan.
5. Present the planned database schema.
6. Identify potential security risks.
7. Confirm the hosting approach.

Then implement phase by phase.

After each phase:
- Run linting.
- Run TypeScript checks.
- Run relevant tests.
- Fix errors.
- Summarize completed work.
- Identify remaining work.

Do not claim a feature is implemented until it actually works.

### Environment variables

Create `.env.example` with placeholders for:

- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY (or the current Supabase publishable key)
- SUPABASE_SERVICE_ROLE_KEY (server-only, only if genuinely required)

Never commit real credentials.

### Required repository documentation

Maintain:

- README.md
- ARCHITECTURE.md
- DATABASE.md
- DEPLOYMENT.md
- SOP.md

The README should include local setup instructions.

The deployment documentation must explain how to deploy using free-tier-compatible hosting.

### Final delivery requirements

The project is considered delivered only when:

1. The application runs locally.
2. Database migrations are available.
3. Authentication works.
4. RLS policies are tested.
5. Admin and volunteer workflows work.
6. Posts can be created and assigned.
7. Tasks can be completed and reviewed.
8. Publishing is independently tracked across platforms.
9. Published URLs are stored.
10. Dashboard data comes from the actual database.
11. The application is deployed.
12. Another developer can reproduce the setup using the documentation.

**Final instruction:** Prioritize a reliable, usable MVP over feature quantity. Do not implement future improvements until the core content lifecycle works end to end.

---

# END OF DOCUMENT

**Product principle:** Every post has an owner, every task has a status, every platform has an independent publishing record, and every published post has a verifiable URL.

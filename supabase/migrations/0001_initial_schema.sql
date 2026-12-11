-- Post Manager initial schema + RLS policies (PRD §7 & §8)

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('admin', 'coordinator', 'volunteer');

create type public.post_category as enum (
  'speaker_announcement',
  'workshop_announcement',
  'event_announcement',
  'registration_announcement',
  'reminder',
  'sponsor_announcement',
  'community_update',
  'event_recap',
  'other'
);

create type public.post_priority as enum ('low', 'normal', 'high', 'urgent');

create type public.platform_type as enum ('linkedin', 'x', 'instagram');

create type public.task_type as enum ('design', 'caption', 'review');

create type public.task_status as enum (
  'not_started',
  'in_progress',
  'completed',
  'blocked'
);

create type public.publication_status as enum (
  'not_ready',
  'ready',
  'publishing',
  'published',
  'failed'
);

create type public.asset_type as enum (
  'design',
  'image',
  'video',
  'document',
  'other'
);

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) > 0),
  slug text not null unique check (char_length(trim(slug)) > 0),
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) >= 2),
  email text not null unique,
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.app_role not null default 'volunteer',
  created_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

create table public.content_posts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  description text,
  category public.post_category not null default 'other',
  scheduled_date date not null,
  scheduled_time text check (scheduled_time is null or scheduled_time ~ '^\d{2}:\d{2}$'),
  timezone text not null default 'Asia/Kolkata',
  priority public.post_priority not null default 'normal',
  reference_url text,
  internal_notes text,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create table public.post_tasks (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.content_posts(id) on delete cascade,
  task_type public.task_type not null,
  assigned_to uuid references public.profiles(id) on delete set null,
  status public.task_status not null default 'not_started',
  due_at timestamptz,
  blocked_reason text,
  completed_at timestamptz,
  completed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (post_id, task_type),
  check (status <> 'blocked' or (blocked_reason is not null and char_length(trim(blocked_reason)) > 0))
);

create table public.post_captions (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.content_posts(id) on delete cascade,
  platform public.platform_type,
  caption_text text not null check (char_length(trim(caption_text)) > 0),
  hashtags text,
  updated_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index post_captions_general_unique
  on public.post_captions (post_id)
  where platform is null;

create unique index post_captions_platform_unique
  on public.post_captions (post_id, platform)
  where platform is not null;

create table public.platform_publications (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.content_posts(id) on delete cascade,
  platform public.platform_type not null,
  assigned_to uuid references public.profiles(id) on delete set null,
  status public.publication_status not null default 'not_ready',
  published_url text,
  scheduled_at timestamptz,
  published_at timestamptz,
  publishing_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (post_id, platform),
  check (
    status <> 'published'
    or (published_url is not null and published_url ~ '^https?://' and published_at is not null)
  )
);

create table public.post_assets (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.content_posts(id) on delete cascade,
  uploaded_by uuid not null references public.profiles(id),
  file_name text not null check (char_length(trim(file_name)) > 0),
  storage_path text not null unique,
  mime_type text not null,
  file_size bigint not null check (file_size > 0 and file_size <= 10485760),
  asset_type public.asset_type not null default 'other',
  created_at timestamptz not null default now()
);

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  post_id uuid references public.content_posts(id) on delete set null,
  actor_id uuid not null references public.profiles(id),
  action text not null,
  entity_type text not null,
  entity_id uuid not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Indexes (PRD §7)
-- ---------------------------------------------------------------------------
create index content_posts_org_date_idx on public.content_posts (organization_id, scheduled_date);
create index content_posts_created_by_idx on public.content_posts (created_by);
create index post_tasks_post_id_idx on public.post_tasks (post_id);
create index post_tasks_assigned_status_idx on public.post_tasks (assigned_to, status);
create index post_tasks_due_at_idx on public.post_tasks (due_at);
create index post_captions_post_id_idx on public.post_captions (post_id);
create index platform_publications_post_id_idx on public.platform_publications (post_id);
create index platform_publications_assigned_status_idx on public.platform_publications (assigned_to, status);
create index platform_publications_scheduled_at_idx on public.platform_publications (scheduled_at);
create index post_assets_post_id_idx on public.post_assets (post_id);
create index activity_logs_org_created_idx on public.activity_logs (organization_id, created_at desc);
create index activity_logs_post_created_idx on public.activity_logs (post_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger content_posts_set_updated_at
  before update on public.content_posts
  for each row execute function public.set_updated_at();

create trigger post_tasks_set_updated_at
  before update on public.post_tasks
  for each row execute function public.set_updated_at();

create trigger post_captions_set_updated_at
  before update on public.post_captions
  for each row execute function public.set_updated_at();

create trigger platform_publications_set_updated_at
  before update on public.platform_publications
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- RLS helper functions (SECURITY DEFINER to avoid recursive RLS checks)
-- ---------------------------------------------------------------------------
create or replace function public.try_uuid(p_text text)
returns uuid
language plpgsql
immutable
as $$
begin
  return p_text::uuid;
exception when others then
  return null;
end;
$$;

create or replace function public.is_active_member(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.memberships m
    join public.profiles p on p.id = m.user_id
    where m.organization_id = p_org_id
      and m.user_id = auth.uid()
      and p.is_active = true
  );
$$;

create or replace function public.member_role(p_org_id uuid)
returns public.app_role
language sql
stable
security definer
set search_path = public
as $$
  select m.role
  from public.memberships m
  join public.profiles p on p.id = m.user_id
  where m.organization_id = p_org_id
    and m.user_id = auth.uid()
    and p.is_active = true
  limit 1;
$$;

create or replace function public.is_staff_in_org(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.member_role(p_org_id) in ('admin', 'coordinator');
$$;

create or replace function public.is_admin_in_org(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.member_role(p_org_id) = 'admin';
$$;

create or replace function public.is_active_org_member_id(p_org_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.memberships m
    join public.profiles p on p.id = m.user_id
    where m.organization_id = p_org_id
      and m.user_id = p_user_id
      and p.is_active = true
  );
$$;

create or replace function public.post_org_id(p_post_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select organization_id from public.content_posts where id = p_post_id limit 1;
$$;

create or replace function public.can_volunteer_write_post_content(p_post_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.post_tasks t
    where t.post_id = p_post_id
      and t.task_type in ('design', 'caption')
      and t.assigned_to = auth.uid()
  );
$$;

revoke all on function public.is_active_member(uuid) from public, anon;
revoke all on function public.member_role(uuid) from public, anon;
revoke all on function public.is_staff_in_org(uuid) from public, anon;
revoke all on function public.is_admin_in_org(uuid) from public, anon;
revoke all on function public.is_active_org_member_id(uuid, uuid) from public, anon;
revoke all on function public.post_org_id(uuid) from public, anon;
revoke all on function public.can_volunteer_write_post_content(uuid) from public, anon;

grant execute on function public.is_active_member(uuid) to authenticated;
grant execute on function public.member_role(uuid) to authenticated;
grant execute on function public.is_staff_in_org(uuid) to authenticated;
grant execute on function public.is_admin_in_org(uuid) to authenticated;
grant execute on function public.is_active_org_member_id(uuid, uuid) to authenticated;
grant execute on function public.post_org_id(uuid) to authenticated;
grant execute on function public.can_volunteer_write_post_content(uuid) to authenticated;

-- Prevent volunteers from reassigning tasks/publications or changing immutable columns
create or replace function public.guard_task_volunteer_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
begin
  -- Service role / SQL editor calls have auth.uid() is null
  if auth.uid() is null then
    return new;
  end if;
  v_org_id := public.post_org_id(old.post_id);
  if not public.is_staff_in_org(v_org_id) then
    if new.post_id <> old.post_id
       or new.task_type <> old.task_type
       or new.assigned_to is distinct from old.assigned_to then
      raise exception 'Only staff can reassign or alter task structure.';
    end if;
  end if;
  return new;
end;
$$;

create trigger post_tasks_guard_volunteer_update
  before update on public.post_tasks
  for each row execute function public.guard_task_volunteer_update();

create or replace function public.guard_publication_volunteer_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
begin
  if auth.uid() is null then
    return new;
  end if;
  v_org_id := public.post_org_id(old.post_id);
  if not public.is_staff_in_org(v_org_id) then
    if new.post_id <> old.post_id
       or new.platform <> old.platform
       or new.assigned_to is distinct from old.assigned_to then
      raise exception 'Only staff can reassign or alter platform publishing setup.';
    end if;
  end if;
  return new;
end;
$$;

create trigger platform_publications_guard_volunteer_update
  before update on public.platform_publications
  for each row execute function public.guard_publication_volunteer_update();

-- Prevent self-reactivation on profiles by non-admins
create or replace function public.guard_profile_self_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if new.is_active is distinct from old.is_active then
    if not exists (
      select 1
      from public.memberships m
      where m.user_id = old.id
        and public.is_admin_in_org(m.organization_id)
    ) then
      raise exception 'Only administrators can change account active status.';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_guard_self_update
  before update on public.profiles
  for each row execute function public.guard_profile_self_update();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.content_posts enable row level security;
alter table public.post_tasks enable row level security;
alter table public.post_captions enable row level security;
alter table public.platform_publications enable row level security;
alter table public.post_assets enable row level security;
alter table public.activity_logs enable row level security;

-- organizations
create policy "orgs_select_member" on public.organizations
  for select to authenticated
  using (public.is_active_member(id));

create policy "orgs_update_admin" on public.organizations
  for update to authenticated
  using (public.is_admin_in_org(id))
  with check (public.is_admin_in_org(id));

-- profiles
create policy "profiles_select_org_member" on public.profiles
  for select to authenticated
  using (
    id = auth.uid()
    or exists (
      select 1
      from public.memberships m
      where m.user_id = profiles.id
        and public.is_active_member(m.organization_id)
    )
  );

create policy "profiles_update_self_or_admin" on public.profiles
  for update to authenticated
  using (
    id = auth.uid()
    or exists (
      select 1
      from public.memberships m
      where m.user_id = profiles.id
        and public.is_admin_in_org(m.organization_id)
    )
  )
  with check (
    id = auth.uid()
    or exists (
      select 1
      from public.memberships m
      where m.user_id = profiles.id
        and public.is_admin_in_org(m.organization_id)
    )
  );

-- memberships
create policy "memberships_select_member" on public.memberships
  for select to authenticated
  using (public.is_active_member(organization_id));

create policy "memberships_insert_admin" on public.memberships
  for insert to authenticated
  with check (public.is_admin_in_org(organization_id));

create policy "memberships_update_admin" on public.memberships
  for update to authenticated
  using (public.is_admin_in_org(organization_id))
  with check (public.is_admin_in_org(organization_id));

create policy "memberships_delete_admin" on public.memberships
  for delete to authenticated
  using (public.is_admin_in_org(organization_id));

-- content_posts
create policy "posts_select_member" on public.content_posts
  for select to authenticated
  using (public.is_active_member(organization_id));

create policy "posts_insert_staff" on public.content_posts
  for insert to authenticated
  with check (
    public.is_staff_in_org(organization_id)
    and created_by = auth.uid()
  );

create policy "posts_update_staff" on public.content_posts
  for update to authenticated
  using (public.is_staff_in_org(organization_id))
  with check (public.is_staff_in_org(organization_id));

create policy "posts_delete_admin" on public.content_posts
  for delete to authenticated
  using (public.is_admin_in_org(organization_id));

-- post_tasks
create policy "tasks_select_member" on public.post_tasks
  for select to authenticated
  using (public.is_active_member(public.post_org_id(post_id)));

create policy "tasks_insert_staff" on public.post_tasks
  for insert to authenticated
  with check (
    public.is_staff_in_org(public.post_org_id(post_id))
    and (
      assigned_to is null
      or public.is_active_org_member_id(public.post_org_id(post_id), assigned_to)
    )
  );

create policy "tasks_update_staff_or_assignee" on public.post_tasks
  for update to authenticated
  using (
    public.is_staff_in_org(public.post_org_id(post_id))
    or (
      public.is_active_member(public.post_org_id(post_id))
      and assigned_to = auth.uid()
    )
  )
  with check (
    (
      public.is_staff_in_org(public.post_org_id(post_id))
      and (
        assigned_to is null
        or public.is_active_org_member_id(public.post_org_id(post_id), assigned_to)
      )
    )
    or (
      public.is_active_member(public.post_org_id(post_id))
      and assigned_to = auth.uid()
    )
  );

create policy "tasks_delete_staff" on public.post_tasks
  for delete to authenticated
  using (public.is_staff_in_org(public.post_org_id(post_id)));

-- post_captions
create policy "captions_select_member" on public.post_captions
  for select to authenticated
  using (public.is_active_member(public.post_org_id(post_id)));

create policy "captions_insert_staff_or_writer" on public.post_captions
  for insert to authenticated
  with check (
    updated_by = auth.uid()
    and (
      public.is_staff_in_org(public.post_org_id(post_id))
      or (
        public.is_active_member(public.post_org_id(post_id))
        and public.can_volunteer_write_post_content(post_id)
      )
    )
  );

create policy "captions_update_staff_or_writer" on public.post_captions
  for update to authenticated
  using (
    public.is_staff_in_org(public.post_org_id(post_id))
    or (
      public.is_active_member(public.post_org_id(post_id))
      and public.can_volunteer_write_post_content(post_id)
    )
  )
  with check (
    updated_by = auth.uid()
    and (
      public.is_staff_in_org(public.post_org_id(post_id))
      or (
        public.is_active_member(public.post_org_id(post_id))
        and public.can_volunteer_write_post_content(post_id)
      )
    )
  );

create policy "captions_delete_staff_or_writer" on public.post_captions
  for delete to authenticated
  using (
    public.is_staff_in_org(public.post_org_id(post_id))
    or (
      public.is_active_member(public.post_org_id(post_id))
      and public.can_volunteer_write_post_content(post_id)
    )
  );

-- platform_publications
create policy "pubs_select_member" on public.platform_publications
  for select to authenticated
  using (public.is_active_member(public.post_org_id(post_id)));

create policy "pubs_insert_staff" on public.platform_publications
  for insert to authenticated
  with check (
    public.is_staff_in_org(public.post_org_id(post_id))
    and (
      assigned_to is null
      or public.is_active_org_member_id(public.post_org_id(post_id), assigned_to)
    )
  );

create policy "pubs_update_staff_or_assignee" on public.platform_publications
  for update to authenticated
  using (
    public.is_staff_in_org(public.post_org_id(post_id))
    or (
      public.is_active_member(public.post_org_id(post_id))
      and assigned_to = auth.uid()
    )
  )
  with check (
    (
      public.is_staff_in_org(public.post_org_id(post_id))
      and (
        assigned_to is null
        or public.is_active_org_member_id(public.post_org_id(post_id), assigned_to)
      )
    )
    or (
      public.is_active_member(public.post_org_id(post_id))
      and assigned_to = auth.uid()
    )
  );

create policy "pubs_delete_staff" on public.platform_publications
  for delete to authenticated
  using (public.is_staff_in_org(public.post_org_id(post_id)));

-- post_assets
create policy "assets_select_member" on public.post_assets
  for select to authenticated
  using (public.is_active_member(public.post_org_id(post_id)));

create policy "assets_insert_staff_or_writer" on public.post_assets
  for insert to authenticated
  with check (
    uploaded_by = auth.uid()
    and (
      public.is_staff_in_org(public.post_org_id(post_id))
      or (
        public.is_active_member(public.post_org_id(post_id))
        and public.can_volunteer_write_post_content(post_id)
      )
    )
  );

create policy "assets_delete_staff_or_writer" on public.post_assets
  for delete to authenticated
  using (
    public.is_staff_in_org(public.post_org_id(post_id))
    or (
      public.is_active_member(public.post_org_id(post_id))
      and public.can_volunteer_write_post_content(post_id)
    )
  );

-- activity_logs
create policy "activity_select_member" on public.activity_logs
  for select to authenticated
  using (public.is_active_member(organization_id));

create policy "activity_insert_member" on public.activity_logs
  for insert to authenticated
  with check (
    public.is_active_member(organization_id)
    and actor_id = auth.uid()
  );


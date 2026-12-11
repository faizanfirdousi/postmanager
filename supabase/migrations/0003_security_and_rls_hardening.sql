-- Security & performance hardening per Supabase advisors:
-- 1. Move SECURITY DEFINER RLS/trigger helpers out of exposed `public` schema into `private` schema.
-- 2. Set fixed search_path on all functions.
-- 3. Wrap auth.uid() in (select auth.uid()) in RLS policies for initplan performance.
-- 4. Add covering indexes on remaining foreign key columns.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Recreate public functions with immutable/fixed search_path
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.try_uuid(p_text text)
returns uuid
language plpgsql
immutable
set search_path = public
as $$
begin
  return p_text::uuid;
exception when others then
  return null;
end;
$$;

-- Create private-schema SECURITY DEFINER helpers
create or replace function private.is_active_member(p_org_id uuid)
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
      and m.user_id = (select auth.uid())
      and p.is_active = true
  );
$$;

create or replace function private.member_role(p_org_id uuid)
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
    and m.user_id = (select auth.uid())
    and p.is_active = true
  limit 1;
$$;

create or replace function private.is_staff_in_org(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select private.member_role(p_org_id) in ('admin', 'coordinator');
$$;

create or replace function private.is_admin_in_org(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select private.member_role(p_org_id) = 'admin';
$$;

create or replace function private.is_active_org_member_id(p_org_id uuid, p_user_id uuid)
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

create or replace function private.post_org_id(p_post_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select organization_id from public.content_posts where id = p_post_id limit 1;
$$;

create or replace function private.can_volunteer_write_post_content(p_post_id uuid)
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
      and t.assigned_to = (select auth.uid())
  );
$$;

revoke all on function private.is_active_member(uuid) from public, anon;
revoke all on function private.member_role(uuid) from public, anon;
revoke all on function private.is_staff_in_org(uuid) from public, anon;
revoke all on function private.is_admin_in_org(uuid) from public, anon;
revoke all on function private.is_active_org_member_id(uuid, uuid) from public, anon;
revoke all on function private.post_org_id(uuid) from public, anon;
revoke all on function private.can_volunteer_write_post_content(uuid) from public, anon;

grant execute on function private.is_active_member(uuid) to authenticated;
grant execute on function private.member_role(uuid) to authenticated;
grant execute on function private.is_staff_in_org(uuid) to authenticated;
grant execute on function private.is_admin_in_org(uuid) to authenticated;
grant execute on function private.is_active_org_member_id(uuid, uuid) to authenticated;
grant execute on function private.post_org_id(uuid) to authenticated;
grant execute on function private.can_volunteer_write_post_content(uuid) to authenticated;

-- Move guard triggers into private schema
create or replace function private.guard_task_volunteer_update()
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
  v_org_id := private.post_org_id(old.post_id);
  if not private.is_staff_in_org(v_org_id) then
    if new.post_id <> old.post_id
       or new.task_type <> old.task_type
       or new.assigned_to is distinct from old.assigned_to then
      raise exception 'Only staff can reassign or alter task structure.';
    end if;
  end if;
  return new;
end;
$$;

create or replace function private.guard_publication_volunteer_update()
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
  v_org_id := private.post_org_id(old.post_id);
  if not private.is_staff_in_org(v_org_id) then
    if new.post_id <> old.post_id
       or new.platform <> old.platform
       or new.assigned_to is distinct from old.assigned_to then
      raise exception 'Only staff can reassign or alter platform publishing setup.';
    end if;
  end if;
  return new;
end;
$$;

create or replace function private.guard_profile_self_update()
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
        and private.is_admin_in_org(m.organization_id)
    ) then
      raise exception 'Only administrators can change account active status.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists post_tasks_guard_volunteer_update on public.post_tasks;
create trigger post_tasks_guard_volunteer_update
  before update on public.post_tasks
  for each row execute function private.guard_task_volunteer_update();

drop trigger if exists platform_publications_guard_volunteer_update on public.platform_publications;
create trigger platform_publications_guard_volunteer_update
  before update on public.platform_publications
  for each row execute function private.guard_publication_volunteer_update();

drop trigger if exists profiles_guard_self_update on public.profiles;
create trigger profiles_guard_self_update
  before update on public.profiles
  for each row execute function private.guard_profile_self_update();

-- Recreate RLS policies using private.* helpers and (select auth.uid())
drop policy if exists "orgs_select_member" on public.organizations;
drop policy if exists "orgs_update_admin" on public.organizations;
create policy "orgs_select_member" on public.organizations
  for select to authenticated
  using (private.is_active_member(id));
create policy "orgs_update_admin" on public.organizations
  for update to authenticated
  using (private.is_admin_in_org(id))
  with check (private.is_admin_in_org(id));

drop policy if exists "profiles_select_org_member" on public.profiles;
drop policy if exists "profiles_update_self_or_admin" on public.profiles;
create policy "profiles_select_org_member" on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1
      from public.memberships m
      where m.user_id = profiles.id
        and private.is_active_member(m.organization_id)
    )
  );
create policy "profiles_update_self_or_admin" on public.profiles
  for update to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1
      from public.memberships m
      where m.user_id = profiles.id
        and private.is_admin_in_org(m.organization_id)
    )
  )
  with check (
    id = (select auth.uid())
    or exists (
      select 1
      from public.memberships m
      where m.user_id = profiles.id
        and private.is_admin_in_org(m.organization_id)
    )
  );

drop policy if exists "memberships_select_member" on public.memberships;
drop policy if exists "memberships_insert_admin" on public.memberships;
drop policy if exists "memberships_update_admin" on public.memberships;
drop policy if exists "memberships_delete_admin" on public.memberships;
create policy "memberships_select_member" on public.memberships
  for select to authenticated
  using (private.is_active_member(organization_id));
create policy "memberships_insert_admin" on public.memberships
  for insert to authenticated
  with check (private.is_admin_in_org(organization_id));
create policy "memberships_update_admin" on public.memberships
  for update to authenticated
  using (private.is_admin_in_org(organization_id))
  with check (private.is_admin_in_org(organization_id));
create policy "memberships_delete_admin" on public.memberships
  for delete to authenticated
  using (private.is_admin_in_org(organization_id));

drop policy if exists "posts_select_member" on public.content_posts;
drop policy if exists "posts_insert_staff" on public.content_posts;
drop policy if exists "posts_update_staff" on public.content_posts;
drop policy if exists "posts_delete_admin" on public.content_posts;
create policy "posts_select_member" on public.content_posts
  for select to authenticated
  using (private.is_active_member(organization_id));
create policy "posts_insert_staff" on public.content_posts
  for insert to authenticated
  with check (
    private.is_staff_in_org(organization_id)
    and created_by = (select auth.uid())
  );
create policy "posts_update_staff" on public.content_posts
  for update to authenticated
  using (private.is_staff_in_org(organization_id))
  with check (private.is_staff_in_org(organization_id));
create policy "posts_delete_admin" on public.content_posts
  for delete to authenticated
  using (private.is_admin_in_org(organization_id));

drop policy if exists "tasks_select_member" on public.post_tasks;
drop policy if exists "tasks_insert_staff" on public.post_tasks;
drop policy if exists "tasks_update_staff_or_assignee" on public.post_tasks;
drop policy if exists "tasks_delete_staff" on public.post_tasks;
create policy "tasks_select_member" on public.post_tasks
  for select to authenticated
  using (private.is_active_member(private.post_org_id(post_id)));
create policy "tasks_insert_staff" on public.post_tasks
  for insert to authenticated
  with check (
    private.is_staff_in_org(private.post_org_id(post_id))
    and (
      assigned_to is null
      or private.is_active_org_member_id(private.post_org_id(post_id), assigned_to)
    )
  );
create policy "tasks_update_staff_or_assignee" on public.post_tasks
  for update to authenticated
  using (
    private.is_staff_in_org(private.post_org_id(post_id))
    or (
      private.is_active_member(private.post_org_id(post_id))
      and assigned_to = (select auth.uid())
    )
  )
  with check (
    (
      private.is_staff_in_org(private.post_org_id(post_id))
      and (
        assigned_to is null
        or private.is_active_org_member_id(private.post_org_id(post_id), assigned_to)
      )
    )
    or (
      private.is_active_member(private.post_org_id(post_id))
      and assigned_to = (select auth.uid())
    )
  );
create policy "tasks_delete_staff" on public.post_tasks
  for delete to authenticated
  using (private.is_staff_in_org(private.post_org_id(post_id)));

drop policy if exists "captions_select_member" on public.post_captions;
drop policy if exists "captions_insert_staff_or_writer" on public.post_captions;
drop policy if exists "captions_update_staff_or_writer" on public.post_captions;
drop policy if exists "captions_delete_staff_or_writer" on public.post_captions;
create policy "captions_select_member" on public.post_captions
  for select to authenticated
  using (private.is_active_member(private.post_org_id(post_id)));
create policy "captions_insert_staff_or_writer" on public.post_captions
  for insert to authenticated
  with check (
    updated_by = (select auth.uid())
    and (
      private.is_staff_in_org(private.post_org_id(post_id))
      or (
        private.is_active_member(private.post_org_id(post_id))
        and private.can_volunteer_write_post_content(post_id)
      )
    )
  );
create policy "captions_update_staff_or_writer" on public.post_captions
  for update to authenticated
  using (
    private.is_staff_in_org(private.post_org_id(post_id))
    or (
      private.is_active_member(private.post_org_id(post_id))
      and private.can_volunteer_write_post_content(post_id)
    )
  )
  with check (
    updated_by = (select auth.uid())
    and (
      private.is_staff_in_org(private.post_org_id(post_id))
      or (
        private.is_active_member(private.post_org_id(post_id))
        and private.can_volunteer_write_post_content(post_id)
      )
    )
  );
create policy "captions_delete_staff_or_writer" on public.post_captions
  for delete to authenticated
  using (
    private.is_staff_in_org(private.post_org_id(post_id))
    or (
      private.is_active_member(private.post_org_id(post_id))
      and private.can_volunteer_write_post_content(post_id)
    )
  );

drop policy if exists "pubs_select_member" on public.platform_publications;
drop policy if exists "pubs_insert_staff" on public.platform_publications;
drop policy if exists "pubs_update_staff_or_assignee" on public.platform_publications;
drop policy if exists "pubs_delete_staff" on public.platform_publications;
create policy "pubs_select_member" on public.platform_publications
  for select to authenticated
  using (private.is_active_member(private.post_org_id(post_id)));
create policy "pubs_insert_staff" on public.platform_publications
  for insert to authenticated
  with check (
    private.is_staff_in_org(private.post_org_id(post_id))
    and (
      assigned_to is null
      or private.is_active_org_member_id(private.post_org_id(post_id), assigned_to)
    )
  );
create policy "pubs_update_staff_or_assignee" on public.platform_publications
  for update to authenticated
  using (
    private.is_staff_in_org(private.post_org_id(post_id))
    or (
      private.is_active_member(private.post_org_id(post_id))
      and assigned_to = (select auth.uid())
    )
  )
  with check (
    (
      private.is_staff_in_org(private.post_org_id(post_id))
      and (
        assigned_to is null
        or private.is_active_org_member_id(private.post_org_id(post_id), assigned_to)
      )
    )
    or (
      private.is_active_member(private.post_org_id(post_id))
      and assigned_to = (select auth.uid())
    )
  );
create policy "pubs_delete_staff" on public.platform_publications
  for delete to authenticated
  using (private.is_staff_in_org(private.post_org_id(post_id)));

drop policy if exists "assets_select_member" on public.post_assets;
drop policy if exists "assets_insert_staff_or_writer" on public.post_assets;
drop policy if exists "assets_delete_staff_or_writer" on public.post_assets;
create policy "assets_select_member" on public.post_assets
  for select to authenticated
  using (private.is_active_member(private.post_org_id(post_id)));
create policy "assets_insert_staff_or_writer" on public.post_assets
  for insert to authenticated
  with check (
    uploaded_by = (select auth.uid())
    and (
      private.is_staff_in_org(private.post_org_id(post_id))
      or (
        private.is_active_member(private.post_org_id(post_id))
        and private.can_volunteer_write_post_content(post_id)
      )
    )
  );
create policy "assets_delete_staff_or_writer" on public.post_assets
  for delete to authenticated
  using (
    private.is_staff_in_org(private.post_org_id(post_id))
    or (
      private.is_active_member(private.post_org_id(post_id))
      and private.can_volunteer_write_post_content(post_id)
    )
  );

drop policy if exists "activity_select_member" on public.activity_logs;
drop policy if exists "activity_insert_member" on public.activity_logs;
create policy "activity_select_member" on public.activity_logs
  for select to authenticated
  using (private.is_active_member(organization_id));
create policy "activity_insert_member" on public.activity_logs
  for insert to authenticated
  with check (
    private.is_active_member(organization_id)
    and actor_id = (select auth.uid())
  );

-- Update storage policies to reference private.* helpers
drop policy if exists "post_assets_storage_select" on storage.objects;
drop policy if exists "post_assets_storage_insert" on storage.objects;
drop policy if exists "post_assets_storage_delete" on storage.objects;

create policy "post_assets_storage_select"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'post-assets'
  and public.try_uuid((storage.foldername(name))[1]) is not null
  and private.is_active_member(public.try_uuid((storage.foldername(name))[1]))
);

create policy "post_assets_storage_insert"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'post-assets'
  and public.try_uuid((storage.foldername(name))[1]) is not null
  and public.try_uuid((storage.foldername(name))[2]) is not null
  and (
    private.is_staff_in_org(public.try_uuid((storage.foldername(name))[1]))
    or (
      private.is_active_member(public.try_uuid((storage.foldername(name))[1]))
      and private.can_volunteer_write_post_content(public.try_uuid((storage.foldername(name))[2]))
    )
  )
);

create policy "post_assets_storage_delete"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'post-assets'
  and public.try_uuid((storage.foldername(name))[1]) is not null
  and public.try_uuid((storage.foldername(name))[2]) is not null
  and (
    private.is_staff_in_org(public.try_uuid((storage.foldername(name))[1]))
    or (
      private.is_active_member(public.try_uuid((storage.foldername(name))[1]))
      and private.can_volunteer_write_post_content(public.try_uuid((storage.foldername(name))[2]))
    )
  )
);

-- Drop old public SECURITY DEFINER functions now that nothing references them
drop function if exists public.is_active_member(uuid);
drop function if exists public.member_role(uuid);
drop function if exists public.is_staff_in_org(uuid);
drop function if exists public.is_admin_in_org(uuid);
drop function if exists public.is_active_org_member_id(uuid, uuid);
drop function if exists public.post_org_id(uuid);
drop function if exists public.can_volunteer_write_post_content(uuid);
drop function if exists public.guard_task_volunteer_update();
drop function if exists public.guard_publication_volunteer_update();
drop function if exists public.guard_profile_self_update();

-- Covering indexes for remaining foreign keys
create index if not exists activity_logs_actor_id_idx on public.activity_logs (actor_id);
create index if not exists memberships_user_id_idx on public.memberships (user_id);
create index if not exists post_assets_uploaded_by_idx on public.post_assets (uploaded_by);
create index if not exists post_captions_updated_by_idx on public.post_captions (updated_by);
create index if not exists post_tasks_completed_by_idx on public.post_tasks (completed_by);

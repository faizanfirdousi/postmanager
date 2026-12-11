-- Private Supabase Storage bucket & RLS policies for post assets (PRD §4.7)
-- Object path convention: {organization_id}/{post_id}/{asset_id}-{safe_filename}

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'post-assets',
  'post-assets',
  false,
  10485760,
  array[
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/gif',
    'application/pdf'
  ]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "post_assets_storage_select"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'post-assets'
  and public.try_uuid((storage.foldername(name))[1]) is not null
  and public.is_active_member(public.try_uuid((storage.foldername(name))[1]))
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
    public.is_staff_in_org(public.try_uuid((storage.foldername(name))[1]))
    or (
      public.is_active_member(public.try_uuid((storage.foldername(name))[1]))
      and public.can_volunteer_write_post_content(public.try_uuid((storage.foldername(name))[2]))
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
    public.is_staff_in_org(public.try_uuid((storage.foldername(name))[1]))
    or (
      public.is_active_member(public.try_uuid((storage.foldername(name))[1]))
      and public.can_volunteer_write_post_content(public.try_uuid((storage.foldername(name))[2]))
    )
  )
);


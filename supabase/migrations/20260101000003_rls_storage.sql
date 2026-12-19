-- ============================================================
-- YALLA RIYADA MEDIA - 003 RLS, grants, storage buckets and policies
-- ============================================================

alter table public.profiles          enable row level security;
alter table public.team_members      enable row level security;
alter table public.media_folders     enable row level security;
alter table public.media_files       enable row level security;
alter table public.media_favorites   enable row level security;
alter table public.media_collections enable row level security;
alter table public.collection_files  enable row level security;
alter table public.activity_logs     enable row level security;
alter table public.system_settings   enable row level security;

-- ---------- table grants (RLS below still applies on top) ----------
revoke all on all tables in schema public from anon;
grant usage on schema public to authenticated;

grant select                                   on public.profiles          to authenticated;
grant update (full_name, role, is_active)      on public.profiles          to authenticated;
grant select, insert, update, delete           on public.team_members      to authenticated;
grant select, insert, update, delete           on public.media_folders     to authenticated;
grant select, insert, update, delete           on public.media_files       to authenticated;
grant select, insert, delete                   on public.media_favorites   to authenticated;
grant select, insert, update, delete           on public.media_collections to authenticated;
grant select, insert, delete                   on public.collection_files  to authenticated;
grant select                                   on public.activity_logs     to authenticated;  -- read-only
grant select, insert, update                   on public.system_settings   to authenticated;

-- ---------- profiles ----------
create policy profiles_select on public.profiles for select to authenticated
  using (public.is_member() or id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid()) or public.is_admin())
  with check (id = (select auth.uid()) or public.is_admin());
-- role / is_active / email changes by non-admins are rejected by trigger guard_profile_changes

-- ---------- team_members (admin only) ----------
create policy team_select on public.team_members for select to authenticated using (public.is_admin());
create policy team_insert on public.team_members for insert to authenticated with check (public.is_admin());
create policy team_update on public.team_members for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy team_delete on public.team_members for delete to authenticated using (public.is_admin());

-- ---------- folders ----------
create policy folders_select on public.media_folders for select to authenticated using (public.is_member());
create policy folders_insert on public.media_folders for insert to authenticated
  with check (public.is_editor() and created_by = (select auth.uid()));
create policy folders_update on public.media_folders for update to authenticated
  using (public.is_editor()) with check (public.is_editor());
create policy folders_delete on public.media_folders for delete to authenticated using (public.is_admin());

-- ---------- files ----------
-- members see live files; trashed files are visible to editors/admins only
create policy files_select on public.media_files for select to authenticated
  using (public.is_member() and (deleted_at is null or public.is_editor()));
create policy files_insert on public.media_files for insert to authenticated
  with check (public.is_editor() and uploaded_by = (select auth.uid()) and deleted_at is null);
create policy files_update on public.media_files for update to authenticated
  using (public.is_editor()) with check (public.is_editor());
-- permanent deletion is admin-only (editors can only move to trash)
create policy files_delete on public.media_files for delete to authenticated using (public.is_admin());

-- ---------- favorites (own rows only) ----------
create policy fav_select on public.media_favorites for select to authenticated
  using (user_id = (select auth.uid()) and public.is_member());
create policy fav_insert on public.media_favorites for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_member());
create policy fav_delete on public.media_favorites for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------- collections ----------
create policy coll_select on public.media_collections for select to authenticated using (public.is_member());
create policy coll_insert on public.media_collections for insert to authenticated
  with check (public.is_editor() and created_by = (select auth.uid()));
create policy coll_update on public.media_collections for update to authenticated
  using (public.is_editor()) with check (public.is_editor());
create policy coll_delete on public.media_collections for delete to authenticated using (public.is_admin());

create policy collfiles_select on public.collection_files for select to authenticated using (public.is_member());
create policy collfiles_insert on public.collection_files for insert to authenticated
  with check (public.is_editor() and added_by = (select auth.uid()));
create policy collfiles_delete on public.collection_files for delete to authenticated using (public.is_editor());

-- ---------- activity logs: read-only; admins see all, others see their own ----------
-- No insert/update/delete policies or grants: rows are written only by SECURITY DEFINER triggers/RPC.
create policy logs_select on public.activity_logs for select to authenticated
  using (public.is_admin() or (public.is_member() and user_id = (select auth.uid())));

-- ---------- settings ----------
create policy settings_select on public.system_settings for select to authenticated using (public.is_member());
create policy settings_insert on public.system_settings for insert to authenticated with check (public.is_admin());
create policy settings_update on public.system_settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ============================================================
-- Storage buckets
-- media-public : direct public URLs (website images, logos, thumbnails)
-- media-private: signed URLs only
-- Object paths: media/<images|videos|audio|documents|archives>/<uuid>.<ext>
-- file_size_limit 50 MB matches the assumed Free-plan per-file cap.
-- ============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('media-public',  'media-public',  true,  52428800, array[
    'image/jpeg','image/png','image/webp','image/gif','image/svg+xml','image/avif',
    'video/mp4','video/webm','video/quicktime',
    'audio/mpeg','audio/wav','audio/x-wav','audio/ogg','audio/mp4','audio/x-m4a',
    'application/pdf','text/plain']),
  ('media-private', 'media-private', false, 52428800, array[
    'image/jpeg','image/png','image/webp','image/gif','image/svg+xml','image/avif',
    'video/mp4','video/webm','video/quicktime',
    'audio/mpeg','audio/wav','audio/x-wav','audio/ogg','audio/mp4','audio/x-m4a',
    'application/pdf','text/plain',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/zip','application/x-zip-compressed'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------- storage.objects policies ----------
create policy "media objects: members read" on storage.objects for select to authenticated
  using (bucket_id in ('media-public', 'media-private') and public.is_member());

create policy "media objects: editors upload" on storage.objects for insert to authenticated
  with check (bucket_id in ('media-public', 'media-private')
              and (storage.foldername(name))[1] = 'media'
              and public.is_editor());

create policy "media objects: editors update" on storage.objects for update to authenticated
  using (bucket_id in ('media-public', 'media-private') and public.is_editor())
  with check (bucket_id in ('media-public', 'media-private') and public.is_editor());

-- admins may delete any object; editors only orphans (uploads with no metadata row)
create policy "media objects: delete" on storage.objects for delete to authenticated
  using (bucket_id in ('media-public', 'media-private')
         and (public.is_admin() or (public.is_editor() and public.storage_object_is_orphan(bucket_id, name))));

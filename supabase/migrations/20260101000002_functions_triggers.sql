-- ============================================================
-- YALLA RIYADA MEDIA - 002 functions and triggers
-- ============================================================

-- ---------- generic ----------
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

create trigger trg_profiles_updated     before update on public.profiles          for each row execute function public.set_updated_at();
create trigger trg_team_members_updated before update on public.team_members      for each row execute function public.set_updated_at();
create trigger trg_folders_updated      before update on public.media_folders     for each row execute function public.set_updated_at();
create trigger trg_files_updated        before update on public.media_files       for each row execute function public.set_updated_at();
create trigger trg_collections_updated  before update on public.media_collections for each row execute function public.set_updated_at();
create trigger trg_settings_updated     before update on public.system_settings   for each row execute function public.set_updated_at();

-- ---------- role helpers (used by RLS; SECURITY DEFINER avoids policy recursion) ----------
create function public.app_role() returns public.user_role
language sql stable security definer set search_path = '' as $$
  select p.role from public.profiles p where p.id = (select auth.uid()) and p.is_active
$$;

create function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.app_role() is not null
$$;

create function public.is_editor() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.app_role() in ('ADMIN', 'EDITOR'), false)
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.app_role() = 'ADMIN', false)
$$;

-- ---------- new auth user -> inactive VIEWER profile ----------
-- Roles are NEVER taken from user-editable metadata. An admin (via Edge Function) activates the account.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, role, is_active)
  values (new.id, coalesce(new.email, ''), nullif(new.raw_user_meta_data ->> 'full_name', ''), 'VIEWER', false)
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- logging ----------
create function public.write_log(p_action text, p_entity_type text, p_entity_id uuid, p_file_id uuid, p_meta jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.activity_logs (user_id, action, entity_type, entity_id, file_id, metadata)
  values ((select auth.uid()), p_action, p_entity_type, p_entity_id, p_file_id, coalesce(p_meta, '{}'::jsonb))
$$;

-- ---------- profile guard: nobody can escalate their own privileges ----------
create function public.guard_profile_changes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- end-user requests always carry a uid; SQL editor / service role (Edge Functions) do not
  if (select auth.uid()) is not null and not public.is_admin() then
    if new.role is distinct from old.role
       or new.is_active is distinct from old.is_active
       or new.email is distinct from old.email
       or new.id is distinct from old.id then
      raise exception 'Not allowed to change role, status or email' using errcode = '42501';
    end if;
  end if;

  -- the system must always keep at least one active admin
  if old.role = 'ADMIN' and old.is_active and (new.role <> 'ADMIN' or not new.is_active) then
    if not exists (select 1 from public.profiles where role = 'ADMIN' and is_active and id <> old.id) then
      raise exception 'Cannot remove the last active admin' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;

create trigger trg_profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_changes();

create function public.log_profile_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.role is distinct from old.role then
    perform public.write_log('role_change', 'profile', new.id, null,
      jsonb_build_object('email', new.email, 'from', old.role, 'to', new.role));
  end if;
  if new.is_active is distinct from old.is_active then
    perform public.write_log('account_status_change', 'profile', new.id, null,
      jsonb_build_object('email', new.email, 'is_active', new.is_active));
  end if;
  return new;
end $$;

create trigger trg_profiles_log after update on public.profiles
  for each row execute function public.log_profile_change();

create function public.log_team_invite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.write_log('team_invite', 'team_member', new.id, null,
    jsonb_build_object('email', new.email, 'role', new.role));
  return new;
end $$;

create trigger trg_team_invite_log after insert on public.team_members
  for each row execute function public.log_team_invite();

create function public.log_setting_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.write_log('settings_change', 'setting', null, null,
    jsonb_build_object('key', new.key, 'from', case when tg_op = 'UPDATE' then old.value end, 'to', new.value));
  return new;
end $$;

create trigger trg_settings_log after insert or update on public.system_settings
  for each row execute function public.log_setting_change();

-- ---------- media_files: immutability, quota, logging ----------
create function public.guard_media_files() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null then
    if new.storage_bucket is distinct from old.storage_bucket
       or new.storage_path is distinct from old.storage_path
       or new.uploaded_by  is distinct from old.uploaded_by
       or new.size_bytes   is distinct from old.size_bytes
       or new.checksum     is distinct from old.checksum
       or new.visibility   is distinct from old.visibility
       or new.kind         is distinct from old.kind
       or new.mime_type    is distinct from old.mime_type
       or new.original_name is distinct from old.original_name then
      raise exception 'Immutable file columns cannot be changed' using errcode = '42501';
    end if;
  end if;
  if new.deleted_at is not null and old.deleted_at is null then
    new.deleted_by := (select auth.uid());
  elsif new.deleted_at is null then
    new.deleted_by := null;
  end if;
  return new;
end $$;

create trigger trg_files_guard before update on public.media_files
  for each row execute function public.guard_media_files();

create function public.enforce_quota() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_quota bigint; v_max bigint; v_used bigint;
begin
  select (value #>> '{}')::bigint into v_quota from public.system_settings where key = 'storage_quota_bytes';
  select (value #>> '{}')::bigint into v_max   from public.system_settings where key = 'max_file_size_bytes';

  if v_max is not null and new.size_bytes > v_max then
    raise exception 'FILE_TOO_LARGE' using errcode = '54000';
  end if;

  select coalesce(sum(size_bytes), 0) into v_used from public.media_files;
  if v_quota is not null and v_used + new.size_bytes > v_quota then
    raise exception 'STORAGE_QUOTA_EXCEEDED' using errcode = '54000';
  end if;
  return new;
end $$;

create trigger trg_files_quota before insert on public.media_files
  for each row execute function public.enforce_quota();

create function public.log_media_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform public.write_log('upload', 'file', new.id, new.id,
      jsonb_build_object('name', new.name, 'size', new.size_bytes, 'kind', new.kind, 'visibility', new.visibility));
  elsif tg_op = 'UPDATE' then
    if old.deleted_at is null and new.deleted_at is not null then
      perform public.write_log('trash', 'file', new.id, new.id, jsonb_build_object('name', new.name));
    elsif old.deleted_at is not null and new.deleted_at is null then
      perform public.write_log('restore', 'file', new.id, new.id, jsonb_build_object('name', new.name));
    else
      if new.name is distinct from old.name then
        perform public.write_log('rename', 'file', new.id, new.id,
          jsonb_build_object('from', old.name, 'to', new.name));
      end if;
      if new.folder_id is distinct from old.folder_id then
        perform public.write_log('move', 'file', new.id, new.id,
          jsonb_build_object('name', new.name, 'from_folder', old.folder_id, 'to_folder', new.folder_id));
      end if;
    end if;
  elsif tg_op = 'DELETE' then
    perform public.write_log('delete_permanent', 'file', old.id, null,
      jsonb_build_object('name', old.name, 'path', old.storage_path, 'size', old.size_bytes));
    return old;
  end if;
  return new;
end $$;

create trigger trg_files_log after insert or update or delete on public.media_files
  for each row execute function public.log_media_change();

-- ---------- RPCs ----------
create function public.log_login() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member() then raise exception 'forbidden' using errcode = '42501'; end if;
  perform public.write_log('login', 'session', null, null, '{}'::jsonb);
end $$;

create function public.get_storage_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_member() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'files_count',   (select count(*) from public.media_files where deleted_at is null),
    'files_bytes',   (select coalesce(sum(size_bytes), 0) from public.media_files where deleted_at is null),
    'trash_count',   (select count(*) from public.media_files where deleted_at is not null),
    'trash_bytes',   (select coalesce(sum(size_bytes), 0) from public.media_files where deleted_at is not null),
    'by_kind', coalesce((
        select jsonb_object_agg(k.kind, jsonb_build_object('count', k.c, 'bytes', k.b))
        from (select kind::text as kind, count(*) as c, coalesce(sum(size_bytes), 0) as b
              from public.media_files where deleted_at is null group by kind) k), '{}'::jsonb),
    'storage_objects_bytes', (select coalesce(sum((metadata ->> 'size')::bigint), 0)
                              from storage.objects where bucket_id in ('media-public', 'media-private')),
    'db_bytes',              pg_database_size(current_database()),
    'storage_quota_bytes',   (select (value #>> '{}')::bigint from public.system_settings where key = 'storage_quota_bytes'),
    'db_quota_bytes',        (select (value #>> '{}')::bigint from public.system_settings where key = 'db_quota_bytes'),
    'warn_percent',          (select (value #>> '{}')::int    from public.system_settings where key = 'quota_warn_percent')
  );
end $$;

-- storage objects that have no metadata row yet (failed/rejected uploads) may be cleaned up by editors
create function public.storage_object_is_orphan(p_bucket text, p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.media_files f where f.storage_bucket = p_bucket and f.storage_path = p_path
  )
$$;

-- ---------- function privileges (no anonymous access) ----------
revoke all on function public.app_role(), public.is_member(), public.is_editor(), public.is_admin(),
  public.log_login(), public.get_storage_stats(), public.storage_object_is_orphan(text, text)
  from public, anon;
grant execute on function public.app_role(), public.is_member(), public.is_editor(), public.is_admin(),
  public.log_login(), public.get_storage_stats(), public.storage_object_is_orphan(text, text)
  to authenticated;

revoke all on function public.write_log(text, text, uuid, uuid, jsonb), public.handle_new_user(),
  public.guard_profile_changes(), public.log_profile_change(), public.log_team_invite(),
  public.log_setting_change(), public.guard_media_files(), public.enforce_quota(),
  public.log_media_change(), public.set_updated_at()
  from public, anon, authenticated;

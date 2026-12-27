-- Any active team member can create share links; edit/delete only their own (admins: all).
drop policy if exists share_staff_read on public.share_links;
drop policy if exists share_member_read on public.share_links;
create policy share_member_read on public.share_links for select to authenticated
  using (public.yr_role() is not null);

create or replace function public.yr_create_share_link(
  p_file_id uuid, p_title text default null, p_password text default null,
  p_expires_at timestamptz default null, p_max_views integer default null,
  p_allow_download boolean default false, p_show_logo boolean default true
) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v_slug text; v_id uuid; v_try int := 0; v_pw text := nullif(p_password, '');
begin
  if public.yr_role() is null then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if not exists (select 1 from public.media_files where id = p_file_id and deleted_at is null) then
    raise exception 'FILE_NOT_FOUND';
  end if;
  if v_pw is not null and char_length(v_pw) < 4 then raise exception 'PASSWORD_TOO_SHORT'; end if;
  if p_max_views is not null and p_max_views < 1 then raise exception 'BAD_MAX_VIEWS'; end if;
  loop
    v_slug := substr(translate(encode(gen_random_bytes(9), 'base64'), '+/=', 'xyz'), 1, 10);
    begin
      insert into public.share_links (slug, file_id, title, password_hash, expires_at, max_views, allow_download, show_logo)
      values (v_slug, p_file_id, nullif(trim(p_title), ''),
              case when v_pw is null then null else crypt(v_pw, gen_salt('bf')) end,
              p_expires_at, p_max_views, coalesce(p_allow_download, false), coalesce(p_show_logo, true))
      returning id into v_id;
      exit;
    exception when unique_violation then
      v_try := v_try + 1;
      if v_try > 5 then raise; end if;
    end;
  end loop;
  return json_build_object('id', v_id, 'slug', v_slug);
end $$;

create or replace function public.yr_update_share_link(
  p_id uuid, p_patch jsonb, p_password text default null, p_clear_password boolean default false
) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare l public.share_links; v_pw text := nullif(p_password, '');
begin
  if public.yr_role() is null then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  select * into l from public.share_links where id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if public.yr_role() <> 'ADMIN' and l.created_by is distinct from auth.uid() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if v_pw is not null and char_length(v_pw) < 4 then raise exception 'PASSWORD_TOO_SHORT'; end if;

  update public.share_links set
    title          = case when p_patch ? 'title' then nullif(trim(p_patch->>'title'), '') else title end,
    expires_at     = case when p_patch ? 'expires_at' then (p_patch->>'expires_at')::timestamptz else expires_at end,
    max_views      = case when p_patch ? 'max_views' then (p_patch->>'max_views')::integer else max_views end,
    allow_download = case when p_patch ? 'allow_download' then (p_patch->>'allow_download')::boolean else allow_download end,
    show_logo      = case when p_patch ? 'show_logo' then (p_patch->>'show_logo')::boolean else show_logo end,
    is_active      = case when p_patch ? 'is_active' then (p_patch->>'is_active')::boolean else is_active end,
    view_count     = case when coalesce((p_patch->>'reset_views')::boolean, false) then 0 else view_count end,
    password_hash  = case when p_clear_password then null
                          when v_pw is not null then crypt(v_pw, gen_salt('bf'))
                          else password_hash end
  where id = p_id;
end $$;

create or replace function public.yr_delete_share_link(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare l public.share_links;
begin
  if public.yr_role() is null then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  select * into l from public.share_links where id = p_id;
  if not found then return; end if;
  if public.yr_role() <> 'ADMIN' and l.created_by is distinct from auth.uid() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  delete from public.share_links where id = p_id;
end $$;

-- new uploads default to public (direct links work out of the box)
update public.system_settings set value = '"public"' where key = 'default_visibility';

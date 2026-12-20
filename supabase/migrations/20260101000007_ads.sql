-- Pre-roll ads for videos and live streams
create table if not exists public.ads (
  id            uuid primary key default gen_random_uuid(),
  label         text not null check (char_length(label) between 1 and 120),
  kind          text not null check (kind in ('video', 'image')),
  file_id       uuid references public.media_files(id) on delete set null,
  external_url  text check (external_url is null or (external_url ~* '^https://' and char_length(external_url) <= 1000)),
  click_url     text check (click_url is null or (click_url ~* '^https?://' and char_length(click_url) <= 1000)),
  skip_after    smallint check (skip_after is null or skip_after between 0 and 60) default 5,  -- null = cannot be skipped
  image_seconds smallint not null default 6 check (image_seconds between 2 and 60),
  scope         text not null default 'both' check (scope in ('video', 'live', 'both')),
  is_default    boolean not null default false,
  is_active     boolean not null default true,
  created_by    uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  check (file_id is not null or external_url is not null)
);

alter table public.ads enable row level security;
drop policy if exists ads_staff_all on public.ads;
create policy ads_staff_all on public.ads for all to authenticated
  using (coalesce(public.yr_role(), '') in ('ADMIN', 'EDITOR'))
  with check (coalesce(public.yr_role(), '') in ('ADMIN', 'EDITOR'));
revoke all on public.ads from anon;
grant select, insert, update, delete on public.ads to authenticated;

alter table public.share_links add column if not exists ad_id uuid references public.ads(id) on delete set null;
alter table public.share_links add column if not exists ad_off boolean not null default false;
alter table public.live_streams add column if not exists ad_id uuid references public.ads(id) on delete set null;
alter table public.live_streams add column if not exists ad_off boolean not null default false;
grant select (ad_id, ad_off) on public.share_links to authenticated;

create or replace function public.yr_set_share_ad(p_id uuid, p_ad_id uuid, p_ad_off boolean) returns void
language plpgsql security definer set search_path = public as $$
declare l public.share_links;
begin
  if public.yr_role() is null then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  select * into l from public.share_links where id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if public.yr_role() <> 'ADMIN' and l.created_by is distinct from auth.uid() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  update public.share_links set ad_id = p_ad_id, ad_off = coalesce(p_ad_off, false) where id = p_id;
end $$;
revoke all on function public.yr_set_share_ad(uuid, uuid, boolean) from public, anon;
grant execute on function public.yr_set_share_ad(uuid, uuid, boolean) to authenticated;

-- YALLA RIYADA MEDIA: Player Shield
-- Adds a managed wrapper URL for external players. The public page embeds the
-- original source in a sandboxed iframe; it does not proxy or rewrite media.
create table if not exists public.player_shields (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-zA-Z0-9_-]{8,32}$'),
  title text not null default 'مشغل محمي' check (char_length(title) between 1 and 100),
  source_url text not null check (source_url ~* '^https?://'),
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists player_shields_created_idx
  on public.player_shields (created_at desc);

alter table public.player_shields enable row level security;

revoke all on public.player_shields from anon;
revoke all on public.player_shields from authenticated;
grant select on public.player_shields to anon, authenticated;
grant insert, update, delete on public.player_shields to authenticated;

drop policy if exists player_shields_public_read on public.player_shields;
create policy player_shields_public_read on public.player_shields
  for select to anon, authenticated using (is_active = true);

drop policy if exists player_shields_staff_read on public.player_shields;
create policy player_shields_staff_read on public.player_shields
  for select to authenticated using (public.is_editor());

drop policy if exists player_shields_staff_insert on public.player_shields;
create policy player_shields_staff_insert on public.player_shields
  for insert to authenticated with check (public.is_editor() and created_by = (select auth.uid()));

drop policy if exists player_shields_staff_update on public.player_shields;
create policy player_shields_staff_update on public.player_shields
  for update to authenticated using (public.is_editor()) with check (public.is_editor());

drop policy if exists player_shields_staff_delete on public.player_shields;
create policy player_shields_staff_delete on public.player_shields
  for delete to authenticated using (public.is_editor());

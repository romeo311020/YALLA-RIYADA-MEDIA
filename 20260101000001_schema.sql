-- ============================================================
-- YALLA RIYADA MEDIA - 001 schema
-- Run order: 001 -> 002 -> 003 (SQL Editor, one file at a time)
-- ============================================================

create extension if not exists pg_trgm with schema extensions;

create type public.user_role as enum ('ADMIN', 'EDITOR', 'VIEWER');
create type public.media_kind as enum ('image', 'video', 'audio', 'document', 'archive');
create type public.media_visibility as enum ('public', 'private');
create type public.invite_status as enum ('invited', 'active', 'disabled');

-- ---------- profiles (1:1 with auth.users) ----------
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  full_name   text,
  role        public.user_role not null default 'VIEWER',
  -- accounts are inactive until an admin activates them (no self-service access)
  is_active   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index profiles_email_key on public.profiles (lower(email));

-- ---------- team_members (invitation records) ----------
create table public.team_members (
  id          uuid primary key default gen_random_uuid(),
  email       text not null,
  role        public.user_role not null default 'VIEWER',
  status      public.invite_status not null default 'invited',
  user_id     uuid references public.profiles(id) on delete set null,
  invited_by  uuid references public.profiles(id) on delete set null,
  invited_at  timestamptz not null default now(),
  accepted_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index team_members_email_key on public.team_members (lower(email));
create index team_members_user_idx on public.team_members (user_id);

-- ---------- media_folders ----------
create table public.media_folders (
  id          uuid primary key default gen_random_uuid(),
  parent_id   uuid references public.media_folders(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 120 and name !~ '[/\\]'),
  created_by  uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index media_folders_unique_name
  on public.media_folders (coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(name));
create index media_folders_parent_idx on public.media_folders (parent_id);

-- ---------- media_files ----------
create table public.media_files (
  id               uuid primary key default gen_random_uuid(),
  folder_id        uuid references public.media_folders(id) on delete set null,
  name             text not null check (char_length(name) between 1 and 255 and name !~ '[/\\]'),
  original_name    text not null,
  storage_bucket   text not null check (storage_bucket in ('media-public', 'media-private')),
  storage_path     text not null,
  kind             public.media_kind not null,
  mime_type        text not null,
  size_bytes       bigint not null check (size_bytes >= 0),
  visibility       public.media_visibility not null,
  width            integer check (width > 0),
  height           integer check (height > 0),
  duration_seconds numeric(10,2) check (duration_seconds >= 0),
  checksum         text,                       -- SHA-256 hex, used for duplicate detection
  metadata         jsonb not null default '{}'::jsonb,
  uploaded_by      uuid references public.profiles(id) on delete set null default auth.uid(),
  deleted_at       timestamptz,                -- soft delete (trash)
  deleted_by       uuid references public.profiles(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (storage_bucket, storage_path),
  check ((visibility = 'public') = (storage_bucket = 'media-public'))
);
create index media_files_folder_idx   on public.media_files (folder_id);
create index media_files_kind_idx     on public.media_files (kind);
create index media_files_created_idx  on public.media_files (created_at desc);
create index media_files_deleted_idx  on public.media_files (deleted_at);
create index media_files_uploader_idx on public.media_files (uploaded_by);
create index media_files_checksum_idx on public.media_files (checksum) where checksum is not null;
create index media_files_name_trgm    on public.media_files using gin (lower(name) extensions.gin_trgm_ops);

-- ---------- favorites (per user) ----------
create table public.media_favorites (
  user_id    uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  file_id    uuid not null references public.media_files(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, file_id)
);

-- ---------- collections ----------
create table public.media_collections (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 120),
  description text,
  created_by  uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.collection_files (
  collection_id uuid not null references public.media_collections(id) on delete cascade,
  file_id       uuid not null references public.media_files(id) on delete cascade,
  added_by      uuid references public.profiles(id) on delete set null default auth.uid(),
  added_at      timestamptz not null default now(),
  primary key (collection_id, file_id)
);
create index collection_files_file_idx on public.collection_files (file_id);

-- ---------- activity_logs (append-only, written by triggers/RPC only) ----------
create table public.activity_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.profiles(id) on delete set null,
  action      text not null,
  entity_type text,
  entity_id   uuid,
  file_id     uuid references public.media_files(id) on delete set null,
  metadata    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index activity_logs_created_idx on public.activity_logs (created_at desc);
create index activity_logs_user_idx    on public.activity_logs (user_id);
create index activity_logs_file_idx    on public.activity_logs (file_id);

-- ---------- system_settings ----------
create table public.system_settings (
  key        text primary key,
  value      jsonb not null,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- Defaults. Free-tier figures are assumptions: confirm them in your Supabase dashboard
-- (Project Settings -> Usage) and edit these values from the Settings page if they differ.
insert into public.system_settings (key, value) values
  ('platform_name',        '"YALLA RIYADA MEDIA"'),
  ('default_language',     '"ar"'),
  ('default_visibility',   '"private"'),
  ('max_file_size_bytes',  '52428800'),          -- 50 MB
  ('allowed_extensions',   '["jpg","jpeg","png","webp","gif","svg","avif","mp4","webm","mov","mp3","wav","ogg","m4a","pdf","docx","xlsx","pptx","txt","zip"]'),
  ('storage_quota_bytes',  '1073741824'),        -- 1 GB
  ('db_quota_bytes',       '524288000'),         -- 500 MB
  ('quota_warn_percent',   '80'),
  ('trash_auto_purge',     'false')              -- user files are never deleted automatically
on conflict (key) do nothing;

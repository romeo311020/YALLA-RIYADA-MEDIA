-- Optional artwork shown before playback in the YR branded player.
alter table public.live_streams
  add column if not exists poster_url text;

alter table public.live_streams
  drop constraint if exists live_streams_poster_url_check;

alter table public.live_streams
  add constraint live_streams_poster_url_check
  check (poster_url is null or (poster_url ~* '^https://' and length(poster_url) <= 2000));

-- Allow "iframe" (external player page) as a live stream source
alter table public.live_streams drop constraint if exists live_streams_source_type_check;
alter table public.live_streams
  add constraint live_streams_source_type_check check (source_type in ('hls', 'youtube', 'iframe'));

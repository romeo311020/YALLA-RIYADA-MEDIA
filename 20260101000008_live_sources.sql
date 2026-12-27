-- Add direct video files (mp4/webm) as a live source type
alter table public.live_streams drop constraint if exists live_streams_source_type_check;
alter table public.live_streams
  add constraint live_streams_source_type_check check (source_type in ('hls', 'file', 'youtube', 'iframe'));

-- Free logo position (percent of the picture), editable text for the strip under the player, popup blocking per stream
alter table public.brand_settings add column if not exists logo_x numeric(5,2) check (logo_x between 0 and 100);
alter table public.brand_settings add column if not exists logo_y numeric(5,2) check (logo_y between 0 and 100);
alter table public.brand_settings add column if not exists bar_text text check (bar_text is null or char_length(bar_text) <= 80);
update public.brand_settings set bar_text = 'بث مباشر الآن عبر يلا رياضة' where id = 1 and bar_text is null;
alter table public.live_streams add column if not exists block_popups boolean not null default true;

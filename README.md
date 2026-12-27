# YALLA RIYADA MEDIA

Zero-cost media hosting platform (React + Vite + TypeScript + Tailwind + Supabase Free + Vercel Hobby).

## Run locally
1. `npm install`
2. Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. `npm run dev`

## Fonts
Local only, in `public/fonts/` (SIL OFL licenses included).
- IBM Plex Sans Arabic 400/500/600/700: UI and body text
- Cairo 600/700/800: brand, titles, large numbers

## Status
- [x] Phase 1: font inspection
- [x] Phase 2 (part 1): scaffold, design tokens, RTL/LTR, login form, protected routing
- [x] Phase 3: schema, triggers, RLS, storage buckets (SQL written, run in Supabase)
- [x] Phase 4: upload center (validation, queue, resumable upload) + real dashboard stats
- [x] Phase 5: media library, share links (password / expiry / view limit / revoke), branded player, live streams, player logo
- [ ] Phase 6+: team, activity page, trash, integration

## Database setup (Phase 3)
Run in Supabase -> SQL Editor, in this order, one file at a time:
1. `supabase/migrations/20260101000001_schema.sql`
2. `supabase/migrations/20260101000002_functions_triggers.sql`
3. `supabase/migrations/20260101000003_rls_storage.sql`
4. Create the first user (Authentication -> Users -> Add user), then run `supabase/policies/bootstrap_first_admin.sql`.

Also: Authentication -> Sign In / Providers -> turn OFF "Allow new users to sign up".
Security model: new accounts are inactive viewers until an admin activates them; roles never come from user metadata.

## Phase 5 setup (share links, player, live)
1. Supabase -> SQL Editor: run `supabase/migrations/20260101000004_share_links_live_brand.sql`.
2. Supabase -> Edge Functions -> create function `share-resolve`, paste `supabase/functions/share-resolve/index.ts`, Deploy.
3. `npm install` (adds hls.js), then deploy to Vercel.
4. Vercel needs an SPA rewrite so `/s/xxxx` works on refresh: `vercel.json` -> `{"rewrites":[{"source":"/(.*)","destination":"/index.html"}]}` (skip if you already have it).
5. Admin -> Player brand: pick/upload your logo, position, opacity, colour.

Routes: `/s/:slug` (file), `/live/:slug` (stream), `/embed/s/:slug` and `/embed/live/:slug` (iframe, no page chrome).

Live: encode with OBS to any service that gives an HLS (.m3u8) URL over https with CORS enabled, or use a YouTube live URL.
Supabase/Vercel cannot ingest RTMP themselves.

## Phase 5b: share links via Vercel function + external player streams
1. Supabase -> SQL Editor: run `supabase/migrations/20260101000005_live_iframe.sql`.
2. Vercel -> Project -> Settings -> Environment Variables: add `SUPABASE_SERVICE_ROLE_KEY` (the Supabase *secret / service_role* key).
   Server-side only: do NOT prefix it with VITE_. Then Redeploy.
3. Share links now resolve through `api/share-resolve.ts` (Vercel). The old Edge Function in `supabase/functions/share-resolve` is no longer used.

## Phase 5c: one-click permanent links, direct URLs, member sharing
1. Supabase SQL Editor: run `supabase/migrations/20260101000006_members_share.sql`.
2. `api/make-public.ts` (Vercel) converts private files to the public bucket. It needs the same `SUPABASE_SERVICE_ROLE_KEY` env var.

## Phase 6: ads, domain links, new design
1. SQL Editor: run `supabase/migrations/20260101000007_ads.sql`.
2. Public files are now served from your own domain: `/media/...` is proxied to storage by `vercel.json`.
3. `api/live-resolve.ts` serves live stream pages (+ ads); `api/share-resolve.ts` serves share links (+ ads). Both use `SUPABASE_SERVICE_ROLE_KEY`.
4. Ads page (`/ads`): create image/video ads, attach one to a link or stream, or make one the default.

## Phase 6b: any stream, one frame
Sources: HLS (.m3u8) and direct video (.mp4/.webm) use our own player. YouTube, Vimeo and other player pages show their picture inside our frame (logo bar, LIVE tag, fullscreen, pre-roll ad). Run `supabase/migrations/20260101000008_live_sources.sql`.

## Phase 6d: multiple servers per live stream
Run `supabase/migrations/20260101000009_live_servers.sql`. Each stream can have extra servers; the public page shows them as buttons under one shared frame/logo, and the ad plays once.

## Phase 6f: free logo position, branded strip, popup blocking
Run `supabase/migrations/20260101000010_logo_bar_popups.sql`. Brand page: drag the logo anywhere in the preview, edit the strip text. Streams: per-stream option to block popups/redirects from external pages.

## Phase 7: terminal theme + phone layout
New dark/green terminal look (typed page titles, grid backdrop), bottom tab bar on phones with a "More" sheet, bottom-sheet dialogs, edge-to-edge live stage on phones, reload/copy/share buttons and scrollable server tabs on the live page. No SQL needed.

## Live player upgrade (Phase 7b)
1. Run `supabase/migrations/20260101000011_live_poster.sql` in Supabase SQL Editor.
2. Deploy the updated Vercel project.
3. In Streams, optionally add a public HTTPS poster image URL for the stream. HLS and direct MP4/WebM use the YR player and display the poster before playback; external iframe providers retain their own internal controls.
4. Brand logo position, size and opacity remain controlled from Player Brand settings.

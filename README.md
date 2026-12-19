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
- [ ] Phase 5+: media library, team, activity page, settings, integration

## Database setup (Phase 3)
Run in Supabase -> SQL Editor, in this order, one file at a time:
1. `supabase/migrations/20260101000001_schema.sql`
2. `supabase/migrations/20260101000002_functions_triggers.sql`
3. `supabase/migrations/20260101000003_rls_storage.sql`
4. Create the first user (Authentication -> Users -> Add user), then run `supabase/policies/bootstrap_first_admin.sql`.

Also: Authentication -> Sign In / Providers -> turn OFF "Allow new users to sign up".
Security model: new accounts are inactive viewers until an admin activates them; roles never come from user metadata.

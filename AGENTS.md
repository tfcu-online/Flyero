# AGENTS.md

Project memory for AI agents working in this repo.

## Commands

- `npm run dev` — Vite dev server
- `npm run build` — production build to `dist/`
- `npm run typecheck` — `tsc --noEmit -p tsconfig.app.json`
- `npm run lint` — ESLint
- `npm run preview:cf` — build and serve `dist/` through Wrangler (verifies Cloudflare asset routing)
- `npm run deploy` — build and `wrangler deploy`

Build and typecheck both pass on a clean checkout. There is no test suite.

## Conventions

- Import project modules with the `@/` alias (`@/components/Foo`), not deep relative paths.
- Styling is Tailwind plus classes defined in `src/index.css`; there is no component library.
- Icons come from `lucide-react` only. Do not add UI or icon packages.
- Design intent is production quality, not a generic starter look.

## Architecture

- `src/App.tsx` holds the shell, landing page, search, results, and the admin centre. Navigation is
  React state, not a router, so there are no routes to register.
- `src/components/` — `CheckoutFlow`, `AccountScreens` (auth, trips, alerts), `TravelDocuments`
  (e-ticket and boarding pass as PDF via jsPDF/html2canvas, plus QR codes), `AirlineLogo`.
- `src/lib/supabase.ts` — client plus `isSupabaseConfigured`, which `src/main.tsx` uses to show a
  setup notice when the env vars are missing.
- `src/lib/liveFlights.ts` — calls the `opensky-live` edge function.
- `supabase/migrations/` and `supabase/functions/` — database schema and edge functions.

## Environment

`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are inlined at build time. On Cloudflare they must
be set as build variables, not runtime vars.

## Hosting

Cloudflare Workers static assets, configured by `wrangler.jsonc` (`assets.directory: ./dist`,
`not_found_handling: single-page-application`). Pushes to the production branch deploy through
Workers Builds.

## Known gaps

- The main JS chunk is about 970 kB minified; code splitting is the obvious next win.
- No payment provider is wired up (Stripe was suggested), no interactive seat map, no help centre.

## Homepage design source

The approved UI lives in `Flight-Ticket-Simulator-files.zip` at the repo root. It holds full-page
screenshots (light and dark variants of the same design) plus `generated-image-1794155954159.png`,
the Flyero "F" mark. That mark is cropped to `public/flyero-mark.png` (plus favicon and
apple-touch-icon variants) and used in the header, footer and `<head>`.

There are no standalone destination photos in the zip, so deal-card imagery comes from Pexels URLs
in `src/lib/routes.ts` and airline logos from `pics.avs.io` (`200/200` for small badges, `240/90`
wide wordmarks for the airline strip via `AirlineLogo wide`).

Homepage sections in order: hero + search card, featured deals, airline logo strip, five-step
process, CTA banner, footer. Desktop keeps the search bar as one row under the hero copy; mobile
stacks it and turns the nav into a right-hand drawer.

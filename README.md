# Flyero

Flight booking web app: search flights, book trips, check in, manage bookings, and run the
operations centre. Built with Vite + React + TypeScript + Tailwind, backed by Supabase.

The project started life in Bolt and now lives on GitHub and deploys to Cloudflare Workers.

## Stack

- **Frontend** — Vite 7, React 18, TypeScript, Tailwind CSS, `lucide-react` icons
- **Backend** — Supabase (Postgres + row level security, auth, edge functions)
- **Hosting** — Cloudflare Workers static assets

## Local development

```bash
npm install
cp .env.example .env   # then fill in your Supabase values
npm run dev
```

The app renders a setup notice instead of the site until both Supabase variables are present.

## Environment variables

| Variable | Required | Notes |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | yes | Supabase dashboard → Project Settings → API |
| `VITE_SUPABASE_ANON_KEY` | yes | Safe to expose in the browser; access is governed by RLS |

Both are **build-time** values: Vite inlines them into the bundle, so changing them requires a
rebuild or a new deploy.

## Deploying to Cloudflare

`wrangler.jsonc` publishes `./dist` as static assets and serves `index.html` for any unmatched
route, which is what a single page app needs.

### Option A — Git integration (recommended)

Connect the repo once and every push deploys automatically:

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Workers** → **Connect to Git**
2. Choose `tfcu-online/Flyero`
3. Build command: `npm run build`
4. Deploy command: `npx wrangler deploy`
5. Under **Build** → **Variables and secrets**, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
6. Deploy

After that, pushes to the production branch go live and other branches get preview URLs.

### Option B — Deploy from this machine

```bash
export CLOUDFLARE_API_TOKEN=...   # token with the "Edit Cloudflare Workers" permission
npm run deploy                    # builds, then wrangler deploy
```

`npm run preview:cf` builds and serves the output through Wrangler locally so you can check the
real asset routing before deploying.

## Supabase backend

- `supabase/migrations/` — schema history, including flights, bookings, price alerts, and accounts
- `supabase/functions/` — edge functions (`serpapi-flights`, `opensky-live`, `ensure-flight`,
  `check-price-alerts`, `send-booking-email`)

If you keep using the Supabase project that Bolt provisioned, you only need its URL and anon key.
To stand up a fresh project instead:

```bash
supabase link --project-ref <project-ref>
supabase db push
supabase functions deploy
```

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the built output with Vite |
| `npm run preview:cf` | Build and serve through Wrangler (matches Cloudflare routing) |
| `npm run deploy` | Build and deploy to Cloudflare |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |

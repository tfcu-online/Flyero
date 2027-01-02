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

Homepage sections in order: hero + search card, featured deals, more to explore (`#destinations`,
"Routes worth taking" with the red destination count), airline logo strip, five-step
process, CTA banner, footer. Desktop keeps the search bar as one row under the hero copy; mobile
stacks it and turns the nav into a right-hand drawer.

## Accounts, verification and support chat

- `src/components/AccountScreens.tsx` `AuthScreen` handles both modes in one component. Sign-up
  signs the traveller straight in (email confirmation is off), so the same email and password work
  on the sign-in form. A failed sign-in shows a "contact support" message rather than a reset link.
- `src/components/VerifyPage.tsx` is the `/verify` route: a reference search box plus a QR scanner
  (`getUserMedia` + `BarcodeDetector`, with a manual-entry fallback when the browser lacks it).
  Lookups call the `verify_ticket(reference)` RPC.
- Demo booking `FYTEST01` (Alex Mercer, LHR to JFK, 12 Jan 2027) is seeded in Supabase so the
  verification flow can be demonstrated.
- Live chat uses tawk.to. Set `VITE_TAWK_PROPERTY_ID` (and optionally `VITE_TAWK_WIDGET_ID`,
  default `default`) at build time; `src/lib/tawk.ts` injects the widget and the support screen
  shows a "Start live chat" button only when the property ID is present.

## Visual language

The owner's approved reference is a bold, high-contrast take on the homepage: heavy display
weight on headings, generous body copy, one accent red (`#e01f2f`, deepened from the Bolt export's `#ff3b3b`) and deep navy surfaces. Hero
heading is weight 800 and clamps to 88px on desktop; on phones it is fixed at 48px so
"Where are you / flying next?" keeps its two-line wrap at 390px wide. Deal photos are requested
from Pexels at 1400px so they stay sharp on retina screens.

Headings track at `-0.018em` with `line-height: 1.14` (page heroes `-0.02em` / `1.08`, section
headings `-0.015em` / `1.2`). The Bolt export shipped `-2.7px` and `-2px` tracking, which crushes
letters together on phones and makes wrapped lines touch; keep tracking in `em` so it scales with
the font size.

## Admin console

- `/manage` opens `AdminConsole` in `src/App.tsx`. Access is decided by `src/lib/admin.ts`
  `fetchAdminProfile()`, which reads `public.admin_users`; the RPCs check
  `auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'` via `public.is_admin()`.
- The first time an admin signs in, `AdminGate` shows a QR code from `create_admin_totp()` and
  turns on TOTP once a six digit code verifies. After that the gate asks for a code each browser
  session (`sessionStorage` key `flyero.admin.unlocked`). `create_admin_totp(false)` re-uses a
  pending secret so reloading the page does not invalidate a scanned QR code.
- Recovery when an authenticator is lost: in the Supabase SQL editor run
  `update public.admin_users set totp_secret = null, totp_enabled = false where email = '<admin>';`
  and the next sign-in walks through enrolment again.
- Team tab adds an existing traveller account by email (it never creates accounts), sets a title,
  and grants the `flights`, `bookings`, `team`, `security` permissions. Security tab changes the
  password and re-issues the authenticator secret.
- Migrations live in `supabase/migrations/`. `admin_users` needs explicit table grants for
  `authenticated`; without them PostgREST returns an empty result and the gate reports
  "not an approved administrator".

## Support launcher

`src/components/SupportLauncher.tsx` hides the tawk.to bubble and shows its own 44px round button.
It starts hidden, appears when the pointer enters the bottom-right 140px zone or when the page
scrolls, and fades out again after five seconds of no interaction.

## Navigation and standalone pages

Every top-level menu item is its own page, not an anchor on the homepage:

| Menu | View | Component |
| --- | --- | --- |
| Flights | `home` | `Home` in `src/App.tsx` |
| Deals | `deals` | `DealsPage` in `src/components/SitePages.tsx` |
| Verify ticket | `/verify` | `src/components/VerifyPage.tsx` |
| Check-in | `checkin` | `CheckIn` in `src/App.tsx` |
| About | `about` | `AboutPage` in `src/components/SitePages.tsx` |
| Contact | `contact` | `ContactPage` in `src/components/SitePages.tsx` |

`DealsPage` reuses the homepage deal-card markup so cards look identical, adds an All/Economy/Business
cabin filter, and shows a live "N aircraft airborne near X" pill when the live feed answers.

## Live flights

`supabase/functions/opensky-live` serves live aircraft for an airport code or city. It tries the
keyless community ADS-B feeds in order (adsb.lol, adsb.fi, OpenSky) and caches each airport for two
minutes, because adsb.lol throttles to roughly one request a second. If `AERODATABOX_KEY` is set as a
Supabase function secret it is used first and returns scheduled departures with real times.
Client helpers live in `src/lib/liveFlights.ts` (`searchLiveFlights`, `fetchLiveNearby`); both return
empty results rather than throwing, so the UI degrades to database inventory.

`searchLiveFlights` keeps an ICAO-to-IATA table: callsigns carry the ICAO code (`BAW`) but
`AirlineLogo` asks the logo CDN for the IATA code (`BA`), so map before building a row. Unknown
callsigns fall back to a known carrier instead of inventing `<code> Airways`, which had no logo.

## Airline logos

`src/components/AirlineLogo.tsx` is the only way an airline is drawn. It requests
`https://pics.avs.io/240/90/<IATA>.png` (the wide asset keeps wordmarks legible inside the small
tiles) and falls back to a navy monogram with the first two letters when the CDN has no logo. The
kiwi.com fallback was dropped: it answers 200 with a generic grey plane, which hides missing logos.

## Admin console

The admin console is a separate shell from the traveller site: `src/App.tsx` hides the public header,
footer and support launcher while `view === 'admin'`. `Admin` renders a dark sidebar (`admin-side`)
with the section list, a sticky top bar (`admin-topbar`) with the current section and a "View site"
button, and on phones the sidebar becomes a drawer opened by the hamburger in that top bar.

Exactly one super admin is allowed. A partial unique index (`admin_users_single_super`) plus the
`protect_super_admin` trigger stop the super row from being demoted, suspended or deleted. Sub admins
can be created, retitled, paused and removed from Team; they cannot touch the super row.

## Footer order

Brand block (logo, name, description, trust line) → Explore and Support columns → divider → copyright
→ support email and phone → legal policy links. On phones the two columns stack and the contact row
stays side by side.

## Live flight and ISFT search

The search card has a source switch: **Live flight** (default) queries live airline inventory, and
**ISFT** (internal simulated flight terminal) lists every simulated flight an admin loaded in the
inventory. `flightSource` lives in `App.tsx` and is passed to `SearchCard` and `Results`, which labels
the result list `ISFT · N simulated flights` when the simulated terminal is active.

## Payments and booking status

New bookings are inserted with `status: 'pending'`. Nothing has been paid at that point, so every
surface labels it **Waiting** (`statusLabel` in `AccountScreens.tsx`, the admin chip in `App.tsx`, the
checkout summary badge); it becomes **processing** once the flight is booked and **confirmed** when an
admin approves the payment. The e-ticket is issued after that approval. Approving a booking in
the admin Bookings tab sets it to `confirmed` and emails the traveller.

Submitting a booking still lands the traveller on the boarding pass screen (`view === 'boarding'`) with
their pass card, as it always did: `submitBooking` issues a boarding group and ticket number with the
insert, so the card is complete the moment it renders. The pending payment notice sits over the pass
and says the e-ticket follows confirmation. Both extra columns fall back with `payment_txid` and
`mileage_used` when a database has not run the migration, so a booking is never lost. Payment speed labels come from
`payment_methods.speed` / `speed_rank`: crypto (BTC, USDT, ETH) is **Fastest**, Chime, Venmo, card and
mobile money are **Fast**, and bank transfer is **Up to 3 days**. The chips are rendered by
`paymentSpeed()` from `src/lib/site.ts` at checkout, on the Contact page and in the admin payments list.

### Paying at checkout

The reference is compulsory: `payment_txid` carries `required`, and `submitBooking` refuses a payable
booking with a blank one before it writes anything. Under the payment methods sits the `I HAVE PAID`
box (`.paid-confirm`), holding a checkbox named `paid_confirmed` plus the note telling the traveller to
check the money really left and the reference matches. `EnhancedCheckout` keeps that tick in `paid`
state and disables the submit button until both a method and the tick are present — `submitBooking`
re-checks the field as well, because a disabled button is not a validation. Picking a different method
clears the tick. Mileage-covered trips owe nothing, so the box and the reference rule skip them.

## Booking approval and the traveller's notices

Check-in is gated on the booking, not just the route: `CheckIn` in `App.tsx` refuses anything whose
`status` is not `confirmed` with a message saying the team is still with it, then repeats the old
`flights.approved` check. So a traveller who has submitted payment but not been approved cannot take a
seat or reach a boarding pass.

Approving a booking — the verify menu in admin Bookings (`updateBooking`) or the status select in the
Modify booking modal (`saveBooking`) — writes a notification aimed at that one traveller through
`notifyBookingConfirmed` (`src/lib/site.ts`). It lands in `notifications` with `user_id` set, which is
what `listTravellerNotices` reads back; broadcasts and `notification_targets` rows are a different
channel and deliberately stay in the profile inbox. `useTravellerNotices` (in
`src/components/TravellerNotices.tsx`) feeds both halves of the UI:

- `NoticeBell` is the header bell. A red dot means unread, opening it marks them read, and the panel
  keeps a link through to price alerts, which is where the bell used to go.
- `NoticeBanner` is the strip under the header. It closes on the X or on a tap anywhere outside it,
  ignoring the first 400 ms so the tap that opened the page does not swallow it.

Both dismiss through `markNotice`, which upserts `notification_reads` (`read_at`, `dismissed_at`), so a
closed banner stays closed across reloads and devices. The notice is only written when a booking moves
into `confirmed`, so re-saving an already confirmed booking does not spam the traveller.

## Traveller desk actions and booking history

The desk on the admin Overview lists every booking. Each card's three-dot menu holds the actions:
confirm or flag the payment, download the documents, modify the booking, check the traveller in, and
delete the booking.

- **Confirm Payment** (`updateBooking(id, 'confirmed')`) sets the booking to `confirmed` **and**
  `payment_status` to `paid` (`paymentStatusFor` in `App.tsx`), which the desk paints **PAID**, awards
  mileage, emails the e-ticket, and pushes the approval notice to the traveller's bell. Flagging writes
  `payment_status: 'flagged'`. Both columns matter: the public ticket at `/verify/<ref>` reads
  `payment_status` through `verify_ticket`, so writing `status` alone left confirmed tickets saying
  *unpaid*. The Modify booking modal's status select writes both too, a new booking starts at
  `pending` (`paid` when mileage covers the fare), and
  `20270102100000_backfill_payment_status.sql` repairs rows confirmed before this fix. `VerifyPage`
  prints those values as Paid / Unpaid / Awaiting confirmation / Flagged.
- **Flag Payment** (`updateBooking(id, 'rejected')`, desk chip **Flagged**) emails the traveller and
  writes `notifyBookingFlagged` — a notification telling them there is a problem with their payment,
  to try again or open the support live chat. Bookings with no linked `user_id` only get the email;
  the desk note says so.
- **Cancel booking** stays exactly as it was, now with a history line.
- **Check this traveller in** (`manualCheckIn`) is the desk's manual check-in: it needs a confirmed
  booking, then writes `checkin_status`, `checked_in_at`, a seat, a boarding group and a ticket
  number the same way the traveller's own check-in does. The card shows a **Checked in · seat** pill
  and the QR icon turns green; pressing it again only repeats the seat.
- **Delete** (trash icon) opens a confirmation offering *Delete booking* or *Cancel*. Deleting writes
  the history row first and only then removes the booking, so a booking is never lost without its
  trail. If the history write fails nothing is deleted and the desk says which migration to run.

`booking_history` (`supabase/migrations/20270102090000_add_booking_history.sql`) is append-only and
holds the booking as it stood, the action, the note, and who did it. There is no foreign key, so the
rows outlive deleted bookings. Reading it is a Super Admin privilege —
`booking_history_super_read` calls `public.is_super_admin()`, while any admin may insert. The
**Booking history** panel under the desk renders only for `isSuper(profile)`, and a sub admin gets an
empty result from `listBookingHistory` even if they call it directly. Labels come from
`HISTORY_LABELS` in `App.tsx` (`Confirm Payment`, `Flag Payment`, `Cancel booking`, `Desk check-in`,
`Deleted`).

## Support chat

`SupportLauncher` is the only chat entry point and is mounted on every page: `App`, `PolicyPage` and
`VerifyPage`. It hides the tawk.to bubble, and `watchSupportChat()` in `src/lib/tawk.ts` hides our own
button while the chat window is open, then hides the tawk bubble again when the window is minimised so
two icons never appear together.

The chat must never open by itself. `loadTawkChat()` registers an `onLoad` handler and a 600 ms
watchdog in `src/lib/tawk.ts` that calls `hideWidget()` and `minimize()` whenever the widget is open
without a tap, which defeats tawk's auto-open, greeting and attention prompts. Only `openSupportChat()`
sets the `requested` flag that lets the window stay open, and `onChatMinimized` clears it again.

Policy pages are rendered outside `App` (`src/main.tsx` switches on the path), so anything global such
as the footer rule, the scroll arrow or the chat launcher has to be mounted in `PolicyPage` too.

## Flight schedules in the admin console

`flights.departure_date` / `flights.arrival_date` and `bookings.arrival_date` come from
`supabase/migrations/20270101090000_add_schedule_dates.sql` — all nullable, and every write falls back to
the columns the database already has, so an unmigrated database still saves a route or a correction.
Both live in `src/components/AdminForms.tsx` (`FlightFormModal`, `BookingFormModal`), which only draws
markup: the field names are the ones `saveFlight` and `saveBooking` in `src/App.tsx` read from
`FormData`, so a field renamed in one place must be renamed in the other. The inventory form and the
Modify booking modal both put **departure date beside departure time** and **arrival date beside
arrival time** (the form grid is two columns, so the pairs land on their own rows), and the flight
number sits beside the airline code. A flight number entered either way is written to the flight row,
because the number belongs to the flight and every ticket on it must print the same one. In the modal the departure date is the booking's own `travel_date`, the two times go to the
flight row (the same way airline corrections already do), and the arrival date is pinned on the booking.
`TravelDocuments` prefers a pinned `arrival_date` and otherwise keeps deriving the landing date from
the travel date, the times and any stopover.

## Travel documents

`src/components/TravelDocuments.tsx` builds both documents from one function, `buildDocumentHtml`,
which returns the markup that html2canvas rasterises.

The e-ticket prints on the signed-off artwork, `public/eticket-paper.png` (1448 x 2048). Every rule,
label, gradient, the CONFIRMED tick, the conditions text and the red footer are part of that image; the
markup adds only the values a booking supplies, positioned absolutely in the artwork's own pixel space,
plus the QR inside the printed placeholder box (left 977, top 441, 410 px square). Do not redraw the
sheet in CSS: when a value looks off, re-measure it against the completed sample the artwork was drawn
from (`Picsart_27-01-02_02-33-01-529.png`) and adjust `left`/`right`/`top`/`font-size`. Values are set
in Roboto (added to the `src/index.css` font import) with per-field `letter-spacing`, because the
artwork tracks its small text out wide (times, dates, cities, the flight-time band) and sets the codes
and passenger name tight. `"STOPS ·"` is printed on the paper, so `.stops-count` and `.stops-via` draw
the count and the via list around it instead of reprinting the word. The e-ticket rasterises at 1.35x
because the artwork is already print resolution; the PDF page stays 794 x 1123 px, so the 1448 px paper
is downsampled to A4.

The downloadable boarding pass carries the same sheet as the e-ticket, minus the terms, on 12 x 5 in
landscape stock: the page is 1152 x 480 jsPDF px (96 px to the inch) and the layout is written at
1800 x 750 CSS px (150 px to the inch) and rasterised at 2x, so the file is 300 dpi with no resampling.
It keeps the shared `baseCss` layout with the header (brand, badge and `REF <code>` on one row, then the
title and the subtitle), the gradient rule, the route card beside the QR, the passenger strip with the
green CONFIRMED tick, the three-column detail grid, and the red footer strip whose notice stays on one
line between the logo and the plane icon. Vertical space is the binding constraint on a 5 in tall sheet,
so the block sizes are tuned to fit 750 px exactly — measure `buildDocumentHtml(..., "boarding")` in the
browser (`.head`/`.sheet`/`.body`/`.grid` heights, `scrollHeight` must stay 750) before changing them.
The route, passenger and grid blocks fill the sheet's height, so nothing may grow without something else
shrinking. PDF pages embed a JPEG of the raster (0.95) rather than the PNG: the 300 dpi PNG is ~16 MB and
the JPEG is ~0.4 MB, which matters because these are downloaded on phones.

html2canvas measures a font's ascent by appending a hidden 1px `<img>` probe to `<body>`,
and Tailwind's preflight makes every `<img>` a block box. The probe then drops onto the next
line, so html2canvas reads a whole line box as the ascent and draws every text run about
0.4em too low — visible as values sitting under their labels. `renderDocumentNow()` adds a
temporary `body > div[style*="white-space: nowrap"] > img{display:inline-block}` rule around
the render to keep the probe inline. Keep that rule (or drop the preflight `img` block rule):
without it the exported PNG and PDF drift below the layout the CSS describes, which is why the
documents are verified by rasterising through `renderDocument()`, not by screenshotting the DOM.

Documents are rendered one at a time: `serialise()` queues them because the CSS is embedded in the
markup and two documents sharing the DOM would bleed styles into each other.

### The ticket QR code

Every QR code a traveller sees comes from `src/lib/ticket.ts` and nowhere else: the boarding pass on
screen (`TicketQr`, which replaced a call to `api.qrserver.com`), the e-ticket, and the downloadable
boarding pass. The payload is the verification link plus the flight and ticket numbers:

```
https://<origin>/verify?ref=FYROC67Y&flight=DL4495&ticket=FY-12345678
```

`verify_ticket` is looked up by the reference, so a scan still opens the verification page and shows
that ticket; `VerifyPage` also reduces a pasted scan result to its `ref=` before calling the RPC.
The payload must hold only what is fixed at issue — reference, flight, ticket number. Seats, boarding
groups and check-in state change after the documents are out, so putting them in the code made the
screen disagree with the paper, and it stopped verifying. Check-in keeps the ticket number issued with
the booking instead of minting a new one, for the same reason: the printed pass already carries it.

`flightNumber()` uses `flights.flight_number` when the flight has one, otherwise `airline_code` plus
four digits derived from `flight_id`, so every passenger on a flight shows the same number on every
copy. Migration `20270102110000_add_flight_numbers.sql` adds the column and returns
`ticket_number`/`flight_number` from `verify_ticket`.

Parity is checked by rendering with `renderDocument()` and decoding the QR out of each image (jsQR or
`BarcodeDetector`): all three must decode to the same string as `ticketQrPayload(booking)`.


## Admin console

The console is unlocked for 30 minutes by `src/lib/adminSession.ts` (localStorage, refreshed while the
console is open) rather than for a single tab, so admins can browse the site and come back. Signing out
clears the unlock.

Booking cards in the Bookings tab follow the desk sample: a 52px avatar centred on the left, then the
route in bold, REF, passenger name, email and a final line with the date, payment method and mileage. The
right column carries the amount at the top, the status chip in the middle and three bare red dots at the
bottom. The card is only as tall as those lines need (about 178px at phone width) so several fit on one
screen, and the dots sit in the flow of that column rather than in a reserved strip. Tapping the dots
opens a horizontal pill of the verify (a pulsing dot while the booking waits, a tick once confirmed),
Download and Modify icons; picking one closes the pill and opens that action's panel inside the card, the
pattern the Download menu established. Verify shows the payment code (or TXID) and the uploaded card
photo and receipt links, then Verify, Reject and Cancel booking. A tap outside the card (or Escape)
closes whatever panel is open. Modify
opens the booking editor modal, which also edits gender and the carrier (the carrier lives on the flight
row, so that edit writes to `flights`). Document actions in the Travellers table are grouped behind the
same `ActionMenu`. `AdminSearch` is an icon that opens a field on tap, because the old always-visible
input overflowed the panel heading on mobile.

## Mileage and payments

`src/lib/mileage.ts` measures each route with great-circle distance from the airport table shared with
the `opensky-live` function, and exposes `MILEAGE_PER_BOOKING` (500). A confirmed booking credits the
traveller 500 mileage; checkout offers to cover the fare with mileage once the balance reaches the
route distance. Credits live in `profiles.mileage_credits`; bookings record `payment_txid` and
`mileage_used`. Those columns arrive with
`supabase/migrations/20261231180000_add_mileage_credits_and_payment_reference.sql`, which also re-seeds
flights whose seat count was under 18. Until it runs, reads fall back to zero and the booking insert
retries without the new columns.

Checkout payment groups are Crypto (Fastest), Payment Apps (Fast), Gift Cards (Under 2 min) and
Bank & Cards (1 – 3 Days). Gift cards cover Flyero, Razer Gold, Steam, Apple and Visa as e-codes or
physical cards: the traveller uploads a card photo and an optional receipt (`payment_proof` and
`payment_receipt` file fields) and types the code, which lands in `payment_txid`. `submitBooking`
uploads both images to the private `payment-proofs` bucket and stores the paths comma separated in
`bookings.payment_proof_path`; the admin verify panel signs short lived URLs for them. Nothing
is selected by default, only one group opens at a time, and the wallet QR appears only after a specific
crypto method is picked. The cabin map is twenty rows of six with seats taken deterministically from the
flight's `seats_left`, so a flight advertising 34 seats left shows 34 selectable seats.

## Deploying

`npm run deploy` needs `CLOUDFLARE_API_TOKEN`, which is not present in this workspace. Pushing to
`main` on `tfcu-online/Flyero` triggers the Cloudflare Workers Build that publishes
`https://flyero.trustonline.workers.dev`; compare the `assets/index-*.js` hash in `dist/index.html`
with the live page to confirm the deploy landed.

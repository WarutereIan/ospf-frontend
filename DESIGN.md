# OFSP Marketplace — design system

Mode: **Operate** for the app (task completion; precision and restraint), **Persuade** only for the
public landing page (kept as the original design, outside this system). This is a refinement of the existing visual world (cream surfaces, sweet-potato
orange, organic green, Plus Jakarta Sans), not a redesign — but tuned for low-end phones in sunlight.

## Colour (light theme only — chosen for outdoor use; the unused `.dark` theme is removed)
| Token | Value | Use | Contrast |
|---|---|---|---|
| `--background` | `#FAF9F6` cream | page | — |
| `--card` | `#FFFFFF` | surfaces | — |
| `--foreground` | `#0F172A` | primary text, amounts | 17:1 |
| `--muted-foreground` | `#4B5563` | secondary text (never lighter) | 7.6:1 |
| `--primary` | `#A84300` deep sweet-potato orange | primary buttons, links, prices-as-text | 6.1:1 on white (white text on it 6.1:1) |
| `--primary-hover` | `#8F3900` | pressed/hover | |
| `--brand-orange` | `#E67E00` | decorative fills only (icons on light tints, illustrations, the logo). **Never text on white, never white text on it.** | 2.9:1 |
| `--brand-orange-tint` | `#FFF1E5` | subtle highlight backgrounds | |
| `--success` | `#166534` (+ tint `#E8F5E9`) | money received, done | 7.1:1 |
| `--warning` | `#92400E` (+ tint `#FEF3C7`) | needs your action, waiting | 7.0:1 |
| `--destructive` | `#B91C1C` (+ tint `#FEE2E2`) | decline, problem | 6.5:1 |
| `--info` | `#1E40AF` (+ tint `#DBEAFE`) | neutral status | 8.6:1 |
| `--border` | `#D1D5DB` | dividers | |
| `--input` | `#6B7280` | form-control outlines (inputs, selects): 4.8:1, visible in sunlight (WCAG 1.4.11) | 4.8:1 |
Status is never colour-only: every status chip has a text label (and icon where useful).

## Type
- Family: Plus Jakarta Sans (self-hosted, already bundled). Numbers use `font-variant-numeric: tabular-nums`.
- Sizes (mobile): body 16 px; secondary 14 px (minimum anywhere); headings 20/24 px; **amounts,
  prices and quantities 20–28 px bold**. `text-xs` (12 px) and smaller are not used for content.
- Max two weights per screen besides headings (400/600, headings 700).

## Spacing, size, shape
- 4 px base scale: 4, 8, 12, 16, 24, 32, 48. Screen gutter 16 px on phones.
- **Touch targets ≥48×48 px** on phones (buttons, inputs, selects, list rows, nav items, icon buttons);
  ≥8 px between adjacent targets. Primary buttons are full-width on phones.
- Radius 12 px for cards/sheets, 10 px for inputs/buttons, pills only for small chips.
- Elevation: one of border **or** shadow, never both; cards don't nest.

## Layout
- **Phones (<768 px), field roles** (farmer, lead farmer, buyer, aggregation manager, transporter,
  input provider): top bar (logo, page title, notifications, language) + **bottom navigation with
  ≤4 items + "More"**. No hamburger sidebar.
  Bottom-nav labels are capped at 15 px (they never break mid-word at 200 % text; the page content scales fully).
- **Desktop / officer, staff, admin**: left sidebar as today.
- **Lists are cards on phones** (one card per order/payment/request: the key facts large, one primary
  action button); tables only from `md` up. Never clip content: no `overflow-x: hidden` on the main
  scroll container; wide data scrolls in a labelled, focusable region.
- Primary action of a detail screen is a sticky bottom bar on phones.
- Long forms are step sheets (3–4 fields per step) or full-screen pages, not small scrolling modals.

## Field-role navigation
| Role | Bottom nav (phone) | Lands on |
|---|---|---|
| Farmer | Home · Orders · Sell · Pickups · More | Home ("Today") |
| Lead farmer | Home · Orders · Sell · Approvals · More | Home |
| Buyer | Buy · Orders · Track · Requests · More | Buy |
| Aggregation manager | Today · Stock in · Orders · Stock · More | Today |
| Transporter | Jobs · Pickup trips · Earnings · More | Jobs |
| Input provider | Orders · Products · Customers · More | Orders |
"More" holds: Payments, Inputs (farmers), Advice, Profile & language, Help (call; USSD for farmers, short role tips for centre managers, transporters and input providers), Sign out.

## Copy
- Plain English and Kiswahili from locale files (`src/i18n/locales/{en,sw}/*`), never hard-coded.
  English is the default language; Kiswahili only when the person chose it (saved on the device or
  their account's `preferredLanguage`). The language switch is visible in the top bar, on login and in "More".
- Second person; the action named on the button ("Accept order", "Yes, I received KSh 385").
- Money: `KSh 3,850` (no "3K" rounding). Weight: `120 kg`. Dates: `1 Dec 2026`, times `4:35 pm` (Kiswahili: 24-hour `16:35`)
  (Africa/Nairobi). Order references: `ORD-20261201-000003` — never UUIDs.
- Errors name the problem and the recovery ("No network. Check your data and try again.").
- No emoji in UI copy; icons come from Tabler icons only.

## Order status for farmers (same words on web, SMS and USSD)
| Internal statuses | Farmer sees (en / sw draft) |
|---|---|
| ORDER_PLACED | New order — accept or decline? / Agizo jipya — kubali au kataa? |
| ORDER_ACCEPTED | Waiting for the buyer to pay / Unasubiri mnunuzi alipe |
| PAYMENT_SECURED | Buyer says they paid — check your M-Pesa / Mnunuzi amesema amelipa — angalia M-Pesa yako |
| READY_TO_PROCESS … AT_AGGREGATION, QUALITY_* | Being collected / Inakusanywa |
| OUT_FOR_DELIVERY, DELIVERED, COLLECTED, RELEASED | On the way to the buyer / Iko njiani kwa mnunuzi |
| COMPLETED | Done — paid and delivered / Imekamilika |
| CANCELLED / REJECTED | Cancelled / Declined — Imeghairiwa / Imekataliwa |
| DISPUTED | Problem reported — we will call you / Tatizo limeripotiwa — tutakupigia |
The farmer's progress indicator has 4 steps: **Accepted → Paid → Collected → Done**.

## Routes
Source of truth: `src/lib/navigation.ts` (`PATHS`, per-role nav, `homePathForRole`), route elements in
`src/App.tsx`, role access in `src/lib/route-config.ts`. `/dashboard` redirects to the role's landing route,
and so does any route the role may not open. ⚑ = placeholder screen (see below).

| Role | Lands on | Bottom nav (phone) | "More" sheet (also `/dashboard/more`) |
|---|---|---|---|
| Farmer | `/dashboard/farmer/home` | Home `/dashboard/farmer/home` · Orders `/dashboard/farmer/orders` (detail `/:id`) · Sell `/dashboard/farmer/sell` (step form `/dashboard/farmer/sell/new`; one "Buyers looking for produce" list mixing bulk requests and formal quotes, `?request=<id>`; stock-in produce waiting for the farmer, `?confirm=<listingId>`; old `/dashboard/farmer/rfqs` redirects here; formal-quote detail `/dashboard/farmer/rfqs/:id`, `?quote=1` opens "Send your price") · Pickups `/dashboard/farmer/pickup-schedules` | Payments `/dashboard/farmer/payments` · Price offers `/dashboard/farmer/negotiations` (detail `/:id`: accept / offer another price / decline; waiting offers also on Home) · My sales `/dashboard/farmer/sales` · Buy vines and inputs `/dashboard/farmer/inputs` · Advice `/dashboard/farmer/advice` · Profile and language `/dashboard/profile` |
| Lead farmer | `/dashboard/farmer/home` | Home · Orders · Sell · Approvals `/dashboard/lead-farmer` (badge: pending count) | Pickups + the farmer items |
| Buyer | `/dashboard/buyer/marketplace` | Buy `/dashboard/buyer/marketplace` · Orders `/dashboard/buyer/orders` (detail `/dashboard/buyer/orders/:id`) · Track `/dashboard/buyer/deliveries` · Requests `/dashboard/buyer/sourcing-requests` (one list: bulk requests and formal quotes; "New request" step form `/dashboard/buyer/sourcing-requests/new`, "documents or a formal quote?" switches on the tender steps, `?formal=1`; formal-quote detail `/dashboard/buyer/rfqs/:id`: documents, compare, award kg per quote, stays open while kg are needed, "I have enough"; old `/dashboard/buyer/rfqs` and `/rfqs/new` redirect) | Payments `/dashboard/buyer/payments` · Price offers `/dashboard/buyer/negotiations` (detail `/:id`; "Offer a price" on every Buy card) · Spending `/dashboard/buyer/spending` · Profile |
| Aggregation manager | `/dashboard/aggregation/today` | Today `/dashboard/aggregation/today` (alerts, then work queues, then one summary line in / out / stock → Stock) · Stock in `/dashboard/aggregation/stock-in` (weigh pickups: scale input empty, "Farmer says 120 kg", Confirm weight; walk-in: farmer, variety, weight, grade first, then order/batch link, checklist, photos → short batch code KNG-0212-07 big + printable QR bag label + receipt; a known farmer's new batch waits for the farmer to confirm the price) · Orders `/dashboard/aggregation/order-processing` (order page `/dashboard/aggregation/orders/:id`: centre stock: prepare → ready → release in one or more dispatches → delivered; buyer collects: prepare → ready (buyer told) → "Hand over to buyer" = release + pickup code (or named fallback: name, phone, ID number, reason) in one step; farm pickup: receive at centre → quality check approve/reject → hand over; set stock aside; receipts) · Stock `/dashboard/aggregation/inventory` (age bands fresh <5 / ageing 5–7 / critical >7 days, filters, `?band=`, batch detail with storage conditions, Record loss, CSV) | Receive from ward `/dashboard/aggregation/receive-ward` (main centres: own ward centres' dispatches, second quality check; `?transactionId=`, `?transferTransactionId=`) · Stock out `/dashboard/aggregation/stock-out` (orders to release; local sale; ward centre → send to main centre) · Match orders to stock `/dashboard/aggregation/buyer-matching` (reserve batches for orders) · Reports `/dashboard/aggregation/reports` (Stock / Orders / Farmers / Transfers and losses, custom dates, CSV, PDF, print) · Farmers `/dashboard/aggregation/farmers` (30-day filter, farmer sheet with weighed totals and "waiting to be weighed" apart, CSV) · Profile. `/dashboard/aggregation` (old overview), `storage`, `capacity` redirect; `quality-checks/*` follows its `transactionId` / `orderId` to Receive from ward or the order. |
| Transporter | `/dashboard/transport-provider/jobs` (my jobs — on the road first, next step pinned at the bottom of each card, "I can't do this job" asks first, "Centre releases" step only for centre deliveries — with "Send an update" — place/GPS, arrival time, note — proof-of-delivery photos on "Delivered", "Close job" with "the customer has paid me"; farm pickups of the next 3 days; open jobs) | Jobs `/dashboard/transport-provider/jobs` · Pickup trips `/dashboard/transport-provider/pickup-schedules` (Coming up / Past; create: choose the centre (no default), errors under each field, price per kg or per trip, plate, driver; detail `/:id`: confirm pickups, Change trip and Cancel trip until it starts, pickup receipts with Print; moving a trip moves its bookings) · Earnings `/dashboard/earnings` (rows named by customer/place; period: this month / last month / all / dates; paid / not paid yet; Mark as paid; delivery receipt) | Profile. `/dashboard/deliveries` (old Active) → Jobs; `/dashboard/payments` → Earnings. `/dashboard/transport-provider`, `/dashboard/transport-requests`, `/dashboard/collection` → Jobs; `/dashboard/completed-deliveries` → Earnings. |
| Input provider | `/dashboard/input-orders` (search across all groups; card buttons do the step: Accept / Decline (asks) → Ready → "Collected and paid" (optional M-Pesa code, 2 taps) / "Collected, not paid yet"; provider-side status words; "See details" dialog with the note to the farmer) | Orders `/dashboard/input-orders` · Products `/dashboard/inputs` (photos, delete) · Customers `/dashboard/customers` (place, total spent; detail `/:id`) | Sales `/dashboard/input-provider` · Payments `/dashboard/payments` (received / still to collect, M-Pesa codes; manual payments, no escrow) · Profile |
| Extension officer | `/dashboard/county-officer` ("My area this week"; 12-week kg-delivered trend + table, farmers by ward, "Reports for your area" CSV: farmers / deliveries / orders) | — (sidebar: My area · Farmers `/dashboard/county-officer/farmers` (starts on the officer's own area; Filter: sub-county, ward, group; Download farmers CSV; page `/:id` shows the group) · Quality standards · Location summary · Centres · Advisory `/dashboard/county-officer/advisory?farmer=&name=`) | — (`/dashboard/county-officer/reports` redirects home) |
| Staff | `/dashboard/staff` (+ Programme targets: progress meters; admin sets the targets) | — (sidebar; Users: village for farmers, admin-only lead-farmer villages, Delete account; Activity logs: Download CSV; farmer group page: Delete group (move members); Messages to users `/dashboard/staff/messages` (SMS + in-app outreach); farmer group page `/dashboard/staff/farmer-groups/:id`; `/dashboard/staff/settings` redirects home) | — |
| Admin (`admin` role, backend ADMIN) | `/dashboard/staff` | — (sidebar, same as staff for now) | — |

Every "More" sheet also has the language switch, Help (call support when `VITE_SUPPORT_PHONE` is set;
"Dial *789*3030#" as a `tel:` link) and Sign out. Shared routes: `/dashboard/notifications` (top-bar bell),
`/dashboard/more`, `/dashboard/profile` (name, phone, M-Pesa for farmers, language; "More about you": email with code, place (county → village + address), business name for buyers/transporters/input providers and bio, bank account (masked) for paid roles, notifications on this phone), `/dashboard/change-password`. Detail routes keep their parent tab
active (e.g. `/dashboard/farmer/orders/:id` → Orders). Older paths redirect: `/dashboard/orders(/:id)` → farmer orders, `/farmer/marketplace`,
`/dashboard/produce` → Sell, `/dashboard/farmer/analytics` → My sales, `/dashboard/produce/new` → the step form,
`/marketplace/inputs` → farmer inputs, `/dashboard/payments` → farmer payments (farmers only), `/dashboard/farmer` → Home.
Buyer: `/dashboard/buyer` → Buy, `/dashboard/buyer/collection` → Track, `/dashboard/buyer/ratings`, `/rate/:orderId`, `/recurring-orders` redirect
(rating lives on the order once it is done), `/marketplace` → the role's landing route. Public batch page `/verify?q=<code>` (lookup form, public facts only, link back). Public: `/` → `/landing-page.html`
(the original static landing page, `public/landing-page.html` + pre-built `public/landing-page.css`; English only,
hand-edited, no build step; its "Log in" goes to `/login`, "Join Network"/"Register" to `/register` = "How to join",
"Explore Marketplace" to `/marketplace` → `/login` when signed out, else the role's landing route — the buyer marketplace
for buyers). Unknown paths show "Page not found" (inside the app shell when signed in).

Shell by width: field roles below 768 px get the top bar + bottom nav; every role below 1024 px gets a header
with a menu drawer (no sidebar gutter); 1024 px and up shows the sidebar column.

Placeholders (⚑) render `PlaceholderPage` ("Being rebuilt" + links to the existing screens that do the job).
All placeholders are built: farmer Home, Sell and Advice (`src/pages/farmer/*`), `src/pages/aggregation/AggregationToday.tsx`
and `src/pages/transport/TransporterJobs.tsx` (operational screens use `src/services/opsApi.ts` and `src/components/ops/*`).

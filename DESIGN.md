# OFSP Marketplace — design system

Mode: **Operate** for the app (task completion; precision and restraint), **Persuade** only for the
public landing page. This is a refinement of the existing visual world (cream surfaces, sweet-potato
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
| `--border` | `#D1D5DB` | dividers, inputs | |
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
| Transporter | Jobs · Active · Earnings · More | Jobs |
| Input provider | Orders · Products · Customers · More | Orders |
"More" holds: Payments, Inputs (farmers), Advice, Profile & language, Help (call / USSD), Sign out.

## Copy
- Plain English and Kiswahili from locale files (`src/i18n/locales/{en,sw}/*`), never hard-coded.
- Second person; the action named on the button ("Accept order", "Yes, I received KSh 385").
- Money: `KSh 3,850` (no "3K" rounding). Weight: `120 kg`. Dates: `1 Dec 2026`, times `4:35 pm`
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

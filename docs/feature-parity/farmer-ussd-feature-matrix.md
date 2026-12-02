# Farmer (USSD): feature-parity matrix

**Requirement baseline:** `docs/user-guides/USER_GUIDE_FARMER_USSD.md`.
**Implementation:** USSD is backend-only, so there is no frontend "original vs current". The table compares the guide with the backend `src/modules/ussd/*` in `/home/user/wt/be-ux-final-polish-centre-info-and-officer-access`: `ussd.service.ts` (state machine), `ussd-data.service.ts`, `ussd-pin.service.ts`, `ussd-security.ts` and the texts in `src/common/i18n/ussd-text.ts`. The "Original" column refers to the guide's menu, which matches the pre-UX backend (`UX_API_CONTRACT.md` §9 records the menu change).
**Current main menu** (`MAIN_MENU_ROUTES`, `ussd.main`): 1 My orders · 2 My payments · 3 Pickups · 4 Market prices · 5 Buyer requests · 6 Buy vines/inputs · 7 Farming advice · 8 Language · 0 Exit.

| # | Feature | Guide section | Original (per guide) | Backend support | Current state + where | Gap | Recommendation | Priority | Effort |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Dial from the registered phone; unregistered numbers ended with a message | §1.4 | yes | `ussd.service.ts` → `END ussd.notRegistered` (sw+en) | **Present** | — | — | Required by guide | — |
| 2 | First-time 4-digit PIN creation and confirmation (retry on mismatch) | §1.2 | yes | `auth.pinSetup.capture` / `.confirm` | **Present** | — | — | Required by guide | — |
| 3 | PIN login, 3 attempts then the session ends | §1.3 | 3 attempts per session | `ussd-pin.service.ts`, `PIN_MAX_ATTEMPTS = 3` with a database lockout (30 min, doubling up to 24 h) | **Changed** (stricter: the account is locked, not just the session) | Guide says "try again later". Lockout duration not stated | Update the guide with the lockout wording | Required by guide | S (docs) |
| 4 | Language choice on first use and from the menu | — (new; contract §9) | — | `lang.first`, `lang.change` (option 8) | **Present** (new) | Not in the guide | Add to the guide | — | S (docs) |
| 5 | Main menu layout (1 Orders, 2 Pickups, 3 Market info, 4 Buyer requests, 5 Advisories, 6 My stock, 0 Exit) | §2 | as listed | `MAIN_MENU_ROUTES` | **Changed**: renumbered. Payments added (2), Inputs added (6), My stock removed, Language added (8) | Every number in the guide's quick reference is wrong | Update the guide (and the web "Help" texts that cite numbers) | Required by guide | S (docs) |
| 6 | Shortcuts 98 Back / 99 Main menu | §2 | yes | `ussd.nav`, handled in `registerList` / `registerDetail` | **Present** | — | — | Required by guide | — |
| 7 | My orders: latest 5, "6 for more" | §3.2 | yes | `registerList` (`orders.list`, `MORE_OPTION` "6. More") | **Present** (lines show kg, amount and status) | — | — | Required by guide | — |
| 8 | Order detail: buyer, variety, grade, qty, price, status | §3.3 | yes | `orders.detail` | **Present** | — | — | Required by guide | — |
| 9 | Order placed → Accept / Reject | §3 table | yes | `orders.accept`, `orders.decline` → `marketplaceService.updateOrderStatus` | **Present** | No rejection reason captured | Optional: add a 1–3 reason pick | Nice-to-have | S |
| 10 | Accepted → view pickup details (centre, date, route) | §3 table | yes | `orders.pickup` (`pickupForOrder`) | **Present** | — | — | Required by guide | — |
| 11 | Payment secured → Confirm payment received | §3 table | yes | `orders.confirmPayment` → `paymentService.confirmPaymentByFarmer` | **Present** | — | — | Required by guide | — |
| 12 | "I have not received the money" (dispute) | — (new; contract §4) | — | `orders.notReceived` / `orders.dispute` → `disputeEscrow` | **Present** (new) | Not in the guide | Add to the guide | — | S (docs) |
| 13 | My payments (last 5 with amounts and state) | — (new) | — | `payments.list` / `payments.detail` | **Present** (new) | Not in the guide | Add to the guide | — | S (docs) |
| 14 | Pickups → View schedules: centres (5 plus more) → schedules → detail (date, time, capacity left) | §4 | yes | `pickups.centres`, `pickups.schedules`, `pickups.schedule` | **Present** | — | — | Required by guide | — |
| 15 | Book slot: enter kg (≤ capacity), confirm or cancel | §4.5 | yes | `pickups.qty`, `pickups.confirm`, `pickups.book` → `transportService.bookPickupSlot` | **Present** | — | — | Required by guide | — |
| 16 | SMS confirmation of booking | §4.6 | yes | `transport.service.ts` notification with `sms.pickupBooked` template | **Present** | — | — | Required by guide | — |
| 17 | My bookings list (5 plus more) and detail (centre, date, qty, status) | §4 "View and manage" | yes | `pickups.bookings` | **Present** | — | — | Required by guide | — |
| 18 | Cancel booking | §4 | yes | `pickups.cancel` | **Present** | — | — | Required by guide | — |
| 19 | Confirm pickup (delivered produce) | §4 | yes | `pickups.variety` → `pickups.grade` → `pickups.collected` → `transportService.confirmPickup` | **Changed**: also asks for variety and grade (creates the batch) | Guide shows a one-step confirm | Update the guide | Required by guide | S (docs) |
| 20 | Market info: today's prices (KES/kg) for top varieties | §5 | yes | `prices` state. UNGRADED listings excluded from averages | **Present** | — | — | Required by guide | — |
| 21 | Buyer requests: latest 5 open sourcing requests | §6.2 | yes | `requests.list` (`openRequests`: OPEN/URGENT) | **Present** | — | — | Required by guide | — |
| 22 | Request detail: buyer, variety, qty, target price | §6.3 | yes | `requests.detail` | **Present** | — | — | Required by guide | — |
| 23 | Submit offer: pick an available batch, price, qty (≤ batch), confirm | §6.4 | yes | `requests.stock` (centre inventory batches FRESH/AGING) → `requests.price` → `requests.qty` → `requests.confirm` → `submitSupplierOffer` | **Present** | — | — | Required by guide | — |
| 24 | Advisories: latest 5, read title and content | §7 | yes | `advice.list`, `advice.detail` (`/advisories/mine` data) | **Present** (now option 7) | — | — | Required by guide | — |
| 25 | My stock / inventory: batches (ID, variety, qty, status) | §8.1–3 | yes | Batches are only used inside the offer flow (`requests.stock`). There is no top-level menu | **Missing** as a menu | Farmers cannot check their stock at the centre | Restore as a sub-option (for example under Pickups: "3. My produce at the centre") reusing `stockAtCentres` | Required by guide | S |
| 26 | Set or update listing price from a batch | §8.4 | yes | No USSD state. The web `PUT /marketplace/listings/:id` exists | **Missing** | Price changes are web-only | Restore in a simple form: "My produce for sale → pick → new price" using the listing update. Changing price on an approved listing sends it back for approval, so the screen must say so | Required by guide | M |
| 27 | Buy vines/inputs (list active inputs, qty, order) | — (new; contract §9) | — | `inputs.list` → `inputs.qty` → `inputs.confirm` → `inputService.createInputOrder` | **Present** (new) | Not in the guide | Add to the guide | — | S (docs) |
| 28 | Session timeout | §10 | yes | `SESSION_TTL_MS = 10 min`, `MENU_TIMEOUT_MS` | **Present** | — | — | Required by guide | — |
| 29 | USSD actions visible on the web | §10 | yes | same services | **Present** | — | — | Required by guide | — |

## Notes
- Every guide flow except "My stock" and "Update listing price" exists. The main problem is that the **guide is out of date**: wrong numbers, plus four undocumented new options. That is a documentation fix (S).
- No fake behaviour was found. The state machine is backed by real services, and `ussd.service.spec.ts` and `ussd-screens.spec.ts` cover it.

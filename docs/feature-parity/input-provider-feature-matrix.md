# Input provider: feature-parity matrix

**Requirement baseline:** `docs/user-guides/USER_GUIDE_INPUT_PROVIDER.md`. Also checked: `docs/ospf-system/REPORTING_AND_VISUALIZATION_GUIDE.md` §3.6, `DASHBOARD_VISUALIZATION_SPECIFICATION.md` §8 and `UX_API_CONTRACT.md` "Input provider".
**Original (O):** `audit/frontend-fixes-from-security-audit`. Sidebar: My Dashboard → `pages/dashboard/InputProviderDashboard.tsx`; My Inputs and Inventory → both `pages/inputs/InputManagement.tsx`; Orders → `InputOrders.tsx`; Customers → `InputCustomers.tsx` and `InputCustomerDetails.tsx`.
**Current (C):** `ux/all-screens-integrated`. Bottom nav: Orders (home), Products, Customers. More: Sales, Payments, Profile. Pages `pages/inputs/*` and `pages/dashboard/InputProviderDashboard.tsx` (now "Sales"); pieces in `components/ops/inputs.tsx`; API `services/opsApi.ts` (`inputsApi`). `/dashboard/input-inventory` still routes to `InputManagement`.
**Backend:** `/inputs` (list, get, create, update, delete), `/inputs/stats`, `/inputs/orders` (list, get, create, `PUT :id/status {status?, paymentStatus?, transactionReference?}`), `/inputs/customers` (list, stats, detail, orders), `/analytics/input-provider`.

| # | Feature | Guide section | Original (page/behaviour, file) | Backend support | Current state + where | Gap | Recommendation | Priority | Effort |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Landing on "My Dashboard" | §1 | Dashboard | — | **Changed**: lands on Orders (new orders first) | — | Keep. Update the guide | Required by guide | S (docs) |
| 2 | Main menu (Dashboard, My Inputs, Orders, Inventory, Customers) | §2 | Five items | — | **Changed**: Orders, Products (inputs and inventory merged), Customers, plus Sales and Payments in More | — | Update the guide | Required by guide | S (docs) |
| 3 | Dashboard KPIs (products listed, active orders, customers, revenue this month vs last) | §2 / spec §8.1 | `StatCard`s | `/inputs/stats`, `/analytics/input-provider` | **Changed**: Sales page (this month, all time, still to collect, best sellers, paid orders) | Products and customers counts not shown | Keep. Counts are visible on their tabs | Nice-to-have | — |
| 4 | Dashboard charts: sales trend (6 months), sales by category | — (O; reporting guide "Sales summary / Product performance") | Bar and horizontal-bar charts | analytics | **Missing** | — | Nice: a 6-month bar on Sales | Nice-to-have | S |
| 5 | Dashboard inventory status (in / low / out of stock) | — (O) | Card | — | **Changed**: per-product sale badge on Products ("On sale", "Low stock — still on sale", "Off sale") | — | Keep | Nice-to-have | — |
| 6 | Product list: name, category, unit, price, stock | §3.2 | Table | `GET /inputs?providerId` | **Present** (cards: `InputManagement.tsx`) | — | — | Required by guide | — |
| 7 | Add product: name | §3.3 | yes | yes | **Present** | — | — | Required by guide | — |
| 8 | Add product: category | §3.3 | Select | label or enum code | **Present** (`categoryCode` mapping) | — | — | Required by guide | — |
| 9 | Add product: unit | §3.3 | yes | yes | **Present** | — | — | Required by guide | — |
| 10 | Add product: price per unit | §3.3 | yes | yes | **Present** | — | — | Required by guide | — |
| 11 | Add product: description | §3.3 | Required | yes | **Present** | — | — | Required by guide | — |
| 12 | Add product: image | §3.3 (optional) | Photo upload (`uploadImage`) | `photos`/image on input | **Missing** | Farmers see no product photos | Restore an optional photo (reuse the farmer photo picker) | Required by guide | S |
| 13 | Add product: stock quantity and minimum stock level | §3.3 | yes | yes | **Present** (stock plus minimum, with hint) | — | — | Required by guide | — |
| 14 | Add product: location (collection point) | — (new) | — | yes | **Present** (new) | — | — | — | — |
| 15 | Edit product (name, price, description) | §3.4 | Edit dialog | `PUT /inputs/:id` | **Present** | — | — | Required by guide | — |
| 16 | Deactivate / hide from marketplace | §3.4, §5.4 | Status select | `status` | **Present** (on-sale / off-sale toggle) | — | — | Required by guide | — |
| 17 | Delete product | — (O) | `handleDeleteInput` (real) | `DELETE /inputs/:id` | **Missing** | — | Optional: restore with confirmation (deactivate covers most needs) | Nice-to-have | S |
| 18 | Inventory: stock per product, low-stock / out-of-stock labels | §5.2 | Same page as products | — | **Present** (stock badges) | — | — | Required by guide | — |
| 19 | Inventory: adjust stock quantity | §5.3 | Edit dialog | `PUT /inputs/:id` | **Present** (inline stepper plus "Save stock") | — | — | Required by guide | — |
| 20 | Orders list: number, farmer, items, qty, total, date, status | §4.2 | Table plus stat cards (total orders, pending, processing, revenue) | `GET /inputs/orders` | **Present** (cards: New, In progress, Done toggle) | — | — | Required by guide | — |
| 21 | Orders: status filter | §4.3 | Select of 9 statuses | client | **Changed**: grouped New / In progress / Done | — | Keep | Required by guide | — |
| 22 | Orders: search (customer, order number) | §4.3 | Search box | client | **Missing** | — | Restore | Required by guide | S |
| 23 | Order detail: customer name and contact, items, total, delivery/collection | §4.4 | Dialog | yes | **Present** (`InputOrderDialog`: farmer, item, qty, how to get it, notes, call) | — | — | Required by guide | — |
| 24 | Confirm (accept) order | §4.5 | Accept | `PUT orders/:id/status` | **Present** (Accept on the card) | — | — | Required by guide | — |
| 25 | Add notes when confirming (e.g. dispatch date) | §4.5 | Not in O (farmer notes shown) | no provider-notes field | **Missing** in both | — | Drop from the guide (no backend field) | Nice-to-have | S (docs) |
| 26 | Update status: Processing → Ready/Shipped → Delivered (→ Completed) | §4.6 | `handleUpdateStatus` | statuses ACCEPTED … COMPLETED | **Present** (next step pinned in the dialog) | — | — | Required by guide | — |
| 27 | Tracking number when shipped | §4.6 ("if you have it") | Not in O | no field | **Missing** in both | — | Drop from the guide | Nice-to-have | S (docs) |
| 28 | Cancel or reject an order | §4.7 | Reject | status REJECTED/CANCELLED | **Present** (Decline with confirmation; Cancel in the dialog) | — | — | Required by guide | — |
| 29 | Mark paid (M-PESA code) | — (new; contract) | — | `paymentStatus: 'PAID', transactionReference` | **Present** (new) | Not in the guide | Add to the guide | Required (contract) | S (docs) |
| 30 | Customers list: name, phone, location, order count, last order | §6.2 | Table plus KPIs (total, active, new, revenue; avg order value, total spent) | `GET /inputs/customers`, `/customers/stats` | **Present** (name, phone, where, "n orders · last on date") | No total spent or KPIs | Optional: add total spent | Required by guide | S |
| 31 | Customers search (name, phone) | §6.3 | yes | `search` | **Present** | — | — | Required by guide | — |
| 32 | Customer detail: profile (name, contact, location) and order history | §6.4 | `InputCustomerDetails.tsx` (lifetime value, favourite category, timeline) | `customers/:id`, `customers/:id/orders` | **Partial**: phone and orders (57 lines); no location, lifetime value or favourite category | — | Add location and total spent | Required by guide | S |
| 33 | Payments page | — (new) | — | `/payments` | **Present** (More → Payments, `PaymentHistory.tsx` legacy) | `PaymentHistory.tsx` still has a fake CSV/PDF export (`console.log` TODO) | Remove the fake export button or implement CSV | Nice-to-have | S |
| 34 | Notifications for new orders | §7 | Bell | notifications | **Present** | — | — | Required by guide | — |
| 35 | Profile (personal, phone/email OTP, password) | §7 | `ProfileSettingsPage.tsx` | — | **Partial**: email change, business name and address missing (see farmer matrix #64–69) | — | See farmer matrix | Required by guide | S |

## Original features that were fake or non-functional
- `InputManagement.tsx`: errors used `alert()`; otherwise real.
- `PaymentHistory.tsx` (still in C under More → Payments): CSV/PDF export only calls `console.log` (#33). This fake has carried into the current build.

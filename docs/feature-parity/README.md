# Feature parity: user guides vs the redesigned app

Baseline = `docs/user-guides/*` (required features) + the original UI (branch
`audit/frontend-fixes-from-security-audit`). Compared against the redesigned app (branch
`ux/all-screens-integrated`, December 2026) and the backend's real capabilities. One matrix per role
in this folder; every row has: guide section, original behaviour (file), backend support, current
state, gap, recommendation, priority, effort (S ≤1 day, M 2–4 days, L ≥1 week or backend work).

## Counts

| Role | Rows | Present | Changed | Partial | Missing |
|---|---|---|---|---|---|
| Aggregation manager | 184 | 49 | 21 | 21 | 93 |
| Farmer (web) | 74 | 29 | 10 | 6 | 29 |
| Farmer USSD | 29 | 24 | 3 | 0 | 2 |
| Lead farmer | 23 | 17 | 2 | 2 | 2 |
| Buyer | 60 | 31 | 6 | 5 | 18 |
| Transport provider | 43 | 16 | 8 | 3 | 16 |
| Input provider | 35 | 22 | 5 | 2 | 6 |
| Extension officer | 39 | 23 | 2 | 7 | 7 |
| Staff | 53 | 32 | 2 | 6 | 13 |

"Missing" includes features the guide promises that the original UI never had, and features that
were fake in the original (alert()/TODO/hard-coded) — those are marked "Implement for real" or
"Drop (fake)" in the matrices, never "restore".

## Proposed restore plan (in priority order)

**Phase 1 — aggregation centre core (required, mostly M)**
1. Order page: "Receive at centre" (stock-in for farm-pickup orders) and "Quality check: approve / reject"; walk-in stock-in can link to an order.
2. Stock-in: shared optional grading matrix (weight range, colour 1–10, condition, freshness, days since harvest → recommended grade), catalogue varieties, no preset grade, optional farmer, batch code shown after saving, batch search/link, pickup notes visible.
3. Stock-out: editable quantity (max = order and batch), grade-mismatch warning, dispatch details (vehicle, driver name, driver phone, notes), stock-out without an order (local sale) and transfer to the main centre.
4. Receipts with batch QR for stock-in, dispatch and farmer pickup (built on the existing receipt component, working PNG/PDF/print).
5. Receive from Ward: fix destination centre, own satellites only, send transfer time, link to the satellite's dispatch, include in totals; fold the pending quality check into it.
6. Photos on stock-in/stock-out (backend DTO field + picker).
7. Inventory: fresh/aging/critical cards with tap-to-filter, variety/grade/status filters, search, batch detail (location, temperature, humidity).
8. Reports: orders fulfilled, farmer volumes, daily table, period comparison, custom range, ward transfers; CSV + PDF.
9. Farmers: detail with delivery history, "inactive 30 days" filter.
10. Today: today's in/out tiles, ageing summary, real alerts (capacity, ageing stock).

**Phase 2 — other roles' required gaps (mostly S–M)**
- Farmer: "My sales" page (from /analytics/farmer); pickup receipts + "my produce was collected"; sell form fields (collection centre, product type, harvest vs ready date, description, multiple photos); My produce tabs/filters/search and delete/withdraw; order search; USSD "My stock" and "update listing price".
- Buyer: "Spending" page (from /analytics/buyer); marketplace location filter, min price, price/rating sort; order search; "to rate" list.
- Transporter: edit/cancel pickup schedule, price on schedule, location/ETA notes on active jobs, receipts, earnings date filter.
- Input provider: product image, order search, customer location/total spent.
- Extension officer: Location summary rebuilt on officer analytics + real CSV; advisory SMS delivered/read counts; farmers filters (sub-county, ward, group); dashboard trend charts; area-scoped report export.
- Staff: village for farmers, ward for officers, lead-farmer multi-village picker, bulk-upload results CSV, delete user/group, activity log export, print-friendly/PDF reports.
- All roles: richer profile (location, address, business name, bank, bio, email change with OTP) and mount the existing push-notification settings.

**Phase 3 — needs backend work (L)**
- Split one order across several batches (backend allows one stock-out per order).
- Record who collected an order / buyer verification at hand-over.
- Write storage conditions; low-stock notifications.
- Real stock reservation for Buyer Matching (if kept).
- Recurring bulk requests with a scheduler (if kept).

**Documentation**: every guide needs updating to the new screens (landing pages, menu names, merged screens, Payments/Advice/Home, USSD numbering) regardless of what is restored.

## Product decisions needed
1. RFQ + negotiation: drop as a duplicate of sourcing requests + offers (recommended) or rebuild end-to-end (L)?
2. Inventory age bands: guide (<5 / 5–7 / >7 days) or current (≤3 / 4–6 / ≥7)?
3. Sell form date: harvest date, expected ready date, or both?
4. Buyer matching: read-only "which batches can fill this order / shortfall" view in Orders (M) or real reservation (L)?
5. Recurring bulk requests: build with a scheduler (frontend S + backend M) or drop from the guide?
6. Analytics pages: one simple page per role (recommended) vs restoring the original chart dashboards?

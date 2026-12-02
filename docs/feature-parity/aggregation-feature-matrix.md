# Aggregation Manager: feature-parity matrix

Read-only review, 2026-12-02. Nothing was edited or committed.

**Sources compared**

| Tag | What | Where |
|---|---|---|
| Guide | Requirement baseline | `docs/user-guides/USER_GUIDE_AGGREGATION_MANAGER.md` (sections §1–§11), plus `docs/ospf-system/AGGREGATION_CENTER_HIERARCHY.md` (Hier), `DASHBOARD_VISUALIZATION_SPECIFICATION.md` §5 (Viz), `REPORTING_AND_VISUALIZATION_GUIDE.md` §3.3 (Rep), `ofsp-technical-proposal-part2.md` §5.2 (Prop) |
| O | Original UI | branch `audit/frontend-fixes-from-security-audit` (the same as `claude/eloquent-clarke-5k5zns` apart from the measured-weight confirm dialog, the stock-out batch picker, and the inventory treemap/heatmap that the audit branch had already removed). Paths are `src/pages/aggregation/<File>.tsx:line` unless shown otherwise |
| C | Current UI | branch `ux/all-screens-integrated` at `/home/user/ospf-frontend`. Pages are in `src/pages/aggregation/`, shared pieces in `src/components/ops/aggregation.tsx` (`ops/aggregation`) and `src/components/ops/kit.tsx`, the API layer in `src/services/opsApi.ts` |
| BE | Backend | `/home/user/wt/be-ux-final-polish-centre-info-and-officer-access`. `agg.svc` = `src/modules/aggregation/aggregation.service.ts`, `agg.ctl` = `aggregation.controller.ts`, `StockDTO` = `dto/create-stock-transaction.dto.ts`. Validation runs with `whitelist + forbidNonWhitelisted` (`src/app.setup.ts:75`) |

**In-flight branches:** `ux/field-fixes-landing-offline-notifications` has uncommitted copy-only edits to `ReceiveFromWard.tsx` ("Grading guide" wording) and `StockTransactionHistory.tsx`, and small `ops/kit.tsx` and `ops/inputs.tsx` edits. `ux/desk-pages-officer-staff-admin` changes no aggregation pages. It adds `components/ops/DeskChart.tsx`, which Reports could reuse, and it **deletes `src/lib/export-report-pdf.ts`**. That matters if PDF export is restored. Neither branch changes the gaps below.

**Method:** static code reading of all three trees. The apps were **not** run. One defect is inferred from code and should be checked at runtime: R-E3, Receive-from-Ward sending to the wrong destination centre.

**Status key (Current column):** Present = equivalent or better. Changed = done differently, but the need is met. Partial = some of it is missing. Missing = not available. "New" rows exist only in the current UI and are not counted toward parity.
**Priority:** Req = required by the user guide (or by the hierarchy doc or proposal where noted). Nice = nice-to-have.
**Effort:** S ≤ 1 day, M 2–4 days, L ≥ 1 week or needs backend work.

---

## A. Navigation and screens

| # | Feature | Guide section | Original (page + behaviour, file:line) | Backend support | Current state + where | Gap | Recommendation | Priority | Effort |
|---|---|---|---|---|---|---|---|---|---|
| A1 | "My Dashboard" menu item / landing page | §1.3, §2 | `AggregationManagerDashboard.tsx`; sidebar `components/layout/RoleBasedSidebar.tsx:96` | n/a | **Changed**: "Today" (`AggregationToday.tsx`; `lib/navigation.ts:192-199`); `/dashboard/aggregation` redirects there (`App.tsx:199`) | Name and content differ (see section B) | Keep Today, and update the guide wording | Req | S |
| A2 | Stock In menu item | §2 | `RoleBasedSidebar.tsx:97` | n/a | **Present**: bottom nav (`navigation.ts:194`) | none | — | Req | — |
| A3 | Receive from Ward menu item | §2 | `RoleBasedSidebar.tsx:98` | n/a | **Present**: under More (`navigation.ts:201`) | Moved to More | — | Req | — |
| A4 | Stock Out menu item | §2 | `RoleBasedSidebar.tsx:99` | n/a | **Present**: under More (`navigation.ts:202`), but the page is now a list (F1) | Moved to More | Consider moving Stock Out back to primary nav for main centres | Req | S |
| A5 | Order Processing menu item | §2 | `RoleBasedSidebar.tsx:100` | n/a | **Present**: "Orders" (`navigation.ts:195`) | Renamed | — | Req | — |
| A6 | Buyer Matching menu item / route | §2, §7 | `BuyerDemandMatching.tsx`; route `App.tsx:218`; menu `RoleBasedSidebar.tsx:102` | none (no allocation endpoint) | **Missing**: the route redirects to Today (`App.tsx:218`); not in the menu | The whole screen is gone (section H) | Merge into Orders (see H7) | Req | M |
| A7 | Inventory menu item | §2 | `RoleBasedSidebar.tsx:103` | n/a | **Present**: "Stock" (`navigation.ts:196`) | Renamed | — | Req | — |
| A8 | Reports menu item | §2 | `RoleBasedSidebar.tsx:104` | n/a | **Present**: under More | — | — | Req | — |
| A9 | Farmers menu item | §2 | `RoleBasedSidebar.tsx:105` | n/a | **Present**: under More | — | — | Req | — |
| A10 | Quality Checks screens (list, new, detail) | (not in guide menu); Prop §5.2; Viz §5.4 | Routed but hidden from the menu: `App.tsx:215-217`, menu line commented out `RoleBasedSidebar.tsx:101` | `GET/POST /aggregation/quality-checks` (`agg.ctl:238-268`) | **Missing**: `quality-checks/*` redirects to Orders (`App.tsx:217`) | The backend's "Secondary Quality Check Required" notification (`agg.svc:1403-1412`, actionUrl `/aggregation/quality-checks?transactionId=`) now leads nowhere | Merge the check into transfer receipt (E14) and the order page (G21). Fix the deep link | Nice (needed for E14/G21) | M |
| A11 | Storage Management page | Prop §5.2 "Storage management" | `StorageManagement.tsx`; route `App.tsx:213` (not in menu) | inventory fields `temperature`, `humidity`, `location`, `storageDuration` (read-only) | **Missing**: redirects to Inventory (`App.tsx:215`) | Per-batch storage duration, temperature and humidity table is gone | Merge into Inventory batch detail (I10) | Nice | S |
| A12 | Capacity Management page | Prop §5.2 "Capacity management" | `CapacityManagement.tsx`; route `App.tsx:214` (not in menu) | `AggregationCenter.totalCapacity` / `currentStock` | **Missing**: redirects to Inventory (`App.tsx:216`) | Utilisation %, status band and variety % are gone | Merge into Inventory header (I16) | Nice | S |
| A13 | Stock transaction history page | — | `StockTransactionHistory.tsx`: **unrouted** in the original too | `GET /aggregation/stock-transactions` with filters (`agg.ctl:97-118`) | **Missing**: file still exists and is unrouted (legacy context) | Never reachable in either version | Drop the page. Recent lists and the Reports CSV cover it | Nice | — |
| A14 | Wastage Tracking page | Prop §5.2 "Wastage tracking" | `WastageTracking.tsx`: **unrouted** in the original | `GET/POST /aggregation/wastage` | **Changed**: "Record loss" on Inventory (`InventoryManagement.tsx:104,142-222`); history only as "lost kg" in Reports | See I19/I20 | — | Nice | — |
| A15 | Centre selector (manager of several centres) | §1.3 | Per page, from `AggregationContext` (e.g. `OrderProcessing.tsx:185-207`) | `GET /aggregation/centers` | **Present**: `CenterPicker` (`ops/aggregation.tsx:90-99`), shared across pages through sessionStorage. **Not rendered on Farmers** (`FarmersCRM.tsx:23`) | Farmers cannot switch centre | Add `CenterPicker` to Farmers | Req | S |

## B. Dashboard / Today (Guide §2; Viz §5.1; Rep §3.3)

| # | Feature | Guide section | Original (file:line) | Backend support | Current state + where | Gap | Recommendation | Priority | Effort |
|---|---|---|---|---|---|---|---|---|---|
| B1 | Current stock (kg) | §2, Viz 5.1 | `dashboard/AggregationManagerDashboard.tsx:405-406` (sum of inventory) | `center.currentStock`; `/analytics/aggregation-manager` | **Present**: `AggregationToday.tsx:71-98` | — | — | Req | — |
| B2 | Capacity utilisation % with progress bar | Viz 5.1 | `…Dashboard.tsx:407-414`. Falls back to a **hard-coded 5000 kg** capacity (`:190`) | `totalCapacity` | **Changed**: shows "of N kg capacity" as text (`AggregationToday.tsx:89-93`); no % and no bar | No % and no colour zones | Add % and a bar to the stock tile. Do not restore the 5000 kg fallback | Nice | S |
| B3 | Today's In (kg) and number of farmers | Viz 5.1; Rep 3.3 | `…Dashboard.tsx:419-425` (client-side from transactions) | `/aggregation/stock-transactions?dateFrom=`; `/analytics/aggregation-manager` (`analytics.service.ts:2807+`) | **Missing** | Manager cannot see today's intake | Restore in the new design as a tile on Today | Req (Viz/Rep) | S |
| B4 | Today's Out (kg) and number of orders | Viz 5.1 | `…Dashboard.tsx:426-432` | as B3 | **Missing** | — | Restore in the new design with B3 | Req (Viz/Rep) | S |
| B5 | Capacity gauge chart | Viz 5.1 | `…Dashboard.tsx:439-455` | as B2 | **Missing** | Duplicates B2 | Drop (duplicate of B2) | Nice | — |
| B6 | Stock by variety chart | Viz 5.1 | `…Dashboard.tsx:457-465` (HorizontalBarChart) | inventory | **Changed**: kg-per-variety facts on Inventory (`InventoryManagement.tsx:69-73`) | Not on the landing page; no chart | Keep on Inventory | Nice | — |
| B7 | Stock movement chart (7-day in/out line) | Viz 5.1 | `…Dashboard.tsx:468-477` | stock-transactions | **Missing** | No trend view anywhere (see K10) | Merge into Reports (K10) | Nice | M |
| B8 | Stock ageing summary (fresh/aging/critical kg) | §8.2, Viz 5.1 | `…Dashboard.tsx:479-510` | inventory `stockInDate` | **Missing** on Today; Inventory shows only a per-batch chip | No "old stock" signal on the landing page | Restore as a line on Today ("N kg older than 7 days"), linked to filtered Inventory (I2/I3) | Req | S |
| B9 | Quality today pie (grade split) | Viz 5.1 | `…Dashboard.tsx:512-518` | quality-checks / stock-in grades | **Missing** | — | Drop for now; possibly later in Reports | Nice | M |
| B10 | Alerts: critical stock and capacity | Viz 5.1; Prop §5.2 "alert for aging stock", "alert when approaching capacity" | `…Dashboard.tsx:522-538`. **Fake text**: titles hard-coded as "150 kg critical stock" and "Capacity at 70%" whatever the real numbers | none (no stock alerts in BE) | **Missing** | No alerts | Implement for real: a banner on Today from real ageing and capacity numbers | Req (Prop) | S |
| B11 | Recent stock activity list | Viz 5.1 | `…Dashboard.tsx:542-610` | stock-transactions | **Changed**: "Recent" lists on Stock In (`StockInForm.tsx:74-104`) and Stock Out (`StockOutForm.tsx:76-108`) | Not on the landing page | Keep as is | Nice | — |
| B12 | Quick actions: Stock In / Stock Out buttons | §2 | `…Dashboard.tsx:386-393` | n/a | **Changed**: bottom nav and More menu | — | — | Nice | — |
| B13 | Pending actions panel (QC pending count, capacity alert) | — | `…Dashboard.tsx:612-700` | quality-checks | **Changed**: replaced by work queues (B14) | QC pending count is gone (QC is gone) | See A10 | Nice | — |
| B14 | **New:** work queues: deliveries to weigh (inline confirm), orders to release, orders to prepare | §3.11, §6 | — | stock-transactions, orders | New in current (`AggregationToday.tsx:31-145`) | — | Keep (improvement) | — | — |

## C. Stock In: pending confirmations from pickup / transport (Guide §3.11)

Pending stock-ins are created by `POST /transport/pickup-slots/bookings/:id/confirm` (`transport.service.ts:1483-1500`, status `PENDING_CONFIRMATION`, with batchId, qrCode, photos and notes). The manager is notified (`transport.service.ts:1528`).

| # | Feature | Guide section | Original (file:line) | Backend support | Current state + where | Gap | Recommendation | Priority | Effort |
|---|---|---|---|---|---|---|---|---|---|
| C1 | List of pending stock-ins awaiting confirmation | §3.11 | `StockInForm.tsx:654-745` (`getStockTransactions` with status `PENDING_CONFIRMATION`, `:356-373`) | `GET /aggregation/stock-transactions?status=PENDING_CONFIRMATION&type=STOCK_IN` | **Present**: `StockInForm.tsx:56-72`, and also on Today (`AggregationToday.tsx:108-118`) | — | — | Req | — |
| C2 | Pending card details: batch ID, farmer, variety, declared qty, declared grade, notes | §3.11 | `StockInForm.tsx:672-704` | tx fields `batchId`, `notes` (pickup booking id and weight) | **Partial**: farmer, variety, declared kg, arrival time and a call link (`ops/aggregation.tsx:142-174`). **No batch ID, no notes**; declared grade appears only as the preselected grade | Manager cannot tie the delivery to the farmer's pickup receipt or batch | Restore batch code and notes as a secondary line on the card | Req | S |
| C3 | Confirm with **measured weight** | §3.11 | Confirm dialog `StockInForm.tsx:1534-1590` (weight required, `:383-387`) | `POST /aggregation/stock-transactions/:id/confirm {actualQuantity}` (`confirm-stock-transaction.dto.ts`) | **Present**: inline weight field (`ops/aggregation.tsx:153-157,121-139`) | — | — | Req | — |
| C4 | Assessed grade on confirm | §3.11 | `StockInForm.tsx:1564-1576` | `qualityGrade` on confirm | **Present**: inline A/B/C (`ops/aggregation.tsx:158-161`) | Defaults to the declared grade or "B" | Fine | Req | — |
| C5 | Confirmation notes | — | not in original | `notes` on the confirm DTO | **Missing** (both) | Discrepancies (short weight, mixed grade) cannot be recorded | Add an optional note field | Nice | S |
| C6 | Grading matrix when confirming a pickup | §3.7 (by analogy) | not in original | not on the confirm DTO; possible through `POST /aggregation/quality-checks {transactionId,…}` | **Missing** (both) | No structured grading for pickup deliveries, which are the main intake path | Add an optional "Grade with the matrix" panel (shared component D13–D20) that pre-sets the grade | Nice | M |
| C7 | Reject with a mandatory reason | §3.11 | Reject dialog `StockInForm.tsx:1593-1620` | `POST …/:id/reject {reason}`. Farmer is notified (`agg.svc:1074`) | **Present (improved)**: reason chips plus free text (`ops/aggregation.tsx:197-264`) | — | — | Req | — |
| C8 | Pickup photos visible to the manager | — | not shown in original | tx `photos` (stored at pickup) | **Missing** (both). `StockTx` type has no `photos` (`opsApi.ts:82-100`) | Manager cannot compare against the photos taken at pickup | Show thumbnails on the card when present | Nice | S |
| C9 | Receipt / QR after confirming a pickup | §3.10 | none on confirm | the batch already has a `qrCode` | **Missing** (both) | — | Offer "Print receipt" after confirming (reuse D27) | Nice | S |
| C10 | **New:** call farmer from the card | — | — | — | New (`ops/aggregation.tsx:174`) | — | Keep | — | — |

## D. Stock In: manual / walk-in record (Guide §3.2–§3.10, §11)

| # | Feature | Guide section | Original (file:line) | Backend support | Current state + where | Gap | Recommendation | Priority | Effort |
|---|---|---|---|---|---|---|---|---|---|
| D1 | "New stock in" entry point and form | §3.2 | Full-page form with sections (`StockInForm.tsx:747-1500`) | `POST /aggregation/stock-in` (`agg.svc:1101`); creates a CONFIRMED tx, the inventory row and a listing upsert | **Changed**: "Record walk-in" dialog (`StockInForm.tsx:47-50,120-241`) | Simplified to farmer, variety, kg, grade and notes | Keep the dialog. Add the optional sections below as expandable "More details" (batch / order / grading / photos) | Req | — |
| D2 | **Batch search** (full-text by batch ID or farmer name) | §3.3 | `StockInForm.tsx:431-474` (debounced `searchBatches`), dropdown `:751-880` | `GET /aggregation/batches/search?q=` (`agg.ctl:120`, `agg.svc:540-575`; batchId, qrCode, farmer) | **Missing** | Cannot add to or continue an existing batch; every walk-in creates a new batch | Restore in the new design (search field with result list in the dialog) | Req | M |
| D3 | Select batch to prefill variety, qty, grade, farmer, order and matrix | §3.3 | `handleSelectBatch` `StockInForm.tsx:477-497` | BE resolves the farmer from the previous batch record (`agg.svc:1195-1202`) | **Missing** | as D2 | Restore with D2 | Req | (in D2) |
| D4 | Batch ID: auto-generated **or** manual reference | §3.3 | Client-generated `BATCH-<ts>-<rand>` when empty (`StockInForm.tsx:529-533,561`); summary shows "Will be generated" (`:1393-1396`) | `batchId` optional; server generates if absent (`agg.svc:1207`) | **Partial**: server generates; no field for a manual reference; code shown only in the Recent table (priority-2 column, `StockInForm.tsx:98`) and not after saving | Manager cannot write the batch code on the bags | Show the batch code in the success state or receipt (D27). Add an optional "Batch reference" field | Req | S |
| D5 | Farmer search by name or phone (live) | §3.4 | `StockInForm.tsx:282-353` (`/aggregation/farmers/search`), section `:990-1084` | `GET /aggregation/farmers?centerId&search` (centre directory incl. assigned farmers) and `/aggregation/farmers/search` (phone-normalised) | **Present**: `StockInForm.tsx:124-130,196-215` (`opsApi.ts:180-200`) | Directory scoped to the centre (better) | — | Req | — |
| D6 | Farmer **optional** (direct delivery) | §3.4 "(optional)" | Optional; farmer from the batch if not chosen (`StockInForm.tsx:570-571`) | `farmerId` optional | **Changed**: farmer **mandatory** (`StockInForm.tsx:142`) | Cannot record stock without a farmer (e.g. continuing a batch, unknown walk-in) | Keep "required unless a batch or order is linked" once D2/D7 are back | Req | S |
| D7 | **Link to order** (search by order ID or buyer name) | §3.5 | `StockInForm.tsx:190-279` (`searchOrders`), card `:884-988` | `GET /aggregation/orders/search?q=`; stock-in `orderId` binds the order to the centre, moves IN_TRANSIT to AT_AGGREGATION and replaces an UNGRADED listing grade (`agg.svc:1155-1189,1214-1227`; UX contract "Listing quality grade is optional") | **Missing** | Farm-pickup orders (lifecycle path B) can never reach AT_AGGREGATION from the UI (see G21) | Restore in the new design as "This delivery is for order…", with search | Req | M |
| D8 | Order selection prefills variety, qty and grade; clears farmer | §3.5 | `handleSelectOrder` `StockInForm.tsx:259-273` | farmer taken from the order server-side | **Missing** | as D7 | Restore with D7 | Req | (in D7) |
| D9 | Variety from the commodity catalogue | §3.6 | `useCatalog()` active varieties (`StockInForm.tsx:61-63,1095-1110`) | free text ≤100 chars | **Changed**: **hard-coded** `["KENYA","SPK004","KAKAMEGA","KABODE","OTHER"]` (`StockInForm.tsx:27`) | Catalogue changes made by staff are ignored; "OTHER" is accepted | Use the catalogue (as the original did) | Req | S |
| D10 | Grade A / B / C | §3.6 | Set only from the matrix recommendation or a batch/order prefill; no manual selector (`StockInForm.tsx:1247-1314`); required (`:542`) | `qualityGrade` enum A/B/C (required) | **Present, with risk**: dropdown **preset to "B"** (`StockInForm.tsx:134`) | A grade can be saved without being assessed | No default. Require an explicit pick or the "Apply recommended grade" result | Req | S |
| D11 | Quantity (kg) | §3.6 | `StockInForm.tsx:1113-1125` | `quantity` > 0, ≤ max | **Present**: "Weighed kg" (`StockInForm.tsx:221-224`) | — | — | Req | — |
| D12 | Unit selection | §3.6 "Quantity and unit (e.g. kg)" | kg only | kg only | **Present** (kg only, same as original) | — | — | Nice | — |
| D13 | Grading matrix: **weight range** | §3.7 | `StockInForm.tsx:1143-1163` | `weightRange` (StockDTO) | **Missing** | Matrix data no longer captured at walk-in | Restore in the new design as one shared `GradingMatrixFields` component used by Stock In, Receive from Ward and the pickup confirm (C6) | Req | M |
| D14 | Grading matrix: colour intensity 1–10 | §3.7 | `StockInForm.tsx:1165-1188` (slider) | `colorIntensity` int 1–10 | **Missing** | as D13 | as D13 | Req | (in D13) |
| D15 | Grading matrix: physical condition | §3.7 | `StockInForm.tsx:1190-1211` | `physicalCondition` | **Missing** | as D13 | as D13 | Req | (in D13) |
| D16 | Grading matrix: freshness | §3.7 | `StockInForm.tsx:1212-1232` | `freshness` | **Missing** | as D13 | as D13 | Req | (in D13) |
| D17 | Grading matrix: days since harvest | §3.7 | `StockInForm.tsx:1233-1243` | `daysSinceHarvest` 0–365 | **Missing** | as D13 | as D13 | Req | (in D13) |
| D18 | Grade recommendation (grade, confidence, explanation) | §3.7 | `StockInForm.tsx:1247-1296` (`calculateGradeFromMatrix`, still in `src/data/gradingMatrix.ts:252`) | client-side logic | **Missing** | — | Restore with D13 (logic still exists) | Req | (in D13) |
| D19 | "Apply Recommended Grade" button | §3.7 | `StockInForm.tsx:1276-1291` | — | **Missing** | — | Restore with D13 | Req | (in D13) |
| D20 | Grading matrix guide dialog | §4.5 (and Stock In in O) | `StockInForm.tsx:1131-1141,1519-1530` (`components/quality/GradingMatrixGuide.tsx`, still present) | — | **Missing** in Stock In | — | Restore as a "How to grade" link in D13 | Nice | S |
| D21 | Matrix **optional** per guide | §3.7 "(optional)" | Original made it **mandatory** (`StockInForm.tsx:546-550`) | optional on the BE | n/a | — | When restoring, keep it optional (guide), as Receive-from-Ward makes it (§4) | Req | — |
| D22 | **Photos** (PNG/JPG ≤10 MB, multiple, remove) | §3.8; Prop §5.2 "Photo documentation" | UI upload `StockInForm.tsx:499-527,1329-1382` to `/upload`. **Fake persistence**: `toCreateStockTransactionDto` (O `services/aggregationService.ts:425-450`) drops `photos`, and StockDTO has **no `photos` field** (BE would 400 on it), so the photos were never saved | `StockTransaction.photos String[]` column exists (`schema.prisma:1590`), but there is **no DTO field**. `POST /aggregation/quality-checks` accepts `photos[]` (≤20) | **Missing** | No photo evidence at intake | **Implement for real**: add `photos?: string[]` to `CreateStockTransactionDto` (BE, S), then a photo picker in the dialog (reuse the farmer Sell upload) | Req | M |
| D23 | Notes | §3.9 | `StockInForm.tsx:1317-1326` | `notes` ≤2000 | **Present**: `StockInForm.tsx:229-234` | — | — | Req | — |
| D24 | Live summary (batch, order, farmer, variety, qty, grade, photo count) | — | `StockInForm.tsx:1384-1452` | — | **Changed**: one-sentence summary (`StockInForm.tsx:236-238`) | Order, batch and photo count not shown (because those features are missing) | Extend once D2/D7/D22 return | Nice | S |
| D25 | Instructions card | — | Static tips `StockInForm.tsx:1483-1497` | — | **Missing** | Static text only | Drop (help content) | Nice | — |
| D26 | Submit adds stock to inventory | §3.10 | `recordStockIn` via context | CONFIRMED tx, InventoryItem upsert, listing upsert (`agg.svc:1240-1300`) | **Present**: `aggApi.createStockIn` (`StockInForm.tsx:147-155`) | — | — | Req | — |
| D27 | **Receipt** with QR (view, print, download) | §3.10, §11; Prop "Receipt generation … QR code for verification" | `ReceiptGenerator` dialog `StockInForm.tsx:1503-1516`; QR opens `/verify?batch=` (real: `VerifyBatchPage`, `GET /traceability/batch/:identifier`). **Download was fake**: the page passed `onDownload` = `console.log` with a TODO, which overrides the component's real PNG/PDF export. **Print** = `window.print()` (prints the whole page, not the receipt) | `/traceability/batch/:identifier`; tx `qrCode = QR-<batchId>` (`agg.svc:1208`) | **Missing**: only a toast (`StockInForm.tsx:156-158`). `ReceiptGenerator` still exists (`src/components/receipts/ReceiptGenerator.tsx`) | Farmer gets no receipt and manager gets no QR label | **Restore in new design**: after save, show a receipt sheet with QR, Print and Download. Do **not** pass `onDownload`/`onPrint`, so the component's working html2canvas/jsPDF and react-to-print code runs | Req | M |
| D28 | Generated batch ID and QR shown after submit | §3.10 | Summary `StockInForm.tsx:1433-1449` | as D27 | **Missing** | — | Part of D27 | Req | (in D27) |
| D29 | **New:** recent stock-ins list with status (confirmed / rejected) | — | — | stock-transactions | New (`StockInForm.tsx:74-104`) | Shows STOCK_IN only, not TRANSFER (see E15) | Keep; include TRANSFER | — | S |
| D30 | Stock-In header stats (Today's In, farmers, average quality) | Viz §5.2 | not in O | stock-transactions | **Missing** (both) | — | Optional, with B3 | Nice | S |

## E. Receive from Ward (satellite to main transfer) (Guide §4; Hier)

The current page is the **legacy page, largely unchanged** (`src/pages/aggregation/ReceiveFromWard.tsx`, 790 lines; only cosmetic diffs from O). It still uses `AggregationContext`/`aggregationService` instead of `ops/*`.

| # | Feature | Guide section | Original (file:line) | Backend support | Current state + where | Gap | Recommendation | Priority | Effort |
|---|---|---|---|---|---|---|---|---|---|
| E1 | Screen reachable | §4.1–4.2 | `ReceiveFromWard.tsx`; route `App.tsx:208` | `POST /aggregation/stock-in {sourceCenterId}` creates a TRANSFER tx (`agg.svc:1113-1150`) | **Present** (legacy design, English only) | Not in the new design system or i18n | Restore in new design: rebuild on the shared intake form (D-section components) | Req | M |
| E2 | Source satellite centre dropdown (satellite only) | §4.3 | `ReceiveFromWard.tsx:96-100,271-300` (`fetchCenters({centerType:'satellite'})`) | `GET /aggregation/centers?centerType=SATELLITE`; centre has `mainCenterId` / `satelliteCenters` | **Partial**: lists **all** satellites in the system, not only those linked to my main centre | Wrong centres selectable | Filter by `mainCenterId === myCentre.id` | Req | S |
| E3 | Destination = my main centre | §4 | **Bug (both)**: `centerId: selectedCenter?.id \|\| centers[0]?.id` (`ReceiveFromWard.tsx:175`), but `centers` was just replaced by the satellite list (`:96`) and no page sets `selectedCenter` | BE: "Transfers can only be received at a MAIN centre" (`agg.svc:1117`) plus `assertManagesCenter` | **Partial (likely broken)**: same code as O | Submissions probably fail (400/403) or target a satellite. **Verify at runtime** | Fix: destination from `useMyCenter()`; block when my centre is not MAIN | Req | S |
| E4 | Batch ID (search or enter) | §4.4 | Free-text input `ReceiveFromWard.tsx:313-320` | batch search endpoint exists | **Partial**: entry only, no search | — | Use batch search (D2), or pick the satellite stock-out (E8) | Req | S |
| E5 | Transfer date and time | §4.4 | Inputs `ReceiveFromWard.tsx:325-343` | **No field** on StockDTO; not sent | **Partial (fake field)**: captured but **never sent** or saved | User thinks the date is recorded | Implement for real: put it in notes or add a BE field. Otherwise drop the fields | Req | S |
| E6 | Variety (catalogue) | §4.4 | `ReceiveFromWard.tsx:347-362` | `variety` | **Present** | — | — | Req | — |
| E7 | Quantity (kg) | §4.4 | `ReceiveFromWard.tsx:365-375` | ≤ quantity released at source, but only when `transferTransactionId` is given (`agg.svc:1130-1147`) | **Present**; no server cross-check because E8 is missing | Can receive more than was sent | Gets fixed by E8 | Req | — |
| E8 | Link to the satellite's dispatch (`transferTransactionId`) | Hier "Batch transfer with updated inventory records" | not in O | `transferTransactionId` validated against the source centre's STOCK_OUT; farmer carried over (`agg.svc:1130-1150`) | **Missing** (both) | Transfer not reconciled with the satellite's stock-out; no farmer traceability | Implement for real: "Pick the dispatch from <satellite>" (list the satellite's recent stock-outs) | Req (Hier) | M |
| E9 | Grading matrix (secondary verification), recommendation, guide dialog | §4.5 | `ReceiveFromWard.tsx:378-565,775-790` | matrix fields on StockDTO | **Present** (legacy UI) | — | Move to the shared component (D13) | Req | (in E1) |
| E10 | Transport details: transporter name, vehicle number | §4.6 | `ReceiveFromWard.tsx:571-595`; joined into `notes` (`:189`) | notes only | **Present** (unstructured) | Not searchable or reportable | Keep in notes; structured fields only if a BE field is added | Req | — |
| E11 | Photos | §4.7 | UI upload `ReceiveFromWard.tsx:110-140,599-647`. **Not persisted** (dropped by the DTO mapper, as D22) | as D22 | **Partial (fake)**: same as O | Photos silently discarded | Implement for real with D22 | Req | (in D22) |
| E12 | Notes | §4.7 | `ReceiveFromWard.tsx:650-657` | notes | **Present** | — | — | Req | — |
| E13 | Receipt with QR | §4.8 | `ReceiveFromWard.tsx:760-772`: receipt dialog; **download fake** (`onDownload` = `console.log`), print = `window.print` | traceability | **Present (legacy, same fakes)** | Download buttons do nothing | Remove the `onDownload`/`onPrint` overrides (as D27) | Req | S |
| E14 | Secondary quality check for transfers | Hier "Main center processes and grades" | QC page existed but was hidden; no link from the transfer | BE auto-creates a pending QC and notifies "Secondary Quality Check Required" (`agg.svc:1385-1412`) | **Missing**: QC routes redirect (`App.tsx:217`) | The task the BE creates cannot be completed | Merge into the transfer receipt: the matrix captured in E9 completes the check (POST `/aggregation/quality-checks` with `transactionId`) | Nice | M |
| E15 | Transfers visible in Stock In "recent" and in Reports | §8, §9 | O Reports counted `stock_in` only | tx `type = TRANSFER` | **Missing**: Stock In lists `type: "STOCK_IN"` (`StockInForm.tsx:35`); Reports count only STOCK_IN and STOCK_OUT (`Reports.tsx:57-59`) | Ward receipts vanish from lists and totals | Include TRANSFER in both | Req | S |

## F. Stock Out (Guide §5; Prop §5.2 stock-out flow; Hier)

The current Stock Out page lists orders ready to release plus recent stock-outs (`StockOutForm.tsx:1-111`). The actual dispatch is the **Release dialog** on the order page (`AggregationOrderDetails.tsx:217-320`).

| # | Feature | Guide section | Original (file:line) | Backend support | Current state + where | Gap | Recommendation | Priority | Effort |
|---|---|---|---|---|---|---|---|---|---|
| F1 | "New stock out" form | §5.2 | Full form `StockOutForm.tsx:337-765` | `POST /aggregation/stock-out` (`agg.svc:1526`) | **Changed**: pick an order, then Release on the order page | Same outcome for order dispatch | Keep the flow. Add the missing dispatch fields to the Release dialog | Req | — |
| F2 | Search order by ID or buyer name | §5.3 | Server search `searchOrders` (`StockOutForm.tsx:132-170,353-470`) | `GET /aggregation/orders/search` (only orders without a stock-out, `agg.svc:672`) | **Present**: client filter of release-ready orders (`StockOutForm.tsx:38-58`) | Only release-ready orders are searchable (intended) | — | Req | — |
| F3 | Selecting an order fills in the buyer | §5.3 | `handleSelectOrder` `StockOutForm.tsx:172-185` | buyer derived from the order (`agg.svc:1656-1660`) | **Present** (server-derived; buyer shown on the order page) | — | — | Req | — |
| F4 | Batch to dispatch from | §6.4; O added it | Select of inventory batches with kg (`StockOutForm.tsx:78-97,481-498`) | `batchId` (inferred when omitted) | **Present**: batch select, FIFO-sorted, preferred = listing batch or first sufficient batch (`AggregationOrderDetails.tsx:233-247,295-311`) | — | — | Req | — |
| F5 | Batch filter by variety **and grade** | §6.4 "matches variety and grade" | O listed all batches | — | **Partial**: filters variety only (`AggregationOrderDetails.tsx:238`); grade then comes from the batch | A grade-A order can be filled from a grade-C batch without warning | Sort and flag batches whose grade ≠ order grade | Req | S |
| F6 | Variety | §5.4 | `StockOutForm.tsx:500-516` | derived from the batch server-side | **Present** (from the order) | — | — | Req | — |
| F7 | **Quantity editable**, cannot exceed available stock | §5.4 | Editable; client check vs batch kg (`StockOutForm.tsx:234-237,518-531`) | `quantity` ≤ order qty and ≤ batch qty (`agg.svc:1586-1588,1645-1648`) | **Partial**: quantity **fixed to the full order quantity, read-only** (`AggregationOrderDetails.tsx:234,313-316`); no client check vs batch | Cannot dispatch a short or partial quantity when the batch has less. Release fails with a server error | Make quantity editable (default = order qty, max = min(order, batch)) and show remaining | Req | S |
| F8 | Partial fulfilment from **multiple batches** / several dispatches for one order | — (ops need) | not supported in O (single batch) | **Not supported**: one stock-out per order (`stockOutRecorded` claim, `agg.svc:1576-1578,1670-1675`) | **Missing** (both) | Large orders spanning batches cannot be released | Needs a BE change (allow N stock-outs until the quantity is met), then multi-row release | Nice | L |
| F9 | Quality grade on dispatch | §5.4 | Select (`StockOutForm.tsx:534-565`) | ignored for batch stock-outs (taken from the batch) | **Present** (derived from the batch, `AggregationOrderDetails.tsx:260`) | — | — | Req | — |
| F10 | **Vehicle details** | §5.5; Prop "Log … Vehicle details" | Input `StockOutForm.tsx:577-583`; saved **only inside `notes`** (`:257`) | no field; `notes` ≤2000 | **Missing** | No record of the vehicle that took the produce | Restore in new design: Release dialog "Dispatch details" (vehicle, driver, phone) written to notes (S). Structured BE fields are optional (M) | Req | S |
| F11 | **Driver name** | §5.5 | `StockOutForm.tsx:587-593` (into notes) | notes | **Missing** | as F10 | as F10 | Req | (in F10) |
| F12 | **Driver phone** | §5.5 | `StockOutForm.tsx:596-603` (into notes) | notes | **Missing** | as F10 | as F10 | Req | (in F10) |
| F13 | Dispatch notes | §5.5 | `StockOutForm.tsx:607-614` | notes | **Missing** | — | Add to the Release dialog | Req | S |
| F14 | Dispatch photos | §5.6; Prop "Capture images at stock in/out" | UI `StockOutForm.tsx:187-220,622-675`; **never persisted** (dropped by the mapper / no DTO field) | as D22 | **Missing** | — | Implement for real with D22 | Req | S (after D22) |
| F15 | Summary panel | — | `StockOutForm.tsx:678-745` | — | **Changed**: dialog sentence (`AggregationOrderDetails.tsx:289`) | — | — | Nice | — |
| F16 | **Receipt** with QR after dispatch | §5.7 | `StockOutForm.tsx:288-304,766-781`. **Broken QR**: `QR-<transaction uuid>` sent to `/verify` as a batch. **Fake download** (`onDownload` = `console.log`) | traceability by batch; tx `transactionNumber` | **Missing**: toast only (`AggregationOrderDetails.tsx:203-209`) | No dispatch note for the driver or buyer | Restore in new design: dispatch receipt (order, buyer, batch QR, kg, vehicle and driver), with working print and download | Req | M |
| F17 | Order status updates on dispatch | §5.7 | via BE | READY_FOR_COLLECTION to RELEASED; QUALITY_APPROVED to OUT_FOR_DELIVERY; buyer and farmer notified (`agg.svc:1732-1790`) | **Present** | — | — | Req | — |
| F18 | Stock out **without an order** (local sale, walk-in buyer) | §5 essence "to a buyer, order, or delivery"; Hier Path A | **Not possible**: buyer (from order) required (`StockOutForm.tsx:224-227`) | Supported: non-order stock-out with `batchId`, optional `buyerId`/`buyerName` (`agg.svc:1656-1666`) | **Missing** (both) | Satellite local sales cannot be recorded; stock drifts | Implement for real: "Record other dispatch" on Stock Out (batch, kg, buyer name/phone, reason) | Req | M |
| F19 | **Transfer to main centre** (satellite side) | Hier Path B; Guide §4 assumes it | not in O | Non-order stock-out at the satellite; the main centre receives with `sourceCenterId` + `transferTransactionId` (`agg.svc:1130-1150`) | **Missing** (both) | Satellite managers cannot dispatch to main, so the E8 link has nothing to pick | Implement for real: "Send to main centre" option in F18 (destination = `mainCenterId`) | Req (Hier) | M |
| F20 | Wastage / loss as stock leaving | Prop "Wastage tracking" | separate unrouted page (A14) | `POST /aggregation/wastage` (reduces batch, `agg.svc:2260-2290`) | **Present**: Inventory "Record loss" (`InventoryManagement.tsx:142-222`) | — | — | Nice | — |
| F21 | Collection person / buyer verification at handover | brief: "collection person, buyer verification" | not in O | **None**: `PUT /marketplace/orders/:id/collect` has no body (`marketplace.controller.ts:317-325`) | **Missing** (both) | No record of who collected; no ID or code check | Needs BE (collector name/phone or buyer pickup code), then a field on "Collected" | Nice | L |
| F22 | **New:** "Collected" action for buyer self-pickup | §6.5 | not in O | `PUT /marketplace/orders/:id/collect` | New (`AggregationOrderDetails.tsx:105-106`) | — | Keep | — | — |
| F23 | **New:** recent stock-outs list (order, buyer, variety, grade, kg, batch, time) | — | — | stock-transactions | New (`StockOutForm.tsx:76-108`) | — | Keep | — | — |
| F24 | Instructions card | — | `StockOutForm.tsx:748-764` | — | **Missing** | static | Drop | Nice | — |

## G. Order Processing and order detail (Guide §6)

| # | Feature | Guide section | Original (file:line) | Backend support | Current state + where | Gap | Recommendation | Priority | Effort |
|---|---|---|---|---|---|---|---|---|---|
| G1 | Orders to fulfil at my centre | §6.2 | `OrderProcessing.tsx` (`fetchOrders({centerId,status})`) | `GET /marketplace/orders?centerId` | **Present**: `OrderProcessing.tsx:25` | — | — | Req | — |
| G2 | List columns: order no., buyer, variety, **grade**, quantity, status (O also had farmer and amount) | §6.2 | Table `OrderProcessing.tsx:255-340` (no grade column) | order fields | **Partial**: table has order, buyer, variety, qty, status (`OrderProcessing.tsx:83-97`). Card shows grade. **No grade, farmer or amount in the table** | — | Add grade (guide), plus farmer and amount at priority 2 | Req | S |
| G3 | Status count cards (ready to process / processing / ready for collection) | §6.6 | `OrderProcessing.tsx:147-176` | — | **Changed**: filter chips with counts (`OrderProcessing.tsx:29-66`) | — | — | Req | — |
| G4 | Status filter (pending / in progress) | §6.6 | Select `OrderProcessing.tsx:219-229` | `status` query | **Changed**: Prepare / Release / Out / All (`OrderProcessing.tsx:18-53`) | — | — | Req | — |
| G5 | Search by order no., buyer, farmer, variety | §6 | `OrderProcessing.tsx:50-64,213` | client-side | **Partial**: order no. and buyer only (`OrderProcessing.tsx:45`) | — | Add farmer and variety | Nice | S |
| G6 | Inline list actions (Start processing / Mark ready) | §6.4 | `OrderProcessing.tsx:290-327` | start-processing / ready-for-collection | **Changed**: open order, then the sticky action (`AggregationOrderDetails.tsx:97-111,190-196`) | One extra tap | Keep | Nice | — |
| G7 | Order detail: buyer name and phone | §6.3 | `AggregationOrderDetails.tsx:205-232` | `buyer` | **Present** with call link (`AggregationOrderDetails.tsx:174-185`) | — | — | Req | — |
| G8 | Order detail: **delivery location** / delivery or collection preference | §6.3 | Delivery location `AggregationOrderDetails.tsx:225-230` | `deliveryAddress`, `deliveryCounty`, `deliveryNotes`, `fulfillmentType` (`schema.prisma:593-600`) | **Partial**: "How collected" shown (`AggregationOrderDetails.tsx:167-169`); **address and delivery notes missing** | Manager cannot brief the transporter | Add address and notes when `request_transport` | Req | S |
| G9 | Farmer name, phone, rating | — | `AggregationOrderDetails.tsx:236-264` | `farmer` | **Partial**: name and phone yes, rating no | — | Drop rating (not needed at the centre) | Nice | — |
| G10 | Order details: variety, qty, grade, **price/kg**, total, date | §6.3 | `AggregationOrderDetails.tsx:268-302` | `pricePerKg`, `totalAmount` | **Partial**: no price/kg; grade only from the listing (`AggregationOrderDetails.tsx:152-171`) | — | Add price/kg and the order grade | Nice | S |
| G11 | Traceability: batch ID and QR | Prop | `AggregationOrderDetails.tsx:306-330` | `order.batchId`, `qrCode` | **Missing** | — | Show the batch code with a "Verify" link | Nice | S |
| G12 | Payment: status, amount, method, reference, confirmed-at, farmer-confirmed-at | — | `AggregationOrderDetails.tsx:333-380` (PaymentContext) | payment `method`, `transactionReference`, timestamps | **Partial**: status chip only (`AggregationOrderDetails.tsx:164-166`) | — | Status is enough for the centre; keep it | Nice | — |
| G13 | Collection status (stock-out recorded, collected) | §6.5 | `AggregationOrderDetails.tsx:384-408` | `stockOutRecorded`, `collected` | **Changed**: 4-step tracker (prepare, ready, released, collected) (`AggregationOrderDetails.tsx:42-52,127-150`) | — | — | Req | — |
| G14 | Order notes | — | `AggregationOrderDetails.tsx:411-420` | order notes / `deliveryNotes` | **Missing** | Buyer instructions not visible | Show | Nice | S |
| G15 | Start processing | §6.4 | `AggregationOrderDetails.tsx:43-61,158-176` | `PUT /marketplace/orders/:id/start-processing` | **Present** (`AggregationOrderDetails.tsx:99-100`) | — | — | Req | — |
| G16 | Mark ready for collection | §6.4 | `AggregationOrderDetails.tsx:63-81,177-195` | `PUT …/ready-for-collection` | **Present** (`AggregationOrderDetails.tsx:101-102`) | — | — | Req | — |
| G17 | **Allocate stock** (link order to batch) | §6.4, §11 | not in O's order page (allocation only at stock-out) | no allocation/reservation endpoint; the batch is fixed at stock-out | **Changed**: batch chosen in Release (F4) | No allocation **before** release (planning) | Merge into the Orders list as "matching batches" (H7) | Req | — |
| G18 | "In delivery" step | §6.4 | not in O | stock-out on QUALITY_APPROVED moves the order to OUT_FOR_DELIVERY | **Present**: waiting-for-transporter note (`AggregationOrderDetails.tsx:107-108`) | — | — | Req | — |
| G19 | **Farm-pickup orders (lifecycle path B)**: receive order produce (IN_TRANSIT to AT_AGGREGATION), quality check (to QUALITY_CHECKED, then APPROVED or REJECTED), then dispatch | §3.5, §6 | **Partial in O**: stock-in "Link to order" did IN_TRANSIT to AT_AGGREGATION; QC page never sent `orderId`, so the order stalled at AT_AGGREGATION | `POST /aggregation/stock-in {orderId}` (`agg.svc:1155-1227`); `POST /aggregation/quality-checks {orderId, qualityScore,…}` moves AT_AGGREGATION to QUALITY_CHECKED to APPROVED or REJECTED (`agg.svc:2049-2125`; `marketplace/order-lifecycle.ts:24-26,129-145`) | **Missing**: no stock-in with an order; no QC. Order page shows **no action** for IN_TRANSIT, AT_AGGREGATION or QUALITY_CHECKED (`AggregationOrderDetails.tsx:99-111`) | These orders cannot be completed by the centre | Implement for real: on the order page add "Receive at centre" (stock-in with orderId, measured kg and grade) and "Quality check: approve or reject" (QC with orderId). Restore D7 | Req | M |
| G20 | **New:** "waiting for buyer payment" note | — | — | — | New (`AggregationOrderDetails.tsx:109-110`) | — | Keep | — | — |

## H. Buyer Matching (Guide §7)

| # | Feature | Guide section | Original (file:line) | Backend support | Current state + where | Gap | Recommendation | Priority | Effort |
|---|---|---|---|---|---|---|---|---|---|
| H1 | Buyer demand list (open orders) | §7.2 | `BuyerDemandMatching.tsx:55-62,229-335` (orders with status `order_placed`, i.e. not yet accepted or paid) | `GET /marketplace/orders` (sourcing requests at `/marketplace/sourcing-requests`) | **Missing** (route redirects, `App.tsx:218`) | No demand-vs-stock view | Merge into Orders as a "Plan" view over READY_TO_PROCESS and PROCESSING orders | Req | M |
| H2 | Available stock table (batch, variety, grade, qty, age, status) | §7.2 | `BuyerDemandMatching.tsx:338-390` | inventory | **Changed**: the same data is on Inventory | — | Reuse Inventory rows in the Plan view | Req | (in H1) |
| H3 | Filters: variety, grade, search | §7 | `BuyerDemandMatching.tsx:186-220` | — | **Missing** | — | With H1 | Nice | (in H1) |
| H4 | Summary cards (available stock, pending demands, active matches) | — | `BuyerDemandMatching.tsx:150-182` | — | **Missing** | — | With H1 (counts) | Nice | (in H1) |
| H5 | Matching batch suggestions per demand (variety, grade, qty) | §7.3 | `findMatchingStock` `BuyerDemandMatching.tsx:101-115,274-322` | — | **Partial**: only inside the Release dialog (preferred batch, `AggregationOrderDetails.tsx:242-245`) | No overview before release | With H1: show "N batches match / short by X kg" per order | Req | (in H1) |
| H6 | Select or remove a batch per demand | §7.3 | `handleMatch` / `handleRemoveMatch` `BuyerDemandMatching.tsx:64-78` (client state only) | — | **Missing** | — | With H7 | Req | (in H7) |
| H7 | **Confirm matches / reserve stock** (bulk allocation) | §7.3–7.4 | **FAKE**: `alert("Matches confirmed! Stock has been reserved")` with `// TODO: Implement actual matching API call` (`BuyerDemandMatching.tsx:80-97`); nothing saved | **None**: no allocation or reservation endpoint (`stockReserved` exists only for listing-backed orders) | **Missing** | Guide promises allocation that never existed | **Drop (fake)** the confirm button. Real reservation needs a BE endpoint (e.g. `PUT /marketplace/orders/:id/allocate {batchId}` that sets `order.batchId` and `stockReserved`); Release would then prefill it | Req (guide) | L (with BE) / M (read-only plan) |
| H8 | Sourcing requests / RFQs as demand | §7.2 "or sourcing requests" | not in O | `/marketplace/sourcing-requests`, supplier offers | **Missing** (both) | — | Out of scope for now | Nice | L |

## I. Inventory, storage, capacity, wastage (Guide §8; Prop §5.2)

| # | Feature | Guide section | Original (file:line) | Backend support | Current state + where | Gap | Recommendation | Priority | Effort |
|---|---|---|---|---|---|---|---|---|---|
| I1 | Total stock card | §8.2 | `InventoryManagement.tsx:148-166` | inventory | **Present** (`InventoryManagement.tsx:62-77`) | — | — | Req | — |
| I2 | **Fresh / Aging / Critical** summary cards (kg) | §8.2 | `InventoryManagement.tsx:168-228` | `stockInDate` (InventoryItem `status` FRESH/… exists) | **Missing**: only a per-batch age chip and a rule sentence (`InventoryManagement.tsx:27-33,75`) | No at-a-glance ageing | Restore in new design: three tappable facts | Req | S |
| I3 | Tap a card to filter the table | §8.2 | `cardFilter` `InventoryManagement.tsx:152-218` | — | **Missing** | — | With I2 | Req | S |
| I4 | Age thresholds: fresh < 5 d, aging 5–7 d, critical > 7 d | §8.2 | `getAgeStatus` `InventoryManagement.tsx:55-59` (matches guide) | — | **Changed**: fresh ≤ 3, use soon 4–6, old ≥ 7 (`components/ops/kit.tsx:356-360`) | Differs from the guide (and from Today/Reports wording) | Align with the guide, or update the guide (product decision) | Req | S |
| I5 | Table: batch no., variety, grade, qty, age, status, farmer | §8.3 | `InventoryManagement.tsx:297-350` | inventory | **Present** (`InventoryManagement.tsx:109-124`); batch and farmer are priority-2 columns | — | — | Req | — |
| I6 | Filter by variety | §8.4 | `InventoryManagement.tsx:244-253` | client-side | **Missing** | — | Add filter chips | Req | S |
| I7 | Filter by grade | §8.4 | `InventoryManagement.tsx:255-264` | `GET /aggregation/inventory?qualityGrade=` | **Missing** | — | as I6 | Req | S |
| I8 | Filter by status (fresh / aging / critical) | §8.4 | `InventoryManagement.tsx:266-276` | — | **Missing** | — | with I3 | Req | S |
| I9 | Search (variety, farmer, batch no.) | §8.4 | `InventoryManagement.tsx:234-242` | — | **Missing** | — | Add search | Req | S |
| I10 | **Batch details**: batch no., inventory ID, centre, farmer, variety, grade, qty, age, stock-in date, storage duration, **location, temperature, humidity** | §8.5 | Dialog `InventoryManagement.tsx:357-435` | InventoryItem `location`, `temperature`, `humidity`, `storageDuration` (`schema.prisma:1643-1649`); `opsApi.InventoryBatch` already types them | **Missing**: no tap-through | Storage conditions never shown | Restore in new design: batch detail sheet (read-only, "—" when empty) | Req | S |
| I11 | Record storage conditions (temperature, humidity, location) | Prop "Temperature logging (optional sensor)" | read-only in O (no form) | **No write endpoint** | **Missing** (both) | Values come only from seed or import | Needs a BE `PUT /aggregation/inventory/:id` | Nice | L |
| I12 | Export inventory | §9 (export) | **FAKE**: "Export" button with no handler (`InventoryManagement.tsx:136-139`) | — | **Missing** | — | Implement for real: CSV of the filtered rows (reuse the Reports CSV helper) | Nice | S |
| I13 | Refresh button | — | **FAKE**: no handler (`InventoryManagement.tsx:140-143`) | — | **Missing** | — | Drop (fake). Pages reload on focus or retry | Nice | — |
| I14 | **New:** kg per variety | §8 | — | — | New (`InventoryManagement.tsx:50-54,69-73`) | — | Keep | — | — |
| I15 | Available capacity (kg) | Prop "Capacity management" | `CapacityManagement.tsx` | `totalCapacity` | **Present**: "space left" (`InventoryManagement.tsx:68`) | — | — | Nice | — |
| I16 | Capacity utilisation %, band (low / moderate / high / full), progress bar | Prop "Alert when approaching capacity" | `CapacityManagement.tsx:19-55,180-230` | `totalCapacity` | **Missing** | — | Merge into the Inventory header (and B2 / B10 alert) | Nice | S |
| I17 | Capacity of all centres plus variety % breakdown | — | `CapacityManagement.tsx:19-55` (iterates **all** centres returned) | `GET /aggregation/centers` returns every centre | **Missing** | Showing other centres to a manager is out of scope | Drop (not for the centre role; staff have centres screens) | Nice | — |
| I18 | Storage page (duration, temperature, humidity per item; fresh/aging/critical cards; filters) | Prop "Storage management" | `StorageManagement.tsx:110-260` | as I10 | **Missing** | Duplicates Inventory | Merge into Inventory (I2, I10) | Nice | — |
| I19 | Record loss / wastage (batch, kg ≤ batch, category, reason, notes) | Prop "Wastage tracking" | `WastageTracking.tsx:95-290` (**unrouted**; `alert()` feedback) | `POST /aggregation/wastage` | **Present (better)**: `InventoryManagement.tsx:142-222` | — | — | Nice | — |
| I20 | Wastage history list and category totals | Rep "Wastage report" | `WastageTracking.tsx:293-460` (unrouted) | `GET /aggregation/wastage?category&dateFrom&dateTo` | **Partial**: only "lost kg" by variety in Reports (`Reports.tsx:61,124`) | No list of losses with reasons | Add a "Losses" section to Reports | Nice | S |
| I21 | Stock treemap and ageing heatmap | Viz §5.3 | in first version only; removed on the audit branch | inventory | **Missing** (both baselines in effect) | — | Drop for now | Nice | — |
| I22 | Low-stock / ageing notifications | §10 "low stock" | not in O | **none** in BE | **Missing** (both) | — | BE job needed | Nice | L |

## J. Quality checks (Prop §5.2; Viz §5.4; not a guide menu item)

| # | Feature | Guide section | Original (file:line) | Backend support | Current state + where | Gap | Recommendation | Priority | Effort |
|---|---|---|---|---|---|---|---|---|---|
| J1 | QC list with status filter (pending / approved / rejected) and search | — | `QualityChecksList.tsx:170-290` (hidden route) | `GET /aggregation/quality-checks?centerId&orderId&transactionId&dateFrom&dateTo` | **Missing** (redirect) | Pending transfer QCs (E14) are invisible | Merge into Stock In / Orders as a "To check" queue (E14, G19) | Nice | M |
| J2 | New QC form (stock item, variety, qty, grade, matrix, notes, photos, Approve / Reject) | Prop "Quality grading" | `QualityCheck.tsx:255-670`. **Partly fake**: Approve and Reject send the **same** payload (no approved flag; server decides by `qualityScore`), with a client-made score (`:170-184`) and `alert()` results; no `orderId` | `POST /aggregation/quality-checks` (photos ≤20; approval from `qualityScore` threshold; order transitions) | **Missing** | — | Implement for real inside G19 and E14 (score from the matrix, explicit pass/fail) | Nice (Req via G19) | (in G19) |
| J3 | QC detail page | — | `QualityCheck.tsx` with `:id` | GET list by id | **Missing** | — | Drop (detail in the order or transfer view) | Nice | — |
| J4 | QC analytics (grade distribution, trend, defects) | Viz §5.4; Rep "Quality check summary" | not in O | quality-checks | **Missing** (both) | — | Later, in Reports | Nice | M |

## K. Reports (Guide §9; Rep §3.3)

| # | Feature | Guide section | Original (file:line) | Backend support | Current state + where | Gap | Recommendation | Priority | Effort |
|---|---|---|---|---|---|---|---|---|---|
| K1 | Report type selector (guide: stock in/out summary, orders fulfilled, farmer volumes, period comparison) | §9.2 | Daily / Weekly summary select (`Reports.tsx:200-235`) | — | **Partial**: one report (received / released / lost by variety) | Orders-fulfilled, farmer-volume and comparison reports missing | Restore in new design: tabs "Stock", "Orders", "Farmers" | Req | M |
| K2 | Date range / period | §9.2 | Week selector (`Reports.tsx:220-235`); fixed 7-day and 8-week windows | `dateFrom` / `dateTo` on stock-transactions and wastage | **Partial**: presets 7 / 30 / 90 days (`Reports.tsx:21,102-111`); no custom range; `dateTo` unused | — | Add a custom from/to | Req | S |
| K3 | Stock in / stock out totals | §9 | `Reports.tsx:244-270,395-418` | stock-transactions | **Present** (`Reports.tsx:120-127`) | — | — | Req | — |
| K4 | Net stock | — | `Reports.tsx:280-292` | derived | **Missing** | — | Add (in − out − lost) | Nice | S |
| K5 | **New:** lost kg and turned-away count | Rep "Wastage report" | — | wastage, rejected stock-ins | New (`Reports.tsx:55-61,124-125`) | — | Keep | — | — |
| K6 | **New:** by-variety table | Rep | — | — | New (`Reports.tsx:128-151`) | — | Keep | — | — |
| K7 | Daily summary table (date, in, out, net, QC, farmers, buyers) | §9 "period" | `Reports.tsx:344-390` | stock-transactions | **Missing** | No day-by-day view | Restore in new design | Req | S |
| K8 | Weekly summary table (totals, average daily in/out) / period comparison | §9.2 "period comparison" | `Reports.tsx:459-500` | as K7 | **Missing** | — | Restore as "this period vs previous" | Req | S |
| K9 | Trend chart (daily / weekly line) | Viz; Rep | `LineChart` `Reports.tsx:326-340,443-457` | — | **Missing**: file comment "No charts" (`Reports.tsx:1-5`) | — | Reuse `DeskChart` from the desk branch | Nice | M |
| K10 | QC count, farmers served, buyers served | Rep "Daily operations summary" | `Reports.tsx:268-322,419-440` | stock-transactions (distinct farmer and buyer) | **Missing** | — | Add farmers and buyers served (QC after G19) | Nice | S |
| K11 | **Orders fulfilled** report | §9.2 | not in O | `GET /marketplace/orders?centerId` (status, `stockOutRecorded`) | **Missing** (both) | — | Implement for real (count and kg of released / collected / delivered orders) | Req | M |
| K12 | **Farmer volumes** report | §9.2; Rep "Farmer delivery report" | not in O (only "farmers served" count) | `GET /aggregation/farmers` (deliveries, totalDeliveredKg) or stock-transactions by farmer | **Missing** (both) | — | Implement for real: per-farmer kg and deliveries for the period, with CSV | Req | S |
| K13 | Export CSV | §9.3 | **FAKE**: `alert("Exporting … as CSV")` with a TODO (`Reports.tsx:165-168,184-187`) | — | **Present (real)**: transaction-level CSV (`Reports.tsx:72-95,152-155`) | — | — | Req | — |
| K14 | Export PDF | §9.3 "if supported" | **FAKE**: `alert(…PDF)` (`Reports.tsx:188-191`) | — | **Missing**. `src/lib/export-report-pdf.ts` exists here but is **deleted on the desk branch** | — | Implement for real or rely on Print (K15) | Nice | S |
| K15 | Print | §9.3 | none | — | **Missing** (both) | — | Print stylesheet and button | Nice | S |
| K16 | Transfers (ward receipts) counted | §9 | not counted in O | tx `TRANSFER` | **Missing** (`Reports.tsx:57-59`) | Ward intake missing from totals | Count TRANSFER as received | Req | S |
| K17 | Capacity, financial and satellite roll-up reports | Rep §3.3 | not in O | partly (capacity) | **Missing** (both) | — | Later | Nice | L |

## L. Farmers (Guide §9)

| # | Feature | Guide section | Original (file:line) | Backend support | Current state + where | Gap | Recommendation | Priority | Effort |
|---|---|---|---|---|---|---|---|---|---|
| L1 | List of farmers linked to my centre | §9 Farmers 2 | Derived from stock transactions (`FarmersCRM.tsx:100-200`); misses assigned farmers who have not delivered | `GET /aggregation/farmers?centerId&search` (includes assigned farmers) | **Present (better)**: `FarmersCRM.tsx:30` | — | — | Req | — |
| L2 | Name, phone, last delivery, total volume, deliveries | §9 Farmers 2 | Table `FarmersCRM.tsx:361-420` | `deliveries`, `totalDeliveredKg`, `lastDeliveryAt` | **Present**, plus ward and group (`FarmersCRM.tsx:73-80`) | — | — | Req | — |
| L3 | Grade-A count and current stock per farmer | — | `FarmersCRM.tsx:369-370` | stock-transactions / inventory by farmer | **Missing** | — | Show in the farmer detail (L7) | Nice | S |
| L4 | Summary cards (total farmers, active 30 d, delivered 30 d kg, current stock) | — | `FarmersCRM.tsx:270-320` | `/aggregation/farmers` total plus fields | **Missing** | — | Optional header facts | Nice | S |
| L5 | Status filter (active 30 d / inactive) | §9 "follow-up (reminders to deliver)" | `FarmersCRM.tsx:334-342` | `lastDeliveryAt` | **Missing** | Cannot list farmers to chase | Add an "Not delivered in 30 days" filter | Req | S |
| L6 | Search by name or phone | §9 | `FarmersCRM.tsx:323-330` (name / ID, client) | server `search` (phone-normalised) | **Present (better)** | — | — | Req | — |
| L7 | **Farmer detail**: profile and delivery history (date, batch, variety, grade, qty, centre) | §9 Farmers 3 | Dialog `FarmersCRM.tsx:423-500` | `GET /aggregation/stock-transactions?farmerId&centerId` | **Missing**: rows are not tappable | No history for follow-up or support | Restore in new design: farmer sheet with deliveries list and call button | Req | M |
| L8 | Orders related to the farmer at my centre | §9 Farmers 3 | not in O | `GET /marketplace/orders?centerId` filtered by farmer client-side | **Missing** (both) | — | Add to L7 | Nice | S |
| L9 | Export | — | **FAKE**: button with no handler (`FarmersCRM.tsx:235-238`) | — | **Missing** | — | Implement for real (CSV) or drop | Nice | S |
| L10 | Refresh | — | `FarmersCRM.tsx:218-234` (real refetch) | — | **Missing** | — | Drop | Nice | — |
| L11 | **New:** tap to call | — | — | — | New (`FarmersCRM.tsx:70,75`) | — | Keep | — | — |

## M. Notifications, profile, shell (Guide §1, §10)

| # | Feature | Guide section | Original (file:line) | Backend support | Current state + where | Gap | Recommendation | Priority | Effort |
|---|---|---|---|---|---|---|---|---|---|
| M1 | Bell notifications: new orders, **low stock**, pickup schedules, with a deep link | §10 | generic notifications | Manager notified on pickup confirmation (`transport.service.ts:1528`), stock-in / out events and transfer QC (`agg.svc:1313-1412,1734-1790`). **No low-stock notifications** | **Partial**: generic notifications page (`PATHS.notifications`); transfer-QC deep link dead (A10) | Low-stock alerts don't exist | Map aggregation actionUrls to current routes. Low stock needs BE | Req | S (links) / L (low stock) |
| M2 | Settings to Profile (phone or email OTP change, password) | §10 | shared | shared | **Present** (shared profile page; not re-audited here) | — | — | Req | — |
| M3 | Sign out with confirmation | §2, §10 | shared header | — | **Present** (shared; not re-audited) | — | — | Req | — |
| M4 | Login lands on My Dashboard | §1.3 | `/dashboard/aggregation` | — | **Changed**: lands on Today (`navigation.ts:211`) | — | Update guide | Req | — |
| M5 | Language (English / Kiswahili) | — | English only | — | **Partial**: new pages are i18n; Receive from Ward is still hard-coded English | — | Folded into E1 rebuild | Nice | (in E1) |

---

## Summary counts (Present / Changed / Partial / Missing; "New" rows excluded)

| Area | Present | Changed | Partial | Missing | Counted rows | New-only rows |
|---|---|---|---|---|---|---|
| A. Navigation and screens | 8 | 2 | 0 | 5 | 15 | 0 |
| B. Dashboard / Today | 1 | 5 | 0 | 7 | 13 | 1 |
| C. Stock In: pickup confirmations | 4 | 0 | 1 | 4 | 9 | 1 |
| D. Stock In: manual / walk-in | 6 | 4 | 1 | 17 | 28 | 1 |
| E. Receive from Ward | 7 | 0 | 5 | 3 | 15 | 0 |
| F. Stock Out | 7 | 2 | 2 | 11 | 22 | 2 |
| G. Order processing | 5 | 5 | 6 | 3 | 19 | 1 |
| H. Buyer matching | 0 | 1 | 1 | 6 | 8 | 0 |
| I. Inventory / storage / capacity / wastage | 4 | 1 | 1 | 15 | 21 | 1 |
| J. Quality checks | 0 | 0 | 0 | 4 | 4 | 0 |
| K. Reports | 2 | 0 | 2 | 11 | 15 | 2 |
| L. Farmers | 3 | 0 | 0 | 7 | 10 | 1 |
| M. Notifications / profile | 2 | 1 | 2 | 0 | 5 | 0 |
| **Total** | **49** | **21** | **21** | **93** | **184** | **10** |

(Counted by script from the Current column; D21 is guidance (n/a). Some rows bundle sub-items. Present includes "Present (legacy)" Receive-from-Ward rows that still carry the original's fake photo, date and download behaviour.)

## Fakes and non-functional items in the original UI (do not restore as-is)

| Item | Where in O | What was fake | Matrix row |
|---|---|---|---|
| Stock In / Stock Out / Ward photos | `aggregationService.ts:425-450` mapper; StockDTO has no `photos` | Uploaded but never saved | D22, E11, F14 |
| Receipt PNG/PDF download | `StockInForm.tsx:1508-1511`, `StockOutForm.tsx:772-774`, `ReceiveFromWard.tsx` (same) | `onDownload` = `console.log`/TODO overrides the component's real export | D27, E13, F16 |
| Receipt print | same places | `window.print()` prints the whole page | D27, E13, F16 |
| Stock-out receipt QR | `StockOutForm.tsx:283` | `QR-<transaction uuid>` opened `/verify` as a batch, so verification fails | F16 |
| Transfer date / time | `ReceiveFromWard.tsx:325-343` | Captured, never sent | E5 |
| Buyer Matching "Confirm matches" | `BuyerDemandMatching.tsx:80-97` | `alert()` + TODO; no API | H7 |
| Inventory Export / Refresh | `InventoryManagement.tsx:136-143` | Buttons without handlers | I12, I13 |
| Farmers Export | `FarmersCRM.tsx:235-238` | Button without handler | L9 |
| Reports Export CSV / PDF | `Reports.tsx:165-191` | `alert()` + TODO | K13, K14 |
| Dashboard alerts | `AggregationManagerDashboard.tsx:527,534` | Hard-coded "150 kg" / "70%" titles | B10 |
| Dashboard capacity fallback | `AggregationManagerDashboard.tsx:190` | 5000 kg when the centre has no capacity | B2 |
| Quality Check Approve vs Reject | `QualityCheck.tsx:153-205` | Both send the identical payload; the server decides by score | J2 |
| Receive from Ward destination | `ReceiveFromWard.tsx:96,175` (also current) | Destination = first satellite, not my centre (likely 400/403) | E3 |

## Top 15 required gaps (suggested restore order)

| Rank | Rows | Gap | Recommendation | Effort |
|---|---|---|---|---|
| 1 | G19, D7, D8 | Farm-pickup orders (IN_TRANSIT, AT_AGGREGATION, QUALITY_CHECKED) have no centre action; stock-in cannot be linked to an order | Order page: "Receive at centre" (stock-in with orderId, measured kg and grade) and "Quality check: approve or reject" (QC with orderId); order search in walk-in | M |
| 2 | F10–F13 | Dispatch vehicle, driver name, driver phone and notes not captured | Add "Dispatch details" to the Release dialog and write them to `notes` | S |
| 3 | F7, F5 | Release quantity locked to the full order; batch not grade-matched | Editable kg (≤ order, ≤ batch); flag grade mismatch | S |
| 4 | D27, D28, F16, E13 | No stock-in or dispatch receipt/QR (original downloads were fake; stock-out QR was broken) | Receipt sheet with batch QR, using ReceiptGenerator **without** the onDownload/onPrint overrides | M |
| 5 | D13–D20, C6, E9 | Grading matrix, recommendation and guide gone from Stock In | One shared optional `GradingMatrixFields` for walk-in, pickup confirm and ward | M |
| 6 | D2–D4 | No batch search or link; batch code never shown to the manager | Batch search in the walk-in dialog; show the batch code after save | M |
| 7 | E3, E2, E15, E8, E1 | Receive from Ward: wrong destination (likely broken), all satellites listed, transfers missing from lists and reports, not linked to the satellite dispatch | Quick fixes (S) now; rebuild on the shared intake form (M) | S + M |
| 8 | F18, F19 | No non-order stock-out (local sale) and no satellite-to-main transfer dispatch | "Record other dispatch / Send to main centre" on Stock Out (BE already supports it) | M |
| 9 | D22, F14, E11 | Photos never persisted (original was fake) | BE: add `photos` to CreateStockTransactionDto; UI photo picker | M (BE S) |
| 10 | I2, I3, I6–I10, I4 | Inventory: no ageing cards, filters, search or batch detail (storage conditions); thresholds differ from the guide | Restore in new design; agree on thresholds | S–M |
| 11 | K1, K2, K7, K8, K11, K12, K16 | Reports: no orders-fulfilled, farmer-volume, daily or period-comparison views, custom range or transfers | Add Stock / Orders / Farmers tabs, custom range, daily table, count TRANSFER | M |
| 12 | L7, L5, A15 | Farmers: no detail or delivery history, no "inactive" filter, no centre picker | Farmer sheet with deliveries; 30-day filter; CenterPicker | M |
| 13 | H1, H5, H7 | Buyer Matching removed (its confirm was fake) | Read-only "Plan" view in Orders (matching batches / shortfall). Real reservation needs a BE endpoint (L) | M |
| 14 | B3, B4, B8, B10 | Today lacks today's in/out, ageing summary and real alerts | Add tiles and real-data alert banner | S |
| 15 | D9, D10, D6, C2 | Hard-coded varieties; grade preset to "B"; farmer forced; pending card hides batch and notes | Catalogue varieties; no default grade; farmer optional when batch/order linked; show batch and notes | S |

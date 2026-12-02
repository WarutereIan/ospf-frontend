# Lead farmer: feature-parity matrix

**Requirement baseline:** `docs/user-guides/USER_GUIDE_LEAD_FARMER.md` and `docs/ENTITY_LIFECYCLE_MAPPING.md` ("Commodity Listing & Lead Farmer Approval Lifecycle").
**Original (O):** `audit/frontend-fixes-from-security-audit`. Farmer menu plus "Approvals" → `/dashboard/lead-farmer` → `pages/lead-farmer/PendingApprovalPage.tsx` (205 lines: table with Approve and "Return for revision" with an optional comment).
**Current (C):** `ux/all-screens-integrated`. Bottom nav: Home, Orders, Sell, Approvals (with a count badge). More: Pickups, Payments, Buy inputs, Advice, Profile. `pages/lead-farmer/PendingApprovalPage.tsx` (523 lines; staff "Commodity approval" uses the same page).
**Backend:** `GET /marketplace/listings/pending-approval` (area-scoped, never your own), `POST listings/:id/approve`, `POST listings/:id/reject {reason, reasons[]}`, `GET listings/reviewed-by-me`, `GET /farmer/home` (`pendingApprovals`).
**All farmer features apply.** See `farmer-feature-matrix.md`; the gaps there apply to lead farmers too.

| # | Feature | Guide section | Original (page/behaviour, file) | Backend support | Current state + where | Gap | Recommendation | Priority | Effort |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Landing after sign-in ("My Orders"; sidebar shows Approvals) | §1 | Landed on Buyer Requests | — | **Changed**: Home with an "Approvals waiting" card when `pendingApprovals > 0` (`FarmerHome.tsx`) | Guide says My Orders | Update the guide | Required by guide | S (docs) |
| 2 | Approvals menu item | §2 | Sidebar item | — | **Present**: bottom-nav item with a count badge (`navigation.ts` `leadApprovals`, `setNavBadge`) | — | — | Required by guide | — |
| 3 | Pickup Schedules in the main menu | §2 | Sidebar | — | **Changed**: moved to More for lead farmers (Approvals took its bottom-nav slot) | — | Keep. Note it in the guide | Required by guide | S (docs) |
| 4 | Pending listings list (status Pending lead approval) and empty state | §3.2 | Table | `GET listings/pending-approval` | **Present**: cards (`PendingApprovalPage.tsx` tab "Waiting") | — | — | Required by guide | — |
| 5 | Filters (county, ward, aggregation centre) | §3.3 ("if the page supports them") | Not in O | The queue is already area-scoped on the server | **Missing** in both | The server scopes the queue to the lead's area | Drop (server-side scoping covers it). Add a filter only if queues get long | Nice-to-have | S |
| 6 | Review: variety | §3.4 | Column | yes | **Present** | — | — | Required by guide | — |
| 7 | Review: quantity and unit | §3.4 | Column | yes | **Present** | — | — | Required by guide | — |
| 8 | Review: quality grade | §3.4 | Column | yes (may be `UNGRADED`) | **Present** ("Not graded yet" chip for UNGRADED) | — | — | Required by guide | — |
| 9 | Review: expected ready date | §3.4 | Column | yes | **Present** (`farmer.approvals.ready`) | — | — | Required by guide | — |
| 10 | Review: location (county, sub-county, ward, village) | §3.4 | Joined location string | yes | **Present** (`farmer.approvals.place`) | — | — | Required by guide | — |
| 11 | Review: price per kg | §3.4 | Column | yes | **Present** (+ new comparison with the market average: above / same / below, `marketAvgPricePerKg`) | — | — | Required by guide | — |
| 12 | Review: aggregation centre | §3.4 (optional) | Not shown | listing `aggregationCenterId` | **Missing** | Listings no longer carry a centre (farmer #12) | Restore once farmer listings carry a centre again | Nice-to-have | S |
| 13 | Review: images | §3.4 | Not shown in O | `photos[]` | **Present** (photo strip, "no photo" state) | — | — | Required by guide | — |
| 14 | Farmer identity and contact | — (new) | Farmer name | `farmer {name, phone}` | **Present** (name and call link) | — | — | Nice-to-have | — |
| 15 | Approve → ACTIVE, farmer notified | §3.5 | Approve button (no confirmation) | `POST listings/:id/approve` | **Present**: Approve with a confirmation step (approval cannot be undone) | — | — | Required by guide | — |
| 16 | Reject with reason → Revision requested, farmer notified | §3.5 | "Return for revision" dialog with an optional comment | `POST listings/:id/reject` (reason required; codes ADD_PHOTO, PRICE_TOO_HIGH, WRONG_GRADE, WRONG_QUANTITY) | **Present**: quick-pick reasons plus a required comment | — | — | Required by guide | — |
| 17 | Listing leaves the pending list after a decision | §3.5–6 | Refetch | — | **Present** | — | — | Required by guide | — |
| 18 | Cannot approve own listings | §3 last para | Server-side | Queue excludes own listings (`marketplace.service.ts` ~L671) | **Present** (server) | — | — | Required by guide | — |
| 19 | "Done today": what I approved or returned today | — (new) | — | `GET listings/reviewed-by-me?since=` | **Present** (new tab) | Not in the guide | Add to the guide | Nice-to-have | S (docs) |
| 20 | Assigned to multiple villages (oversee a wider area) | Intro | Set by staff in Users | `assignedVillageIds` (ADMIN only) | **Partial**: the queue honours the server scope, but staff `Users.tsx` (C) has no multi-village picker. See staff matrix #10 | Staff cannot set it in the current UI | Restore in staff Users (admin-only multi-village picker) | Required by guide | M |
| 21 | Notification when new listings are pending | §5 | Notifications | Notification service | **Present** (bell plus nav badge) | — | — | Required by guide | — |
| 22 | Own listings → queue of another lead or staff | §4.1 | yes | server | **Present** | — | — | Required by guide | — |
| 23 | Profile (personal, phone/email OTP, payment, password) | §5 | `ProfileSettingsPage.tsx` | — | **Partial**: see farmer matrix #64–70 (location, email, bank, bio missing) | — | See farmer matrix | Required by guide | M |

## Fake or non-functional in the original
None for approvals. The original page was real but minimal: no confirmation, no photos, no price context.

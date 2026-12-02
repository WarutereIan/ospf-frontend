# OFSP Marketplace — product context

## What it is
OFSP Marketplace (ofspmarketplace.com, USSD `*789*3030#`) connects smallholder orange-fleshed
sweet potato (OFSP) farmers in Kenya (pilot: Machakos county, Kangundo) with buyers, aggregation
(collection) centres, transporters and farm-input providers. One product name everywhere:
**OFSP Marketplace**.

Payments are manual by design: the buyer pays the farmer off-platform (M-Pesa / bank) and declares
it with the transaction code; the farmer checks their phone and confirms the money arrived; the order
is completed when the buyer receives the produce. The platform never holds money, so the UI must
never promise "secured" or "released" funds. There is no platform fee shown to users for now.

## Users
- **Farmers** (primary). Smallholders, many 35–65, mixed literacy, many prefer **Kiswahili**. About half
  use smartphones (this web app), half use feature phones (USSD `*789*3030#` + SMS). Low-end Android
  phones (~360 px wide), expensive prepaid data, intermittent 2G/3G, often outdoors in sunlight,
  phones are often shared. They use the app themselves — lead farmers and extension officers do not
  operate it on their behalf.
  Jobs, in order: (1) respond to buyer orders, (2) know how much and when they'll be paid and confirm
  the money arrived, (3) get produce collected, (4) know today's price and what buyers want,
  (5) get vines/inputs and farming advice.
- **Lead farmers**: farmers who also approve their group members' listings. Same jobs as farmers plus
  "approve listings quickly and correctly" (needs price, photo, member's phone).
- **Buyers**: processors/traders on phone or desktop; find graded produce at a known price, order,
  pay, track to collection/delivery, trust quality and origin.
- **Aggregation centre managers, transporters, input providers**: operational users on phones at a
  centre / truck / shop, interrupted often. Each needs one primary work queue.
- **Extension officers, staff, admin**: desktop/tablet oversight, onboarding, advisories, reporting.
  English is fine for them.

## Languages
English and **Kiswahili** (web, SMS, USSD). **English is the default for everyone** (product
decision): the app starts in English unless the person picked a language — a choice saved on the
device, or their account's `preferredLanguage` once they set it. The phone's language and the role
never switch it to Kiswahili. The EN | SW switch is always one tap away (top bar, login, More sheet)
so a farmer who prefers Kiswahili can change it once and keep it. No Kikamba. All Kiswahili copy is
a draft until reviewed by a native speaker — keep it in the locale files only, never hard-coded.

## Principles
1. **Farmer first, phone first.** Design at 360×740 first; desktop is the enhancement.
2. **One screen, one job.** The farmer's home answers "what needs me today?" with one big button per
   item. ≤4 primary navigation items for field roles.
3. **Plain words, the farmer's words.** No internal codes, enums, UUIDs, or jargon (RFQ, escrow,
   stock-out, batch, traceability, lifecycle). Second person ("You", "Wewe"). English first, with
   every screen fully translated so Kiswahili is a real choice, not a fallback.
4. **Honest money.** Show exact amounts in KSh with the M-Pesa code to look for. Never imply the
   platform holds or releases money. Always offer "I have not received it".
5. **Works on a bad network.** Fast first load, little data, clear offline and retry states, never a
   blank screen.
6. **Readable in sunlight.** Text contrast ≥4.5:1 everywhere, ≥7:1 for amounts, prices and statuses;
   16 px body; 48 px touch targets.
7. **No fake features.** If a feature isn't wired to real data, it isn't shown.
8. **USSD parity.** Every core farmer job works on USSD/SMS too, in the same words.

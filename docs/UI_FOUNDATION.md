# UI foundation (farmer-first UX)

What the page engineers build on. Brief: `PRODUCT.md`, `DESIGN.md` (tokens, layout, copy, **Routes**),
backend contract: `UX_API_CONTRACT.md`.

## i18n — `@/i18n`

```tsx
import { useT, useLanguage, useFormat } from "@/i18n";

const t = useT();
t("common.actions.save");                              // typed keys, autocompleted
t("common.help.dialUssd", { code: "*789*3030#" });     // {var} interpolation
t("common.shell.notificationsUnread", { count: 3 });   // plural: { zero?, one, other } leaf
t.dynamic(`status.listing.${s}`, undefined, t("status.unknown")); // runtime-built keys

const { language, setLanguage } = useLanguage();       // "en" | "sw"; saved locally + PATCH /users/me
const f = useFormat();  f.money(3850) /* KSh 3,850 */  f.kg(120) /* 120 kg */
f.date(d) /* 1 Dec 2026 */  f.time(d) /* 4:35 pm (en) / 16:35 (sw) */  f.relativeDay(d) /* Today / Leo */
```

- Messages: `src/i18n/locales/{en,sw}/<namespace>.ts`. **English is the source of truth** for the key
  type; Kiswahili is `PartialMessages<typeof en>`: a missing key falls back to English and logs once in
  dev. Never hard-code copy (either language) in components.
- Namespaces: `common` (buttons, nav, states, errors, offline, empty, help, time), `status` (shared
  with SMS/USSD — use the helpers below), `auth`, and the role namespaces `farmer`, `buyer`, `ops`. Group keys by screen (`farmer.home.title`). Add a new namespace in both `index.ts` files.
- After changing Kiswahili, run `npm run i18n:review` (regenerates `docs/KISWAHILI_REVIEW.md`).
- Outside React (services, toasts): `translate(key, vars)` uses the current language.
- Default language is **English** for everyone (PRODUCT.md "Languages"): the first visit is English
  whatever the phone's language or the role. Language sync (`LanguageSync`, contract §1): after sign-in
  the server's `preferredLanguage` wins; otherwise the device choice is pushed; otherwise English (the
  server's `effectiveLanguage` is ignored). A 400 from an older backend is ignored (choice stays local).
- Formatters without hooks: `src/lib/format.ts` (`formatMoney`, `formatKg`, `formatDate`,
  `formatDateTime`, `formatRelativeDay`, `nairobiToday`), always Africa/Nairobi.

## Shared labels — `src/lib/labels.ts`, `src/lib/notification-links.ts`

`useVarietyName()` (variety code → the same translated name on every role's screens; "Other variety" /
"Aina nyingine") and `useUnitLabels()` (`qty(200, "cutting")` → "200 cuttings" / "vipandikizi 200",
`name(unit)` for "per cutting", `plural(unit)`); unknown units stay as typed (data). `notificationHref(actionUrl,
role)` maps old notification links (`/orders/:id`, `/transport/:id`, …) to the role's screen; the same paths are
redirect routes in `App.tsx`. Server notification titles/messages are shown as sent (the server translates).

## Status words — `src/lib/status.ts`

`<StatusChip kind="farmerOrder" status={order.status} />` (also `buyerOrder`, `order`, `payment`,
`buyerPayment`, `pickupBooking`, `pickupSchedule`, `pickupSlot`, `inputOrder`, `inputPayment`, `listing`,
`transportRequest`). `farmerOrderStep(status)` → `{ completed: 0–4, current: "accepted"|"paid"|"collected"|"done"|null, state }`
for the 4-step indicator; `statusMeta(kind, status)` gives `{ labelKey, tone, icon }`.

## Components — `src/components/ui/*`

| Component | Use |
|---|---|
| `Button` | 48 px on phones (`sm` 44 px), wraps instead of clipping. Variants: `default`, `outline`, `secondary`, `ghost`, `destructive`, `destructive-outline`, `success`, `link`. Icon sizes require `aria-label` (TS enforced). Full width on phones: `className="w-full md:w-auto"`. |
| `Input`, `Textarea`, `SelectTrigger` | 48 px, 16 px text, 4.8:1 outline. Inside `<Field>` they are labelled automatically. |
| `Field` + `FieldLabel` / `FieldDescription` / `FieldError` | Auto-wires `htmlFor`, `id`, `aria-describedby`, `aria-invalid`. |
| `OptionSelect` | `<OptionSelect aria-label=… value onValueChange options={[{ value, label }]} />` — trigger always shows the translated label. Plain `Select` also derives labels from its `SelectItem` children; `SelectValue placeholder`. |
| `StatusChip` | Text + icon + tone, ≥7:1; never colour-only. |
| `Money`, `Quantity` | `<Money amount={3850} size="lg" />`, `<Money amount={45} perKg />`, `<Quantity kg={120} />`: bold tabular numerals, 16–28 px. |
| `PageHeader` | The page's single `<h1>`, description, actions, `back` link; publishes the title to the top bar + `document.title`; on phones the h1 is visually hidden (top bar shows it) unless `mobileTitle="page"`. Every screen should use it. |
| `EmptyState`, `ErrorState` | `ErrorState error={e} onRetry={…}` turns network failures into "No network. Check your data and try again."; `variant="page"` for full-screen. |
| `Skeleton`, `SkeletonText`, `SkeletonCard`, `SkeletonList`, `PageSkeleton` | Loading states; never a blank screen. |
| `DataList` | Cards on phones, table from `md`: `columns=[{ id, header, cell, priority: 1|2|3 }]`, `renderCard`, `label`, `loading`, `error`, `onRetry`, `empty`. |
| `Table` | Scrolls inside a labelled, focusable region (`label` prop). |
| `Sheet` | Modal bottom/left sheet (focus trapped, Escape closes, unmounted when closed). |
| `LanguageSwitch` | `variant="full"` (EN \| Kiswahili) or `"compact"` (EN \| SW). |

Heavy widgets: import `LocationPicker`, `DeliveryTrackingMap`, `ReceiptGenerator` from
`@/components/lazy-heavy` and visualizations by file (`@/components/visualizations/StatCard`), never via the
barrel — otherwise leaflet/recharts/jsPDF land in your page chunk.

## Shell — `src/components/layout/*`

- `Layout`: field roles under 768 px get `MobileTopBar` (logo, OFSP Marketplace + page title, EN|SW, bell)
  and `BottomNav` (≤4 items + More sheet → `MoreMenu`). Under 1024 px everyone else gets `Header` with a
  menu drawer; from 1024 px the `DesktopSidebar`. Nav config: `src/lib/navigation.ts`.
- `<main id="main-content">`, skip link, focus moves to the new page's `<h1>` after navigation,
  `RouteErrorBoundary` (auto-reload once on a missing chunk, else "Something went wrong / No network — Try
  again"), `PageSkeleton` Suspense fallback, `OfflineBanner`, `LiveAnnouncer` + `announce(msg)` from
  `@/lib/announce`.
- New page: add a loader in `src/routes/loaders.ts`, export the lazy component from
  `src/routes/pages.ts`, add the `<Route>` in `App.tsx`, role rule in `route-config.ts`, nav item (if any)
  in `navigation.ts`, and the route row in DESIGN.md "Routes". Core pages per role are prefetched when the
  browser is idle (`src/routes/prefetch.ts`).
- Nav badges: give a `NavItem` a `badgeKey` (+ plural `badgeLabelKey`) and publish the count from a screen that
  already loads it with `setNavBadge(key, n)` (`src/lib/nav-badges.ts`); the bottom nav and sidebar show it with no
  extra request (used for the lead farmer's pending approvals).
- Offline: `public/service-worker.js` caches the shell and hashed `/assets/*` (cache-first, keyed by URL,
  matched with `ignoreVary` — `crossorigin` module/CSS requests vs `Vary: Origin` must never miss). Each fresh
  index.html (install and every online navigation) re-caches the JS/CSS it references (and the fonts its CSS
  references); `main.tsx` also hands the worker the chunks loaded before it took control. Offline navigations get
  the cached shell only when all its files are cached, else the generated `offline.html` (+ `/offline.js`: shows the
  chosen language, reloads itself when the network is back). `RouteErrorBoundary` retries on `online`. API calls
  are never cached.

## Roles and session

- `UserRole` includes `admin` (backend ADMIN). It can open everything staff can (`route-config.ts`) and
  has the staff navigation; build admin-only UI by checking `role === "admin"`. Display names:
  `t(roleLabelKey(role))` (`common.roles.*`). Note: `userService`/`profileService` still map other
  users' ADMIN rows to `staff` for the staff Users screen — change them together with that screen.
- Session restore (`AuthContext`): only a real 401/403 (after the refresh attempt) signs out. Offline,
  timeouts, 429 and 5xx keep the cached user signed in and re-check when the connection returns.
- `EmptyState` is offline-aware: while offline it says "Couldn't load — you're offline" instead of
  "No … yet" (pass `offlineAware={false}` only for lists known to be empty). Show `ErrorState` when a
  fetch failed; never an empty state.

## Rules of thumb

Phone first (360×740). Body 16 px, nothing under 14 px; amounts 20–28 px bold. Text uses `foreground` /
`muted-foreground` only (no `gray-400/500`), links and prices-as-text `text-primary`, brand orange
(`brand-orange`) only for decorative fills. Status tints: `bg-success-tint text-success-ink` etc.
Touch targets ≥48 px. One primary action per card. No UUIDs, enums or "escrow/secured/released" in copy.

## Role namespaces are code-split
Only `common`, `status` and `auth` ship in the main bundle. The role namespaces (`farmer`, `buyer`,
`ops`) are registered by the modules that use them: any file that uses `farmer.*` keys starts with
`import "@/i18n/ns/farmer";` (same for `buyer`, `ops`), so the strings land in that role's chunks.
Shell code that every role loads (navigation, top bar, More sheet) must use `common.*` keys only.
Types still cover every key. The public landing page (`public/landing-page.html`) is static English
HTML outside the i18n system.

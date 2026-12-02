/**
 * Navigation per role (DESIGN.md "Field-role navigation" and "Routes").
 * The single source for the phone bottom nav, the "More" sheet/page, the
 * desktop sidebar and each role's landing route.
 */
import {
  IconBuildingStore,
  IconBuildingWarehouse,
  IconBulb,
  IconCash,
  IconChartBar,
  IconClipboardCheck,
  IconClipboardList,
  IconArrowsExchange,
  IconFileInvoice,
  IconFileText,
  IconHelpCircle,
  IconHome,
  IconInfoCircle,
  IconList,
  IconLock,
  IconMapPin,
  IconMessage,
  IconPackage,
  IconPackageExport,
  IconPackageImport,
  IconPlant2,
  IconReceipt,
  IconRoute,
  IconSeeding,
  IconShoppingCart,
  IconSun,
  IconTruck,
  IconTruckDelivery,
  IconUserCircle,
  IconUsers,
  IconUsersGroup,
  type Icon,
} from "@tabler/icons-react";
import type { UserRole } from "@/contexts/AuthContext";
import type { TranslationKey } from "@/i18n";

/** Every route the shell links to. Page engineers: import paths from here. */
export const PATHS = {
  dashboard: "/dashboard",
  more: "/dashboard/more",
  notifications: "/dashboard/notifications",
  profile: "/dashboard/profile",
  changePassword: "/dashboard/change-password",
  payments: "/dashboard/payments",

  farmerHome: "/dashboard/farmer/home",
  farmerOrders: "/dashboard/farmer/orders",
  farmerSell: "/dashboard/farmer/sell",
  farmerSellNew: "/dashboard/farmer/sell/new",
  farmerPickups: "/dashboard/farmer/pickup-schedules",
  farmerAdvice: "/dashboard/farmer/advice",
  farmerPayments: "/dashboard/farmer/payments",
  farmerInputs: "/dashboard/farmer/inputs",
  leadApprovals: "/dashboard/lead-farmer",
  farmerRfqs: "/dashboard/farmer/rfqs",
  farmerOffers: "/dashboard/farmer/negotiations",
  farmerSales: "/dashboard/farmer/sales",

  buyerBuy: "/dashboard/buyer/marketplace",
  buyerOrders: "/dashboard/buyer/orders",
  buyerTrack: "/dashboard/buyer/deliveries",
  buyerRequests: "/dashboard/buyer/sourcing-requests",
  buyerPayments: "/dashboard/buyer/payments",
  buyerRfqs: "/dashboard/buyer/rfqs",
  buyerOffers: "/dashboard/buyer/negotiations",
  buyerSpending: "/dashboard/buyer/spending",

  aggToday: "/dashboard/aggregation/today",
  aggOverview: "/dashboard/aggregation",
  aggStockIn: "/dashboard/aggregation/stock-in",
  aggOrders: "/dashboard/aggregation/order-processing",
  aggStock: "/dashboard/aggregation/inventory",
  aggReceiveWard: "/dashboard/aggregation/receive-ward",
  aggStockOut: "/dashboard/aggregation/stock-out",
  aggBuyerMatching: "/dashboard/aggregation/buyer-matching",
  aggReports: "/dashboard/aggregation/reports",
  aggFarmers: "/dashboard/aggregation/farmers",

  transportJobs: "/dashboard/transport-provider/jobs",
  transportOverview: "/dashboard/transport-provider",
  transportActive: "/dashboard/deliveries",
  transportEarnings: "/dashboard/earnings",
  transportSchedules: "/dashboard/transport-provider/pickup-schedules",
  transportRequests: "/dashboard/transport-requests",
  transportCollection: "/dashboard/collection",
  transportCompleted: "/dashboard/completed-deliveries",

  inputOrders: "/dashboard/input-orders",
  inputProducts: "/dashboard/inputs",
  inputCustomers: "/dashboard/customers",
  inputOverview: "/dashboard/input-provider",

  officerHome: "/dashboard/county-officer",
  staffHome: "/dashboard/staff",
  help: "/dashboard/help",
} as const;

export interface NavItem {
  key: string;
  labelKey: TranslationKey;
  path: string;
  icon: Icon;
  /** Other path prefixes that make this item active (e.g. detail pages). */
  match?: string[];
  /** Active only on exactly `path` (for overview pages that prefix others). */
  exact?: boolean;
  /** Count badge published with `setNavBadge(badgeKey, n)` (src/lib/nav-badges.ts). */
  badgeKey?: string;
  /** Plural message ({count}) read by screen readers for the badge. */
  badgeLabelKey?: TranslationKey;
}

export interface RoleNavigation {
  /** Phone bottom nav (≤4 items; "More" is added by the shell). Empty for desk roles. */
  bottom: NavItem[];
  /** Items in the "More" sheet/page (help, language and sign out are added by the shell). */
  more: NavItem[];
  /** Desktop sidebar (and the phone drawer for officer/staff). */
  sidebar: NavItem[];
  /** Where the role lands after sign-in and on /dashboard. */
  home: string;
}

/** Roles that get the phone bottom navigation (DESIGN.md "Layout"). */
export const FIELD_ROLES: readonly UserRole[] = [
  "farmer",
  "lead_farmer",
  "buyer",
  "aggregation_manager",
  "transport_provider",
  "input_provider",
];

export function isFieldRole(role: UserRole | null | undefined): boolean {
  return !!role && FIELD_ROLES.includes(role);
}

const item = (key: string, labelKey: TranslationKey, path: string, icon: Icon, extra: Partial<NavItem> = {}): NavItem => ({
  key,
  labelKey,
  path,
  icon,
  ...extra,
});

const profileItem = item("profile", "common.nav.profileLanguage", PATHS.profile, IconUserCircle, {
  match: [PATHS.changePassword],
});
/** How-to guides: last item of every sidebar (phones: the "More" sheet links them under Help). */
const helpItem = item("help", "common.nav.help", PATHS.help, IconHelpCircle);

// ---- Farmer / lead farmer ----
const farmerHome = item("home", "common.nav.home", PATHS.farmerHome, IconHome);
const farmerOrders = item("orders", "common.nav.orders", PATHS.farmerOrders, IconClipboardList, {
  match: ["/dashboard/orders"],
});
const farmerSell = item("sell", "common.nav.sell", PATHS.farmerSell, IconPlant2);
const farmerPickups = item("pickups", "common.nav.pickups", PATHS.farmerPickups, IconTruck);
const farmerMore: NavItem[] = [
  item("payments", "common.nav.payments", PATHS.farmerPayments, IconCash),
  item("rfqs", "common.nav.requestsForQuotes", PATHS.farmerRfqs, IconFileInvoice),
  item("offers", "common.nav.priceOffers", PATHS.farmerOffers, IconArrowsExchange),
  item("sales", "common.nav.mySales", PATHS.farmerSales, IconChartBar),
  item("inputs", "common.nav.buyInputs", PATHS.farmerInputs, IconSeeding),
  item("advice", "common.nav.advice", PATHS.farmerAdvice, IconBulb),
  profileItem,
];

const farmerNav: RoleNavigation = {
  bottom: [farmerHome, farmerOrders, farmerSell, farmerPickups],
  more: farmerMore,
  sidebar: [farmerHome, farmerOrders, farmerSell, farmerPickups, ...farmerMore, helpItem],
  home: PATHS.farmerHome,
};

const leadApprovals = item("approvals", "common.nav.approvals", PATHS.leadApprovals, IconClipboardCheck, {
  badgeKey: "leadApprovals",
  badgeLabelKey: "common.nav.approvalsBadge",
});
const leadFarmerNav: RoleNavigation = {
  bottom: [farmerHome, farmerOrders, farmerSell, leadApprovals],
  more: [farmerPickups, ...farmerMore],
  sidebar: [farmerHome, farmerOrders, farmerSell, leadApprovals, farmerPickups, ...farmerMore, helpItem],
  home: PATHS.farmerHome,
};

// ---- Buyer ----
const buyerBottom: NavItem[] = [
  item("buy", "common.nav.buy", PATHS.buyerBuy, IconBuildingStore, { match: ["/marketplace"] }),
  item("orders", "common.nav.orders", PATHS.buyerOrders, IconClipboardList),
  item("track", "common.nav.track", PATHS.buyerTrack, IconTruckDelivery),
  item("requests", "common.nav.requests", PATHS.buyerRequests, IconFileText),
];
const buyerMore: NavItem[] = [
  item("payments", "common.nav.payments", PATHS.buyerPayments, IconCash),
  item("rfqs", "common.nav.requestsForQuotes", PATHS.buyerRfqs, IconFileInvoice),
  item("offers", "common.nav.priceOffers", PATHS.buyerOffers, IconArrowsExchange),
  item("spending", "common.nav.spending", PATHS.buyerSpending, IconChartBar),
  profileItem,
];
const buyerNav: RoleNavigation = {
  bottom: buyerBottom,
  more: buyerMore,
  sidebar: [...buyerBottom, ...buyerMore, helpItem],
  home: PATHS.buyerBuy,
};

// ---- Aggregation centre manager ----
const aggBottom: NavItem[] = [
  item("today", "common.nav.today", PATHS.aggToday, IconSun),
  item("stockIn", "common.nav.stockIn", PATHS.aggStockIn, IconPackageImport),
  item("orders", "common.nav.orders", PATHS.aggOrders, IconClipboardList, { match: ["/dashboard/aggregation/orders"] }),
  item("stock", "common.nav.stock", PATHS.aggStock, IconBuildingWarehouse, {
    match: ["/dashboard/aggregation/storage", "/dashboard/aggregation/capacity"],
  }),
];
const aggMore: NavItem[] = [
  item("receiveWard", "common.nav.receiveFromWard", PATHS.aggReceiveWard, IconPackage),
  item("stockOut", "common.nav.stockOut", PATHS.aggStockOut, IconPackageExport),
  item("buyerMatching", "common.nav.buyerMatching", PATHS.aggBuyerMatching, IconLock),
  item("reports", "common.nav.reports", PATHS.aggReports, IconFileText),
  item("farmers", "common.nav.farmers", PATHS.aggFarmers, IconUsersGroup),
  profileItem,
];
const aggregationNav: RoleNavigation = {
  bottom: aggBottom,
  more: aggMore,
  sidebar: [...aggBottom, ...aggMore, helpItem],
  home: PATHS.aggToday,
};

// ---- Transporter ----
const transportBottom: NavItem[] = [
  item("jobs", "common.nav.jobs", PATHS.transportJobs, IconRoute),
  item("active", "common.nav.active", PATHS.transportActive, IconTruck),
  item("earnings", "common.nav.earnings", PATHS.transportEarnings, IconCash),
];
const transportMore: NavItem[] = [
  item("schedules", "common.nav.pickupSchedules", PATHS.transportSchedules, IconTruckDelivery),
  profileItem,
];
const transportNav: RoleNavigation = {
  bottom: transportBottom,
  more: transportMore,
  sidebar: [...transportBottom, ...transportMore, helpItem],
  home: PATHS.transportJobs,
};

// ---- Input provider ----
const inputBottom: NavItem[] = [
  item("orders", "common.nav.orders", PATHS.inputOrders, IconShoppingCart),
  item("products", "common.nav.products", PATHS.inputProducts, IconSeeding, { match: ["/dashboard/input-inventory"] }),
  item("customers", "common.nav.customers", PATHS.inputCustomers, IconUsers),
];
const inputMore: NavItem[] = [
  item("sales", "common.nav.inputSales", PATHS.inputOverview, IconChartBar),
  item("payments", "common.nav.payments", PATHS.payments, IconReceipt),
  profileItem,
];
const inputNav: RoleNavigation = {
  bottom: inputBottom,
  more: inputMore,
  sidebar: [...inputBottom, ...inputMore, helpItem],
  home: PATHS.inputOrders,
};

// ---- Desk roles (sidebar only; English is fine for them) ----
const officerSidebar: NavItem[] = [
  item("dashboard", "common.nav.officerHome", PATHS.officerHome, IconChartBar, { exact: true }),
  item("farmers", "common.nav.farmers", "/dashboard/county-officer/farmers", IconUsers),
  item("quality", "common.nav.qualityStandards", "/dashboard/county-officer/quality-standards", IconClipboardCheck),
  item("location", "common.nav.locationSummary", "/dashboard/county-officer/location-summary", IconMapPin),
  item("centers", "common.nav.centers", "/dashboard/county-officer/centers", IconBuildingWarehouse),
  item("advisory", "common.nav.advisory", "/dashboard/county-officer/advisory", IconInfoCircle),
  helpItem,
];
const staffSidebar: NavItem[] = [
  item("dashboard", "common.nav.dashboard", PATHS.staffHome, IconChartBar, { exact: true }),
  item("users", "common.nav.users", "/dashboard/staff/users", IconUsers),
  item("approvals", "common.nav.commodityApproval", PATHS.leadApprovals, IconClipboardCheck),
  item("messages", "common.nav.messages", "/dashboard/staff/messages", IconMessage),
  item("groups", "common.nav.farmerGroups", "/dashboard/staff/farmer-groups", IconUsersGroup),
  item("centers", "common.nav.aggregationCenters", "/dashboard/staff/aggregation-centers", IconBuildingWarehouse),
  item("locations", "common.nav.locations", "/dashboard/staff/locations", IconMapPin),
  item("commodity", "common.nav.commoditySettings", "/dashboard/staff/commodity-settings", IconList),
  item("logs", "common.nav.activityLogs", "/dashboard/staff/activity-logs", IconFileText),
  item("analytics", "common.nav.analytics", "/dashboard/staff/analytics", IconChartBar),
  item("reports", "common.nav.reports", "/dashboard/staff/reports", IconFileText),
  helpItem,
];

const EMPTY_NAV: RoleNavigation = { bottom: [], more: [profileItem], sidebar: [], home: "/unauthorized" };

export function navigationForRole(role: UserRole | null | undefined): RoleNavigation {
  switch (role) {
    case "farmer":
      return farmerNav;
    case "lead_farmer":
      return leadFarmerNav;
    case "buyer":
      return buyerNav;
    case "aggregation_manager":
      return aggregationNav;
    case "transport_provider":
      return transportNav;
    case "input_provider":
      return inputNav;
    case "officer":
    case "county_officer":
    case "extension_officer":
      return { bottom: [], more: [profileItem], sidebar: officerSidebar, home: PATHS.officerHome };
    case "staff":
    case "admin": // same navigation as staff for now; admin-only screens are added on top
      return { bottom: [], more: [profileItem], sidebar: staffSidebar, home: PATHS.staffHome };
    default:
      return EMPTY_NAV;
  }
}

/** Translation key of a role's display name: `t(roleLabelKey(user.role))` → "Administrator". */
export function roleLabelKey(role: UserRole | null | undefined): TranslationKey {
  return `common.roles.${role ?? "unknown"}` as TranslationKey;
}

/** Post-login landing route (also where /dashboard redirects). */
export function homePathForRole(role: UserRole | null | undefined): string {
  return navigationForRole(role).home;
}

function matchLength(item: NavItem, pathname: string): number {
  const path = pathname.replace(/\/+$/, "") || "/";
  const prefixes = item.exact ? [] : [item.path, ...(item.match ?? [])];
  let best = path === item.path ? item.path.length + 1 : 0;
  for (const p of prefixes) {
    if (path === p || path.startsWith(`${p}/`)) best = Math.max(best, p.length);
  }
  return best;
}

/** The key of the item that best matches `pathname` (longest prefix wins), or null. */
export function activeNavKey(items: readonly NavItem[], pathname: string): string | null {
  let bestKey: string | null = null;
  let bestLen = 0;
  for (const it of items) {
    const len = matchLength(it, pathname);
    if (len > bestLen) {
      bestLen = len;
      bestKey = it.key;
    }
  }
  return bestKey;
}

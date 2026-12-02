/**
 * After sign-in, when the browser is idle, download the chunks of the role's
 * core screens (its bottom-nav destinations) so the first tap is instant.
 * Skipped on Save-Data and 2G. Pages that pull in heavy libraries (maps,
 * charts, PDF) are deliberately not prefetched.
 */
import type { UserRole } from "@/contexts/AuthContext";
import { loaders, type PageName } from "./loaders";

const CORE_PAGES: Partial<Record<UserRole, PageName[]>> = {
  farmer: ["FarmerHome", "FarmerOrders", "FarmerOrderDetails", "FarmerSell", "FarmerPickups"],
  lead_farmer: ["FarmerHome", "FarmerOrders", "FarmerOrderDetails", "FarmerSell", "PendingApprovalPage"],
  buyer: ["BuyerMarketplace", "BuyerOrders", "BuyerOrderDetails", "BuyerTrack", "SourcingRequests"],
  aggregation_manager: ["AggregationToday", "StockInForm", "OrderProcessing", "InventoryManagement"],
  transport_provider: ["TransporterJobs", "PickupScheduleManagement", "TransporterEarnings"],
  input_provider: ["InputOrders", "InputManagement", "InputCustomers"],
};

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

function shouldSkip(): boolean {
  const conn = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
  if (!navigator.onLine) return true;
  if (conn?.saveData) return true;
  return conn?.effectiveType === "slow-2g" || conn?.effectiveType === "2g";
}

const whenIdle = (fn: () => void) => {
  const ric = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number })
    .requestIdleCallback;
  if (ric) ric(fn, { timeout: 4000 });
  else window.setTimeout(fn, 2000);
};

const prefetched = new Set<PageName>();

export function prefetchRolePages(role: UserRole | null | undefined) {
  if (!role || shouldSkip()) return;
  const queue = (CORE_PAGES[role] ?? []).filter((p) => !prefetched.has(p));
  const next = () => {
    const page = queue.shift();
    if (!page || shouldSkip()) return;
    prefetched.add(page);
    loaders[page]()
      .catch(() => prefetched.delete(page))
      .finally(() => whenIdle(next));
  };
  whenIdle(next);
}

/** The page each role lands on (navigation.ts `home`), by path. */
const HOME_PAGES: Record<string, PageName> = {
  "/dashboard/farmer/home": "FarmerHome",
  "/dashboard/buyer/marketplace": "BuyerMarketplace",
  "/dashboard/aggregation/today": "AggregationToday",
  "/dashboard/transport-provider/jobs": "TransporterJobs",
  "/dashboard/input-orders": "InputOrders",
  "/dashboard/county-officer": "OfficerDashboard",
  "/dashboard/staff": "StaffDashboard",
};

/**
 * Called by main.tsx before React starts when this device has a signed-in
 * user: start downloading the home screen's chunk now, in parallel with the
 * entry bundle and the session check, instead of after them (on 2G every
 * waterfall step costs about two seconds).
 */
export function prefetchHomePage(pathname: string, homePath: string) {
  const path = pathname.replace(/\/+$/, "") || "/";
  const page = HOME_PAGES[path === "/dashboard" ? homePath : path];
  if (page) void loaders[page]().catch(() => undefined);
}

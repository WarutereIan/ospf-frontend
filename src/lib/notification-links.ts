/**
 * Notification links (`actionUrl`) from the server, old push notifications and
 * SMS: map them to the screen for the signed-in role (same mapping as
 * UX_API_CONTRACT "Fix round" → In-app notifications). New notifications carry
 * `/dashboard/...` paths; older ones use short paths like `/orders/:id`.
 * Used by the notifications list (so the card links straight to the right
 * screen) and by the safety-net routes in App.tsx.
 */
import type { UserRole } from "@/contexts/AuthContext";
import { homePathForRole } from "@/lib/navigation";

const isFarmer = (role: UserRole) => role === "farmer" || role === "lead_farmer";
const enc = encodeURIComponent;

/** Old short paths handled here (also registered as routes in App.tsx). */
export const LEGACY_LINK_PATTERNS = [
  "/orders/:id",
  "/inputs/orders/:id",
  "/transport/:id",
  "/listings/pending-approval",
  "/listings/:id/edit",
  "/listings/:id",
  "/pickup-schedules/:id",
  "/pickup-bookings/:id",
  "/payments/*",
  "/rfqs/*",
  "/negotiations/*",
  "/sourcing-requests/*",
  "/recurring-orders/*",
  "/stock-transactions/*",
  "/aggregation/stock-transactions",
  "/aggregation/quality-checks/*",
] as const;

/**
 * Aggregation quality-check links (old `/aggregation/quality-checks?transactionId=` and the retired
 * `/dashboard/aggregation/quality-checks/*` screens): a ward transfer's second check opens Receive
 * from ward on that check, an order's check opens the order, anything else the centre's orders.
 */
function centreQualityCheckTarget(query: URLSearchParams, rest: string[], role: UserRole): string {
  if (role !== "aggregation_manager") return homePathForRole(role);
  const tx = query.get("transactionId");
  const order = query.get("orderId");
  if (tx) return `/dashboard/aggregation/receive-ward?transactionId=${enc(tx)}`;
  if (order) return `/dashboard/aggregation/orders/${enc(order)}`;
  if (rest[0] && rest[0] !== "new") return "/dashboard/aggregation/receive-ward";
  return "/dashboard/aggregation/order-processing";
}

/** The in-app path for an old/short link, or null when it is not one. */
export function legacyLinkTarget(path: string, role: UserRole | null | undefined): string | null {
  const r: UserRole = role ?? "unknown";
  const home = homePathForRole(r);
  // Old advisory links: /dashboard/farmer?advisory=<id>
  if (/^\/dashboard\/farmer\/?\?(.*&)?advisory=/.test(path)) return isFarmer(r) ? "/dashboard/farmer/advice" : "/dashboard/notifications";
  const clean = path.split(/[?#]/)[0].replace(/\/+$/, "");
  const query = new URLSearchParams(path.split("#")[0].split("?")[1] ?? "");
  const seg = clean.split("/").filter(Boolean);
  const id = (i: number) => (seg[i] ? enc(decodeURIComponent(seg[i])) : "");

  switch (seg[0]) {
    case "orders":
      if (!seg[1]) break;
      if (isFarmer(r)) return `/dashboard/farmer/orders/${id(1)}`;
      if (r === "buyer") return `/dashboard/buyer/orders/${id(1)}`;
      if (r === "aggregation_manager") return `/dashboard/aggregation/orders/${id(1)}`;
      if (r === "transport_provider") return "/dashboard/transport-provider/jobs";
      return home;
    case "inputs":
      if (seg[1] !== "orders") break;
      if (r === "input_provider") return "/dashboard/input-orders";
      if (isFarmer(r)) return "/dashboard/farmer/inputs";
      return home;
    case "transport":
      if (!seg[1]) break;
      if (r === "transport_provider") return "/dashboard/transport-provider/jobs";
      if (isFarmer(r)) return "/dashboard/farmer/pickup-schedules";
      if (r === "buyer") return "/dashboard/buyer/deliveries";
      if (r === "aggregation_manager") return "/dashboard/aggregation/order-processing";
      return home;
    case "listings":
      if (seg[1] === "pending-approval") {
        return r === "lead_farmer" || r === "staff" || r === "admin" ? "/dashboard/lead-farmer" : home;
      }
      if (!seg[1]) break;
      if (isFarmer(r)) return "/dashboard/farmer/sell";
      if (r === "staff" || r === "admin") return "/dashboard/lead-farmer";
      return home;
    case "pickup-schedules":
      if (r === "transport_provider") return seg[1] ? `/dashboard/transport-provider/pickup-schedules/${id(1)}` : "/dashboard/transport-provider/pickup-schedules";
      if (isFarmer(r)) return "/dashboard/farmer/pickup-schedules";
      return home;
    case "pickup-bookings":
      if (isFarmer(r)) return "/dashboard/farmer/pickup-schedules";
      if (r === "transport_provider") return "/dashboard/transport-provider/pickup-schedules";
      return home;
    case "payments":
      if (isFarmer(r)) return "/dashboard/farmer/payments";
      if (r === "buyer") return "/dashboard/buyer/payments";
      if (r === "input_provider" || r === "transport_provider") return "/dashboard/payments";
      return home;
    case "rfqs":
    case "negotiations":
    case "sourcing-requests":
    case "recurring-orders":
      if (isFarmer(r)) return "/dashboard/farmer/sell";
      if (r === "buyer") return "/dashboard/buyer/sourcing-requests";
      return home;
    case "stock-transactions":
      return r === "aggregation_manager" ? "/dashboard/aggregation/inventory" : home;
    case "aggregation":
      if (seg[1] === "stock-transactions") return r === "aggregation_manager" ? "/dashboard/aggregation/inventory" : home;
      if (seg[1] === "quality-checks") return centreQualityCheckTarget(query, seg.slice(2), r);
      break;
    case "dashboard":
      if (seg[1] === "aggregation" && seg[2] === "quality-checks") return centreQualityCheckTarget(query, seg.slice(3), r);
      break;
  }
  return null;
}

/** Where a notification card should go: the mapped path, the server path as is, or null (no link). */
export function notificationHref(actionUrl: string | null | undefined, role: UserRole | null | undefined): string | null {
  if (!actionUrl || !actionUrl.startsWith("/") || actionUrl.startsWith("//")) return null;
  return legacyLinkTarget(actionUrl, role) ?? actionUrl;
}

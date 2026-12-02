/* eslint-disable react-refresh/only-export-components -- centre order status: chip plus the helpers the screens share */
/**
 * One status vocabulary for the centre's order list and order page. Where a
 * state is the same one the farmer or buyer sees, the centre reads the same
 * words (DESIGN.md farmer table, status.buyerOrder); the rest name the
 * centre's next job. IN_TRANSIT is split: before the stock-out it is the farm
 * pickup on its way to the centre, after it the delivery to the buyer.
 */
import { IconAlertTriangle, IconBan, IconCircleCheck, IconClock, IconHandStop, IconPackage, IconTruck, type Icon } from "@tabler/icons-react";
import { useT } from "@/i18n";
import { StatusChip } from "@/components/ui/status-chip";
import type { StatusTone } from "@/lib/status";
import type { MarketOrder } from "@/services/opsApi";
import "@/i18n/ns/ops";

export type CentreStatusKey =
  | "ORDER_PLACED"
  | "ORDER_ACCEPTED"
  | "PAYMENT_SECURED"
  | "READY_TO_PROCESS"
  | "PROCESSING"
  | "READY_FOR_COLLECTION"
  | "RELEASED"
  | "COLLECTED"
  | "IN_TRANSIT_TO_CENTRE"
  | "IN_TRANSIT_TO_BUYER"
  | "AT_AGGREGATION"
  | "QUALITY_CHECKED"
  | "QUALITY_APPROVED"
  | "QUALITY_REJECTED"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "COMPLETED"
  | "REJECTED"
  | "DISPUTED"
  | "CANCELLED";

const KNOWN = new Set<string>([
  "ORDER_PLACED",
  "ORDER_ACCEPTED",
  "PAYMENT_SECURED",
  "READY_TO_PROCESS",
  "PROCESSING",
  "READY_FOR_COLLECTION",
  "RELEASED",
  "COLLECTED",
  "AT_AGGREGATION",
  "QUALITY_CHECKED",
  "QUALITY_APPROVED",
  "QUALITY_REJECTED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "COMPLETED",
  "REJECTED",
  "DISPUTED",
  "CANCELLED",
]);

type OrderLike = Pick<MarketOrder, "status"> & { stockOutRecorded?: boolean | null };

export function centreStatusKey(o: OrderLike): CentreStatusKey | null {
  const s = String(o.status ?? "").toUpperCase();
  if (s === "IN_TRANSIT") return o.stockOutRecorded ? "IN_TRANSIT_TO_BUYER" : "IN_TRANSIT_TO_CENTRE";
  return KNOWN.has(s) ? (s as CentreStatusKey) : null;
}

/** The farm-pickup path (lifecycle B): produce comes to the centre for this order, is checked, then dispatched. */
export function isFarmPickup(o: OrderLike): boolean {
  const k = centreStatusKey(o);
  return k === "IN_TRANSIT_TO_CENTRE" || k === "AT_AGGREGATION" || k === "QUALITY_CHECKED" || k === "QUALITY_APPROVED" || k === "QUALITY_REJECTED" || k === "OUT_FOR_DELIVERY";
}

export const needsReceive = (o: OrderLike) => centreStatusKey(o) === "IN_TRANSIT_TO_CENTRE";
export const needsQualityCheck = (o: OrderLike) => {
  const k = centreStatusKey(o);
  return k === "AT_AGGREGATION" || k === "QUALITY_CHECKED";
};

const META: Record<CentreStatusKey, [StatusTone, Icon]> = {
  ORDER_PLACED: ["neutral", IconClock],
  ORDER_ACCEPTED: ["neutral", IconClock],
  PAYMENT_SECURED: ["info", IconClock],
  READY_TO_PROCESS: ["warning", IconHandStop],
  PROCESSING: ["info", IconPackage],
  READY_FOR_COLLECTION: ["warning", IconPackage],
  RELEASED: ["info", IconPackage],
  COLLECTED: ["success", IconCircleCheck],
  IN_TRANSIT_TO_CENTRE: ["info", IconTruck],
  IN_TRANSIT_TO_BUYER: ["info", IconTruck],
  AT_AGGREGATION: ["warning", IconHandStop],
  QUALITY_CHECKED: ["warning", IconHandStop],
  QUALITY_APPROVED: ["warning", IconPackage],
  QUALITY_REJECTED: ["danger", IconAlertTriangle],
  OUT_FOR_DELIVERY: ["info", IconTruck],
  DELIVERED: ["info", IconPackage],
  COMPLETED: ["success", IconCircleCheck],
  REJECTED: ["neutral", IconBan],
  DISPUTED: ["danger", IconAlertTriangle],
  CANCELLED: ["neutral", IconBan],
};

/** Status chip for an order at the centre (text + icon, never colour only). */
export function CentreOrderChip({ order, size }: { order: OrderLike; size?: "sm" | "md" }) {
  const t = useT();
  const key = centreStatusKey(order);
  if (!key) return <StatusChip tone="neutral" size={size} label={t("ops.aggregation.orderStatus.unknown")} />;
  const [tone, icon] = META[key];
  return <StatusChip tone={tone} icon={icon} size={size} label={t(`ops.aggregation.orderStatus.${key}`)} />;
}

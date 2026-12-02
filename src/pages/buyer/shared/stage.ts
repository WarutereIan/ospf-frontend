/**
 * How a marketplace order looks to the buyer: one plain stage word, a 4-step
 * progress (Accepted → Paid → Ready at centre / On the way → Received), the
 * filter group, and which action the buyer can take now.
 */
import type { StatusTone } from "@/lib/status";
import { normalizeStatus } from "@/lib/status";
import type { Order } from "@/services/buyerService";
import { PATHS } from "@/lib/navigation";

export const orderPath = (id: string) => `${PATHS.buyerOrders}/${encodeURIComponent(id)}`;

export type BuyerStage =
  | "waitingAccept"
  | "payNow"
  | "paidWaiting"
  | "preparing"
  | "releasing"
  | "readyToCollect"
  | "collected"
  | "onTheWay"
  | "delivered"
  | "done"
  | "cancelled"
  | "declined"
  | "problem";

export type BuyerGroup = "active" | "ready" | "done" | "cancelled";
export const BUYER_GROUPS: readonly BuyerGroup[] = ["active", "ready", "done", "cancelled"];

export function isDelivery(order: Pick<Order, "fulfillmentType">): boolean {
  return order.fulfillmentType === "request_transport";
}

export function buyerStage(order: Pick<Order, "status" | "fulfillmentType" | "stockOutRecorded">): BuyerStage {
  const s = normalizeStatus(order.status);
  const delivery = isDelivery(order);
  switch (s) {
    case "ORDER_PLACED":
      return "waitingAccept";
    case "ORDER_ACCEPTED":
      return "payNow";
    case "PAYMENT_SECURED":
      return "paidWaiting";
    case "RELEASED":
      return delivery ? "onTheWay" : "readyToCollect";
    case "COLLECTED":
      return delivery ? "onTheWay" : "collected";
    case "IN_TRANSIT":
      // Before the centre's stock-out this is the farm → centre leg.
      return delivery && order.stockOutRecorded ? "onTheWay" : "preparing";
    case "OUT_FOR_DELIVERY":
      return "onTheWay";
    case "DELIVERED":
      return "delivered";
    case "COMPLETED":
      return "done";
    case "CANCELLED":
      return "cancelled";
    case "REJECTED":
      return "declined";
    case "DISPUTED":
    case "QUALITY_REJECTED":
      return "problem";
    case "READY_FOR_COLLECTION":
    case "QUALITY_APPROVED":
      // Ready at the centre but not released from its stock yet (self pickup).
      return delivery || order.stockOutRecorded ? "preparing" : "releasing";
    default:
      // READY_TO_PROCESS … QUALITY_CHECK and anything new: being prepared.
      return "preparing";
  }
}

export const STAGE_TONE: Record<BuyerStage, StatusTone> = {
  waitingAccept: "info",
  payNow: "warning",
  paidWaiting: "info",
  preparing: "info",
  releasing: "info",
  readyToCollect: "warning",
  collected: "warning",
  onTheWay: "info",
  delivered: "warning",
  done: "success",
  cancelled: "neutral",
  declined: "neutral",
  problem: "danger",
};

export function buyerGroup(stage: BuyerStage): BuyerGroup {
  switch (stage) {
    case "readyToCollect":
    case "collected":
    case "delivered":
      return "ready";
    case "done":
      return "done";
    case "cancelled":
    case "declined":
      return "cancelled";
    default:
      return "active";
  }
}

/** Orders that belong on the Track screen: paid and on their way to the buyer. */
export function isTrackable(stage: BuyerStage): boolean {
  return stage === "preparing" || stage === "releasing" || stage === "readyToCollect" || stage === "collected" || stage === "onTheWay" || stage === "delivered";
}

export type StepKey = "accepted" | "paid" | "third" | "received";

/** Completed steps (0–4) of the buyer's 4-step progress. Null when stopped (cancelled / declined / problem). */
export function completedSteps(stage: BuyerStage): number | null {
  switch (stage) {
    case "waitingAccept":
      return 0;
    case "payNow":
    case "paidWaiting":
      return 1;
    case "preparing":
    case "releasing":
      return 2;
    case "readyToCollect":
    case "collected":
    case "onTheWay":
    case "delivered":
      return 3;
    case "done":
      return 4;
    default:
      return null;
  }
}

/** The farmer's first name for copy ("Waiting for John to accept"). */
export function firstName(full: string | null | undefined): string {
  return (full ?? "").trim().split(/\s+/)[0] ?? "";
}

/** Upper-case grade letter or "". */
export function gradeLetter(grade: string | null | undefined): string {
  const g = String(grade ?? "").trim().toUpperCase();
  return /^[A-C]$/.test(g) ? g : "";
}

/** "0712 345 678" from +254712345678 / 0712345678 (other formats unchanged). */
export function displayPhone(raw: string | null | undefined): string {
  const digits = String(raw ?? "").replace(/[^\d]/g, "");
  let local = digits;
  if (digits.startsWith("254") && digits.length === 12) local = `0${digits.slice(3)}`;
  if (/^0\d{9}$/.test(local)) return `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}`;
  return String(raw ?? "");
}

/** ORD-20261201-000004 that never breaks across lines (word joiners after the hyphens). */
export function unbreakable(ref: string): string {
  return ref.replace(/-/g, "-\u2060");
}

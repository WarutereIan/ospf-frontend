/**
 * Status vocabulary: maps backend status values (any case) to the translated
 * words in `src/i18n/locales/<lang>/status.ts`, a tone and an icon.
 *
 *   const meta = statusMeta("farmerOrder", order.status);
 *   <StatusChip tone={meta.tone} icon={meta.icon} label={t.dynamic(meta.labelKey)} />
 *   // or simply: <StatusChip kind="farmerOrder" status={order.status} />
 *
 *   farmerOrderStep("PAYMENT_SECURED") → { completed: 1, current: "paid", state: "active" }
 */
import {
  IconAlertTriangle,
  IconBan,
  IconCash,
  IconCircleCheck,
  IconClock,
  IconHandStop,
  IconInfoCircle,
  IconPackage,
  IconTruck,
  type Icon,
} from "@tabler/icons-react";

export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral";

export type StatusKind =
  | "farmerOrder"
  | "farmerOrderShort"
  | "buyerOrder"
  | "order"
  | "payment"
  | "buyerPayment"
  | "pickupBooking"
  | "pickupSchedule"
  | "pickupSlot"
  | "inputOrder"
  | "inputPayment"
  | "listing"
  | "transportRequest"
  | "rfq"
  | "quote"
  | "negotiation"
  | "recurring";

export interface StatusMeta {
  /** Translation key, e.g. "status.farmerOrder.ORDER_PLACED". Use with `t.dynamic()`. */
  labelKey: string;
  tone: StatusTone;
  icon: Icon;
  /** The normalised status (UPPER_CASE). */
  status: string;
}

/** "order_placed" / "Order Placed" / "ORDER_PLACED" → "ORDER_PLACED". */
export function normalizeStatus(status: string | null | undefined): string {
  return String(status ?? "")
    .trim()
    .replace(/[\s-]+/g, "_")
    .toUpperCase();
}

// ---- Marketplace orders: the farmer's grouping (DESIGN.md table) ----

/**
 * ONE status map for the farmer (audit round 3): the chip, the "what happens next"
 * line and the progress bar all come from these groups, so they never disagree.
 * After the farmer confirms the money (READY_TO_PROCESS) the next job is theirs:
 * take the produce to the centre (book a pickup or bring it).
 */
const TAKE_TO_CENTRE = new Set(["READY_TO_PROCESS"]);
const BEING_COLLECTED = new Set(["IN_TRANSIT"]);
const AT_CENTRE = new Set(["PROCESSING", "READY_FOR_COLLECTION", "AT_AGGREGATION", "QUALITY_CHECKED", "QUALITY_APPROVED", "QUALITY_REJECTED"]);
const ON_THE_WAY = new Set(["OUT_FOR_DELIVERY", "DELIVERED", "COLLECTED", "RELEASED"]);

/** Collapses the 19 order statuses into the groups the farmer sees. */
export function farmerOrderGroup(status: string | null | undefined): string {
  const s = normalizeStatus(status);
  if (TAKE_TO_CENTRE.has(s)) return "TAKE_TO_CENTRE";
  if (BEING_COLLECTED.has(s)) return "BEING_COLLECTED";
  if (AT_CENTRE.has(s)) return "AT_CENTRE";
  if (ON_THE_WAY.has(s)) return "ON_THE_WAY";
  return s;
}

export type FarmerStep = "accepted" | "paid" | "collected" | "done";
export const FARMER_STEPS: readonly FarmerStep[] = ["accepted", "paid", "collected", "done"];

export interface FarmerStepState {
  /** How many of the 4 steps are finished (0–4). */
  completed: number;
  /** The step the order is waiting on, or null when finished / stopped. */
  current: FarmerStep | null;
  state: "active" | "done" | "cancelled" | "problem";
}

/**
 * The farmer's 4-step progress (Accepted → Paid → Collected → Done).
 * "Paid" counts as finished only once the farmer confirmed the money
 * (PAYMENT_SECURED means the buyer *says* they paid: still the current step).
 */
export function farmerOrderStep(status: string | null | undefined): FarmerStepState {
  const s = normalizeStatus(status);
  if (s === "CANCELLED" || s === "REJECTED") return { completed: 0, current: null, state: "cancelled" };
  if (s === "DISPUTED") return { completed: 0, current: null, state: "problem" };
  if (s === "COMPLETED") return { completed: 4, current: null, state: "done" };
  if (ON_THE_WAY.has(s)) return { completed: 3, current: "done", state: "active" };
  if (BEING_COLLECTED.has(s) || AT_CENTRE.has(s) || TAKE_TO_CENTRE.has(s)) return { completed: 2, current: "collected", state: "active" };
  if (s === "ORDER_ACCEPTED" || s === "PAYMENT_SECURED") return { completed: 1, current: "paid", state: "active" };
  return { completed: 0, current: "accepted", state: "active" };
}

// ---- Tones and icons ----

const TONE_ICON: Record<StatusTone, Icon> = {
  success: IconCircleCheck,
  warning: IconHandStop,
  danger: IconAlertTriangle,
  info: IconClock,
  neutral: IconInfoCircle,
};

/** Per-kind overrides: status → [tone, icon?]. Anything not listed is "info". */
const TONES: Partial<Record<StatusKind, Record<string, [StatusTone, Icon?]>>> = {
  farmerOrder: {
    ORDER_PLACED: ["warning"],
    ORDER_ACCEPTED: ["info", IconClock],
    PAYMENT_SECURED: ["warning", IconCash],
    TAKE_TO_CENTRE: ["warning", IconPackage],
    BEING_COLLECTED: ["info", IconTruck],
    AT_CENTRE: ["info", IconPackage],
    ON_THE_WAY: ["info", IconTruck],
    COMPLETED: ["success"],
    CANCELLED: ["neutral", IconBan],
    REJECTED: ["neutral", IconBan],
    DISPUTED: ["danger"],
  },
  buyerOrder: {
    ORDER_PLACED: ["info"],
    ORDER_ACCEPTED: ["warning", IconCash],
    PAYMENT_SECURED: ["info"],
    READY_FOR_COLLECTION: ["warning", IconPackage],
    OUT_FOR_DELIVERY: ["info", IconTruck],
    IN_TRANSIT: ["info", IconTruck],
    DELIVERED: ["warning", IconPackage],
    QUALITY_REJECTED: ["danger"],
    COMPLETED: ["success"],
    COLLECTED: ["success"],
    CANCELLED: ["neutral", IconBan],
    REJECTED: ["neutral", IconBan],
    DISPUTED: ["danger"],
  },
  order: {
    ORDER_PLACED: ["warning"],
    QUALITY_REJECTED: ["danger"],
    COMPLETED: ["success"],
    CANCELLED: ["neutral", IconBan],
    REJECTED: ["neutral", IconBan],
    DISPUTED: ["danger"],
  },
  payment: {
    PENDING: ["neutral", IconClock],
    SECURED: ["warning", IconCash],
    CONFIRMED_BY_FARMER: ["success"],
    RELEASED: ["success"],
    REFUNDED: ["neutral"],
    DISPUTED: ["danger"],
    FAILED: ["danger"],
  },
  buyerPayment: {
    PENDING: ["warning", IconCash],
    SECURED: ["info"],
    CONFIRMED_BY_FARMER: ["success"],
    RELEASED: ["success"],
    REFUNDED: ["neutral"],
    DISPUTED: ["danger"],
    FAILED: ["danger"],
  },
  pickupBooking: {
    CONFIRMED: ["info", IconClock],
    PICKED_UP: ["info", IconTruck],
    COMPLETED: ["success"],
    CANCELLED: ["neutral", IconBan],
  },
  pickupSchedule: {
    DRAFT: ["neutral"],
    PUBLISHED: ["info"],
    ACTIVE: ["warning", IconTruck],
    COMPLETED: ["success"],
    CANCELLED: ["neutral", IconBan],
  },
  pickupSlot: {
    AVAILABLE: ["success"],
    BOOKED: ["info"],
    FULL: ["neutral"],
    COMPLETED: ["success"],
    CANCELLED: ["neutral", IconBan],
  },
  inputOrder: {
    PENDING: ["warning"],
    READY_FOR_PICKUP: ["warning", IconPackage],
    IN_TRANSIT: ["info", IconTruck],
    DELIVERED: ["success"],
    COMPLETED: ["success"],
    CANCELLED: ["neutral", IconBan],
    REJECTED: ["neutral", IconBan],
  },
  inputPayment: {
    PENDING: ["warning", IconCash],
    PAID: ["success"],
    REFUNDED: ["neutral"],
  },
  listing: {
    AWAITING_FARMER: ["warning", IconClock],
    PENDING_LEAD_APPROVAL: ["info", IconClock],
    REVISION_REQUESTED: ["warning"],
    ACTIVE: ["success"],
    SOLD: ["success"],
    INACTIVE: ["neutral"],
    EXPIRED: ["neutral"],
  },
  transportRequest: {
    PENDING: ["warning"],
    IN_TRANSIT_PICKUP: ["info", IconTruck],
    IN_TRANSIT_DELIVERY: ["info", IconTruck],
    DELIVERED: ["success"],
    COMPLETED: ["success"],
    REJECTED: ["neutral", IconBan],
    CANCELLED: ["neutral", IconBan],
  },
  // Requests for quotes, quotes and price offers: one vocabulary for farmers and buyers.
  rfq: {
    DRAFT: ["neutral"],
    PUBLISHED: ["info", IconClock],
    CLOSED: ["warning", IconHandStop],
    EVALUATING: ["warning", IconHandStop],
    AWARDED: ["success"],
    CANCELLED: ["neutral", IconBan],
  },
  quote: {
    SUBMITTED: ["info", IconClock],
    UNDER_REVIEW: ["info", IconClock],
    SHORTLISTED: ["info", IconClock],
    AWARDED: ["success"],
    REJECTED: ["neutral", IconBan],
    WITHDRAWN: ["neutral", IconBan],
  },
  negotiation: {
    PENDING: ["warning", IconHandStop],
    COUNTER_OFFER: ["warning", IconHandStop],
    ACCEPTED: ["success"],
    CONVERTED: ["success"],
    REJECTED: ["neutral", IconBan],
    EXPIRED: ["neutral", IconClock],
  },
  recurring: {
    ACTIVE: ["info", IconClock],
    PAUSED: ["warning", IconHandStop],
    STOPPED: ["neutral", IconBan],
  },
};

/** Label key, tone and icon for a status. Unknown statuses fall back to "status.unknown". */
export function statusMeta(kind: StatusKind, status: string | null | undefined): StatusMeta {
  const isFarmer = kind === "farmerOrder" || kind === "farmerOrderShort";
  const s = isFarmer ? farmerOrderGroup(status) : normalizeStatus(status);
  const tones = TONES[isFarmer ? "farmerOrder" : kind] ?? {};
  const [tone, icon] = tones[s] ?? ["info" as StatusTone];
  return {
    labelKey: `status.${kind}.${s}`,
    tone,
    icon: icon ?? TONE_ICON[tone],
    status: s,
  };
}

export function toneIcon(tone: StatusTone): Icon {
  return TONE_ICON[tone];
}

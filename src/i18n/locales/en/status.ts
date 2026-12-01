/**
 * Status words shared with SMS and USSD (UX_API_CONTRACT.md §7, DESIGN.md
 * "Order status for farmers"). Keys are the backend enum values in UPPER_CASE.
 * Use the helpers in `src/lib/status.ts` (and `<StatusChip>`) instead of
 * reading these keys directly.
 */
const status = {
  /** What a farmer sees for each marketplace order status (DESIGN.md table). */
  farmerOrder: {
    ORDER_PLACED: "New order — accept or decline?",
    ORDER_ACCEPTED: "Waiting for the buyer to pay",
    PAYMENT_SECURED: "Buyer says they paid — check your M-Pesa",
    BEING_COLLECTED: "Being collected",
    ON_THE_WAY: "On the way to the buyer",
    COMPLETED: "Done — paid and delivered",
    CANCELLED: "Cancelled",
    REJECTED: "Declined",
    DISPUTED: "Problem reported — we will call you",
  },
  /** Short farmer labels for chips (same meaning as farmerOrder). */
  farmerOrderShort: {
    ORDER_PLACED: "New order",
    ORDER_ACCEPTED: "Waiting for payment",
    PAYMENT_SECURED: "Check your M-Pesa",
    BEING_COLLECTED: "Being collected",
    ON_THE_WAY: "On the way",
    COMPLETED: "Done",
    CANCELLED: "Cancelled",
    REJECTED: "Declined",
    DISPUTED: "Problem reported",
  },
  /** What a buyer sees for each marketplace order status. */
  buyerOrder: {
    ORDER_PLACED: "Waiting for the farmer to accept",
    ORDER_ACCEPTED: "Accepted — pay the farmer",
    PAYMENT_SECURED: "You paid — waiting for the farmer to confirm",
    READY_TO_PROCESS: "Payment confirmed — being prepared",
    PROCESSING: "Being prepared at the centre",
    READY_FOR_COLLECTION: "Ready for you to collect",
    RELEASED: "Released from the centre",
    COLLECTED: "Collected",
    IN_TRANSIT: "On the way to the centre",
    AT_AGGREGATION: "At the collection centre",
    QUALITY_CHECKED: "Quality checked",
    QUALITY_APPROVED: "Quality approved",
    QUALITY_REJECTED: "Failed the quality check",
    OUT_FOR_DELIVERY: "On the way to you",
    DELIVERED: "Delivered — confirm you received it",
    COMPLETED: "Done",
    REJECTED: "Declined by the farmer",
    DISPUTED: "Problem reported",
    CANCELLED: "Cancelled",
  },
  /** Neutral words for centre managers, officers and staff. */
  order: {
    ORDER_PLACED: "New",
    ORDER_ACCEPTED: "Accepted",
    PAYMENT_SECURED: "Buyer says paid",
    READY_TO_PROCESS: "Ready to prepare",
    PROCESSING: "Being prepared",
    READY_FOR_COLLECTION: "Ready for collection",
    RELEASED: "Released",
    COLLECTED: "Collected",
    IN_TRANSIT: "In transit",
    AT_AGGREGATION: "At the centre",
    QUALITY_CHECKED: "Quality checked",
    QUALITY_APPROVED: "Quality approved",
    QUALITY_REJECTED: "Quality failed",
    OUT_FOR_DELIVERY: "Out for delivery",
    DELIVERED: "Delivered",
    COMPLETED: "Completed",
    REJECTED: "Declined",
    DISPUTED: "Problem reported",
    CANCELLED: "Cancelled",
  },
  /** The farmer's 4-step progress indicator. */
  farmerSteps: {
    accepted: "Accepted",
    paid: "Paid",
    collected: "Collected",
    done: "Done",
    progressLabel: "Order progress",
    stepOf: "Step {current} of {total}: {label}",
  },
  /** Payment states as the farmer sees them. The platform never holds money. */
  payment: {
    PENDING: "Not paid yet",
    SECURED: "Buyer says they paid — check your M-Pesa",
    CONFIRMED_BY_FARMER: "You confirmed the money arrived",
    RELEASED: "Paid",
    REFUNDED: "Returned to the buyer",
    DISPUTED: "Problem reported — we will call you",
    FAILED: "Payment failed",
  },
  /** Payment states as the buyer sees them. */
  buyerPayment: {
    PENDING: "Not paid yet",
    SECURED: "You paid — waiting for the farmer to confirm",
    CONFIRMED_BY_FARMER: "Farmer confirmed your payment",
    RELEASED: "Paid",
    REFUNDED: "Refunded",
    DISPUTED: "Problem reported",
    FAILED: "Payment failed",
  },
  /** A farmer's pickup booking. */
  pickupBooking: {
    CONFIRMED: "Pickup booked",
    PICKED_UP: "Picked up",
    COMPLETED: "Delivered to the centre",
    CANCELLED: "Cancelled",
  },
  pickupSchedule: {
    DRAFT: "Draft",
    PUBLISHED: "Open for booking",
    ACTIVE: "Pickup in progress",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
  },
  pickupSlot: {
    AVAILABLE: "Available",
    BOOKED: "Booked",
    FULL: "Full",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
  },
  inputOrder: {
    PENDING: "Waiting for the seller",
    ACCEPTED: "Accepted",
    PROCESSING: "Being prepared",
    READY_FOR_PICKUP: "Ready for you to pick up",
    IN_TRANSIT: "On the way",
    DELIVERED: "Delivered",
    COMPLETED: "Done",
    CANCELLED: "Cancelled",
    REJECTED: "Declined",
  },
  inputPayment: {
    PENDING: "Not paid yet",
    PAID: "Paid",
    REFUNDED: "Refunded",
  },
  listing: {
    PENDING_LEAD_APPROVAL: "Waiting for your lead farmer",
    REVISION_REQUESTED: "Returned — please fix",
    ACTIVE: "For sale",
    SOLD: "Sold",
    INACTIVE: "Not for sale",
    EXPIRED: "Expired",
  },
  transportRequest: {
    PENDING: "Waiting for a transporter",
    ACCEPTED: "Accepted",
    REJECTED: "Declined",
    IN_TRANSIT_PICKUP: "On the way to pick up",
    IN_TRANSIT_DELIVERY: "On the way to deliver",
    DELIVERED: "Delivered",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
  },
  unknown: "Unknown status",
};

export default status;

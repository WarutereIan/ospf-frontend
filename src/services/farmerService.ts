/**
 * Farmer and lead-farmer API calls (UX_API_CONTRACT.md §2–§6).
 *
 * Thin, typed wrappers over the raw backend shapes the farmer screens need.
 * The farmer screens call these directly (not the big shared contexts) so each
 * screen makes as few requests as possible. Errors are never toasted here: the
 * screens show translated messages.
 */
import { ApiError, apiDelete, apiGet, apiPatch, apiPost, apiPut } from "@/lib/api-client";

const quiet = { showErrorToast: false } as const;

/** List endpoints return arrays; tolerate a `{ data: [] }` page envelope too. */
function asArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === "object" && Array.isArray((value as { data?: unknown }).data)) {
    return (value as { data: T[] }).data;
  }
  return [];
}

export function personName(user?: { profile?: { firstName?: string | null; lastName?: string | null; businessName?: string | null } | null; name?: string | null } | null): string {
  if (!user) return "";
  if (user.name) return user.name;
  const p = user.profile;
  if (!p) return "";
  return p.businessName || [p.firstName, p.lastName].filter(Boolean).join(" ");
}

// ---------------------------------------------------------------- Home (§2)

export type NeedsAction =
  | {
      type: "ACCEPT_ORDER";
      orderId: string;
      orderNumber: string;
      buyerName: string;
      variety: string;
      quantityKg: number;
      pricePerKg: number;
      totalAmount: number;
      placedAt: string;
    }
  | {
      type: "CONFIRM_PAYMENT";
      orderId: string;
      orderNumber: string;
      buyerName: string;
      amount: number;
      method: "MPESA" | "BANK_TRANSFER" | "CASH" | "CREDIT";
      transactionReference: string | null;
      declaredAt: string;
    }
  | { type: "SET_MPESA_NUMBER" }
  | { type: "LISTING_RETURNED"; listingId: string; variety: string; comment: string | null; reasons?: string[] }
  /** Backend fix round: the listing's price is far from today's average (shape may grow; fields optional). */
  | {
      type: "CHECK_PRICE";
      listingId?: string;
      variety?: string | null;
      qualityGrade?: string | null;
      pricePerKg?: number | null;
      averagePricePerKg?: number | null;
    };

export interface FarmerHomeData {
  needsAction: NeedsAction[];
  waitingForBuyer: Array<{ orderId: string; orderNumber: string; buyerName: string; amount: number }>;
  nextPickup: null | { bookingId: string; date: string; time: string | null; place: string; quantityKg: number; status: string };
  prices: Array<{ variety: string; grade: string; avgPricePerKg: number; listings: number }>;
  buyerRequestsOpen: number;
  latestAdvisory: null | { id: string; title: string; message: string; createdAt: string };
  month: { kgSold: number; amountConfirmed: number };
  pendingApprovals?: number;
}

export function getFarmerHome(signal?: AbortSignal): Promise<FarmerHomeData> {
  return apiGet<FarmerHomeData>("/farmer/home", undefined, { signal });
}

/** Saves the payout M-Pesa number (PATCH /users/me). */
export function saveMpesaNumber(mpesaNumber: string): Promise<unknown> {
  return apiPatch("/users/me", { mpesaNumber }, quiet);
}

export interface MyAccount {
  id: string;
  phone?: string | null;
  profile?: { county?: string | null; subCounty?: string | null; ward?: string | null; village?: string | null; mpesaNumber?: string | null } | null;
  county?: string | null;
  subCounty?: string | null;
  ward?: string | null;
  mpesaNumber?: string | null;
}

export function getMyAccount(signal?: AbortSignal): Promise<MyAccount> {
  return apiGet<MyAccount>("/users/me", undefined, { signal });
}

// ---------------------------------------------------------------- Orders

export interface PersonRef {
  id?: string;
  phone?: string | null;
  name?: string | null;
  profile?: { firstName?: string | null; lastName?: string | null; businessName?: string | null; county?: string | null; ward?: string | null } | null;
}

export interface FarmerOrder {
  id: string;
  orderNumber: string;
  status: string;
  variety: string | null;
  quantity: number;
  pricePerKg: number;
  totalAmount: number;
  paymentStatus?: string | null;
  fulfillmentType?: string | null;
  deliveryAddress?: string | null;
  /** The buyer's note when ordering. */
  notes?: string | null;
  deliveryCounty?: string | null;
  cancellationReason?: string | null;
  placedAt?: string | null;
  createdAt: string;
  statusHistory?: Array<{ status: string; timestamp: string; changedBy?: string; reason?: string }> | null;
  buyer?: PersonRef | null;
  listing?: { qualityGrade?: string | null; location?: string | null } | null;
  payment?: {
    id: string;
    amount: number;
    method?: string | null;
    status: string;
    transactionReference?: string | null;
    confirmedAt?: string | null;
    securedAt?: string | null;
    farmerConfirmedAt?: string | null;
  } | null;
  escrowId?: string | null;
  escrow?: { id: string } | null;
  /** The collection centre bound to the order (null = none yet; undefined = older API). */
  aggregationCenter?: CollectionCentre | null;
}

export interface CollectionCentre {
  id: string;
  name: string;
  code?: string | null;
  location?: string | null;
  county?: string | null;
  managerName?: string | null;
  managerPhone?: string | null;
}

export async function getFarmerOrders(signal?: AbortSignal): Promise<FarmerOrder[]> {
  return asArray<FarmerOrder>(await apiGet<unknown>("/marketplace/orders", undefined, { signal }));
}

export function getFarmerOrder(id: string, signal?: AbortSignal): Promise<FarmerOrder> {
  return apiGet<FarmerOrder>(`/marketplace/orders/${encodeURIComponent(id)}`, undefined, { signal });
}

export function acceptOrder(id: string): Promise<unknown> {
  return apiPut(`/marketplace/orders/${encodeURIComponent(id)}/status`, { status: "ORDER_ACCEPTED" }, quiet);
}

/** Decline a new order (REJECTED) or cancel an accepted, unpaid one. */
export function declineOrder(order: Pick<FarmerOrder, "id" | "status">, reason: string): Promise<unknown> {
  const id = encodeURIComponent(order.id);
  if (order.status.toUpperCase() === "ORDER_PLACED") {
    return apiPut(`/marketplace/orders/${id}/status`, { status: "REJECTED", reason }, quiet);
  }
  return apiPut(`/marketplace/orders/${id}/cancel`, { reason }, quiet);
}

/** "Yes, I received it" — the existing farmer confirmation endpoint. */
export function confirmPaymentReceived(orderId: string, notes?: string): Promise<unknown> {
  return apiPost(
    `/payments/orders/${encodeURIComponent(orderId)}/confirm-by-farmer`,
    { confirmed: true, confirmationNotes: notes?.trim() || undefined },
    quiet,
  );
}

/** "I have not received it" — raises the dispute on the order's escrow record (§4). */
export function reportNotReceived(escrowId: string, reason: string): Promise<unknown> {
  return apiPut(`/payments/escrow/${encodeURIComponent(escrowId)}/dispute`, { reason }, quiet);
}

export function escrowIdOf(order: Pick<FarmerOrder, "escrowId" | "escrow">): string | null {
  return order.escrowId ?? order.escrow?.id ?? null;
}

// ---------------------------------------------------------------- Payments

export interface FarmerPayment {
  id: string;
  amount: number;
  method?: string | null;
  status: string;
  transactionReference?: string | null;
  orderType?: string | null;
  payeeId?: string | null;
  payerId?: string | null;
  createdAt: string;
  confirmedAt?: string | null;
  farmerConfirmedAt?: string | null;
  payerName?: string | null;
  order?: { id: string; orderNumber: string; status: string; variety?: string | null; quantity?: number } | null;
}

export async function getMyPayments(signal?: AbortSignal): Promise<FarmerPayment[]> {
  return asArray<FarmerPayment>(await apiGet<unknown>("/payments", undefined, { signal }));
}

// ---------------------------------------------------------------- Listings (Sell)

export interface FarmerListing {
  id: string;
  farmerId: string;
  variety: string;
  quantity: number;
  availableQuantity: number;
  pricePerKg: number;
  qualityGrade: string;
  status: string;
  photos?: string[] | null;
  expectedReadyAt?: string | null;
  harvestDate?: string | null;
  location?: string | null;
  rejectionReason?: string | null;
  rejectionReasonCodes?: string[] | null;
  approvedById?: string | null;
  approvedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export async function getMyListings(farmerId: string, signal?: AbortSignal): Promise<FarmerListing[]> {
  return asArray<FarmerListing>(await apiGet<unknown>("/marketplace/listings", { farmerId }, { signal }));
}

export interface NewListing {
  variety: string;
  quantity: number;
  /** A / B / C, or leave out to let the collection centre grade it (stored as UNGRADED). */
  qualityGrade?: string;
  pricePerKg: number;
  county: string;
  subcounty?: string;
  ward?: string;
  village?: string;
  location?: string;
  expectedReadyAt?: string;
  photos?: string[];
  productType?: string;
  quantityUnit?: string;
}

export function createListing(data: NewListing): Promise<FarmerListing> {
  return apiPost<FarmerListing>("/marketplace/listings", { productType: "FRESH_ROOTS", quantityUnit: "kg", ...data }, quiet);
}

export function updateListingPrice(id: string, pricePerKg: number): Promise<FarmerListing> {
  return apiPut<FarmerListing>(`/marketplace/listings/${encodeURIComponent(id)}`, { pricePerKg }, quiet);
}

/** A returned listing, fixed and sent back to the lead farmer (REVISION_REQUESTED → PENDING_LEAD_APPROVAL). */
export function resubmitListing(
  id: string,
  fix: { pricePerKg: number; quantity?: number; qualityGrade?: string; photos?: string[] },
): Promise<FarmerListing> {
  return apiPut<FarmerListing>(`/marketplace/listings/${encodeURIComponent(id)}`, { ...fix, status: "PENDING_LEAD_APPROVAL" }, quiet);
}

// ---------------------------------------------------------------- Buyer requests (Sell)

export interface BuyerRequest {
  id: string;
  variety?: string | null;
  quantity: number;
  unit?: string | null;
  qualityGrade?: string | null;
  pricePerUnit?: number | null;
  priceRangeMin?: number | null;
  priceRangeMax?: number | null;
  deadline?: string | null;
  deliveryRegion?: string | null;
  deliveryLocation?: string | null;
  status: string;
  fulfilled?: number;
  buyer?: PersonRef | null;
  offers?: Array<{ id: string; farmerId: string; quantity: number; pricePerKg: number; status: string; rejectionReason?: string | null }> | null;
}

export async function getOpenBuyerRequests(signal?: AbortSignal): Promise<BuyerRequest[]> {
  const all = asArray<BuyerRequest>(await apiGet<unknown>("/marketplace/sourcing-requests", { status: "OPEN" }, { signal }));
  return all.filter((r) => ["OPEN", "URGENT"].includes(String(r.status).toUpperCase()));
}

export function makeOffer(
  requestId: string,
  offer: { quantity: number; pricePerKg: number; qualityGrade?: string; deliveryDate?: string; notes?: string },
): Promise<unknown> {
  return apiPost(`/marketplace/sourcing-requests/${encodeURIComponent(requestId)}/offers`, { quantityUnit: "kg", ...offer }, quiet);
}

// ---------------------------------------------------------------- Pickups

export interface CentreRef {
  id: string;
  name: string;
  location?: string | null;
  managerPhone?: string | null;
}

export interface PickupSchedule {
  id: string;
  route: string;
  scheduledDate: string;
  scheduledTime?: string | null;
  availableCapacity: number;
  totalCapacity: number;
  pricePerKg?: number | null;
  fixedPrice?: number | null;
  status: string;
  driverName?: string | null;
  driverPhone?: string | null;
  aggregationCenter?: CentreRef | null;
}

export interface PickupBooking {
  id: string;
  scheduleId: string;
  quantity: number;
  location: string;
  contactPhone?: string | null;
  variety?: string | null;
  status: string;
  bookedAt: string;
  cancelledAt?: string | null;
  pickupConfirmed?: boolean;
  slot?: {
    startTime?: string | null;
    endTime?: string | null;
    schedule?: PickupSchedule | null;
  } | null;
}

export async function getPickupSchedules(signal?: AbortSignal): Promise<PickupSchedule[]> {
  return asArray<PickupSchedule>(await apiGet<unknown>("/transport/pickup-schedules", { status: "PUBLISHED" }, { signal }));
}

export async function getMyPickupBookings(signal?: AbortSignal): Promise<PickupBooking[]> {
  return asArray<PickupBooking>(await apiGet<unknown>("/transport/pickup-slots/bookings", undefined, { signal }));
}

export function bookPickup(
  scheduleId: string,
  booking: { quantity: number; location: string; contactPhone: string; variety?: string; notes?: string },
): Promise<PickupBooking> {
  return apiPost<PickupBooking>(`/transport/pickup-schedules/${encodeURIComponent(scheduleId)}/book`, booking, quiet);
}

export function cancelPickupBooking(bookingId: string): Promise<unknown> {
  return apiDelete(`/transport/pickup-slots/bookings/${encodeURIComponent(bookingId)}`, quiet);
}

// ---------------------------------------------------------------- Inputs

export interface InputProduct {
  id: string;
  name: string;
  category: string;
  description?: string | null;
  price: number;
  unit: string;
  stock: number;
  images?: string[] | null;
  location?: string | null;
  status: string;
  provider?: PersonRef | null;
}

export interface InputOrder {
  id: string;
  orderNumber?: string | null;
  quantity: number;
  unit?: string | null;
  pricePerUnit: number;
  subtotal: number;
  transportFee: number;
  totalAmount: number;
  status: string;
  paymentStatus: string;
  requiresTransport?: boolean;
  createdAt: string;
  input?: (InputProduct & { provider?: PersonRef | null }) | null;
}

export async function getInputProducts(signal?: AbortSignal): Promise<InputProduct[]> {
  const all = asArray<InputProduct>(await apiGet<unknown>("/inputs", undefined, { signal }));
  return all.filter((p) => String(p.status).toUpperCase() === "ACTIVE");
}

export async function getMyInputOrders(signal?: AbortSignal): Promise<InputOrder[]> {
  return asArray<InputOrder>(await apiGet<unknown>("/inputs/orders", undefined, { signal }));
}

export function orderInput(order: { inputId: string; quantity: number; requiresTransport: boolean; notes?: string }): Promise<InputOrder> {
  return apiPost<InputOrder>("/inputs/orders", order, quiet);
}

/**
 * The transport fee the server adds when you ask for delivery (INPUT_TRANSPORT_FEE_KES,
 * default 500). Shown as an estimate; the server computes the real fee.
 */
export const INPUT_TRANSPORT_ESTIMATE_KES = 500;

// ---------------------------------------------------------------- Advice (§5)

export interface Advisory {
  id: string;
  title: string;
  message: string;
  type?: string | null;
  createdAt: string;
}

export async function getMyAdvisories(signal?: AbortSignal): Promise<Advisory[]> {
  return asArray<Advisory>(await apiGet<unknown>("/advisories/mine", { limit: 50 }, { signal }));
}

// ---------------------------------------------------------------- Lead-farmer approvals (§6)

export interface PendingListing extends FarmerListing {
  farmer?: (PersonRef & { name?: string | null }) | null;
  marketAvgPricePerKg?: number | null;
  county?: string | null;
  ward?: string | null;
  village?: string | null;
}

export async function getPendingApprovals(signal?: AbortSignal): Promise<PendingListing[]> {
  return asArray<PendingListing>(await apiGet<unknown>("/marketplace/listings/pending-approval", undefined, { signal }));
}

/** A listing the caller approved or returned (GET /marketplace/listings/reviewed-by-me). */
export interface ReviewedListing {
  id: string;
  variety: string;
  quantity: number;
  pricePerKg: number;
  status: string;
  decision: "APPROVED" | "RETURNED";
  reviewedAt: string;
  reason?: string | null;
  reasons?: string[];
  farmerName?: string | null;
  farmer?: PersonRef | null;
}

/**
 * What the caller reviewed since `since` (ISO), newest first. `null` when the backend has no
 * such endpoint yet (404), so the screen can fall back to its older way.
 */
export async function getReviewedSince(since: string, signal?: AbortSignal): Promise<ReviewedListing[] | null> {
  try {
    return asArray<ReviewedListing>(await apiGet<unknown>("/marketplace/listings/reviewed-by-me", { since }, { ...quiet, signal }));
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 405)) return null;
    throw error;
  }
}

/** Active listings (fallback for "Done today" on an older backend: the ones this reviewer approved today). */
export async function getActiveListings(signal?: AbortSignal): Promise<PendingListing[]> {
  return asArray<PendingListing>(await apiGet<unknown>("/marketplace/listings", { status: "ACTIVE" }, { signal }));
}

export function approveListing(id: string): Promise<unknown> {
  return apiPost(`/marketplace/listings/${encodeURIComponent(id)}/approve`, undefined, quiet);
}

export const RETURN_REASON_CODES = ["ADD_PHOTO", "PRICE_TOO_HIGH", "WRONG_GRADE", "WRONG_QUANTITY"] as const;
export type ReturnReasonCode = (typeof RETURN_REASON_CODES)[number];

/**
 * Return a listing to the farmer. Sends the quick-pick `reasons` codes with the
 * plain-words `reason`; an older backend that does not know `reasons` answers
 * 400 "property reasons should not exist", so we retry with `reason` only.
 */
export async function returnListing(id: string, reason: string, reasons: ReturnReasonCode[]): Promise<void> {
  const path = `/marketplace/listings/${encodeURIComponent(id)}/reject`;
  try {
    await apiPost(path, { reason, reasons }, quiet);
  } catch (error) {
    const unknownField =
      error instanceof ApiError && error.status === 400 && /reasons should not exist/i.test(`${error.message} ${JSON.stringify(error.details ?? "")}`);
    if (!unknownField) throw error;
    await apiPost(path, { reason }, quiet);
  }
}

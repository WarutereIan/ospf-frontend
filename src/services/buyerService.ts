/**
 * Buyer screens' API calls (Buy, Orders, Track, Requests, Payments).
 *
 * Returns the backend shapes as they are (UPPER_CASE statuses, numbers), typed
 * with only the fields the buyer screens read. Mutations throw ApiError; the
 * screens show the error inline (no automatic toasts: `showErrorToast: false`).
 */
import { apiGet, apiPost, apiPut, isApiError } from "@/lib/api-client";
import { apiUrl } from "@/lib/config";

const quiet = { showErrorToast: false } as const;

export interface PersonRef {
  id: string;
  phone?: string | null;
  email?: string | null;
  profile?: {
    firstName?: string | null;
    lastName?: string | null;
    businessName?: string | null;
    county?: string | null;
    subCounty?: string | null;
    ward?: string | null;
    rating?: number | null;
    totalRatings?: number | null;
  } | null;
}

/** "John Mutua" from a user with a profile (empty string when unknown). */
export function personName(p: PersonRef | null | undefined): string {
  if (!p) return "";
  const prof = p.profile;
  const name = [prof?.firstName, prof?.lastName].filter(Boolean).join(" ").trim();
  return name || prof?.businessName || "";
}

export interface Listing {
  id: string;
  farmerId: string;
  productType: string;
  variety: string;
  quantity: number;
  availableQuantity: number;
  pricePerKg: number;
  qualityGrade: string;
  harvestDate?: string | null;
  expectedReadyAt?: string | null;
  location?: string | null;
  county?: string | null;
  subCounty?: string | null;
  aggregationCenterId?: string | null;
  aggregationCenter?: { id: string; name: string; county?: string | null; subCounty?: string | null } | null;
  readyFrom?: string | null;
  photos?: string[] | null;
  description?: string | null;
  status: string;
  batchId?: string | null;
  createdAt: string;
  farmer?: PersonRef | null;
}

export interface Centre {
  id: string;
  name: string;
  code?: string | null;
  location?: string | null;
  county?: string | null;
  managerName?: string | null;
  managerPhone?: string | null;
}

export interface StatusHistoryEntry {
  status: string;
  timestamp: string;
  changedBy?: string;
}

export interface OrderPayment {
  id: string;
  amount: number;
  method: string;
  status: string;
  transactionReference?: string | null;
  paymentDate?: string | null;
  confirmedAt?: string | null;
  farmerConfirmedAt?: string | null;
}

export interface Order {
  id: string;
  orderNumber: string;
  buyerId: string;
  farmerId: string;
  listingId?: string | null;
  variety: string;
  quantity: number;
  pricePerKg: number;
  totalAmount: number;
  status: string;
  statusHistory?: StatusHistoryEntry[] | null;
  paymentStatus?: string | null;
  fulfillmentType?: "self_pickup" | "request_transport" | string | null;
  deliveryAddress?: string | null;
  deliveryCounty?: string | null;
  estimatedDeliveryDate?: string | null;
  batchId?: string | null;
  aggregationCenterId?: string | null;
  stockOutRecorded?: boolean;
  cancellationReason?: string | null;
  notes?: string | null;
  placedAt?: string | null;
  acceptedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  farmer?: PersonRef | null;
  listing?: Pick<Listing, "id" | "qualityGrade" | "productType" | "aggregationCenterId" | "batchId" | "photos" | "location"> | null;
  payment?: OrderPayment | null;
  /** The caller's own rating of this order (null = not rated; undefined = older API). */
  myRating?: { rating: number; comment?: string | null; createdAt?: string } | null;
  /** True when the buyer may rate it now (delivered/completed, not rated yet). */
  canRate?: boolean;
  /** 6-digit code the buyer shows at the centre when collecting (buyer only; PARITY_CONTRACT_AGGREGATION §10). */
  pickupCode?: string | null;
  /** Only for the order's buyer (UX_API_CONTRACT §3). */
  payTo?: { name: string; mpesaNumber: string | null } | null;
  /** The collection centre bound to the order (null = none yet; undefined = older API). */
  aggregationCenter?: Centre | null;
  /** The order's payment record id ("Something is wrong" raises a dispute on it). */
  escrowId?: string | null;
  escrow?: { id: string; status?: string } | null;
}

export interface Payment {
  id: string;
  referenceNumber?: string | null;
  orderId?: string | null;
  amount: number;
  method: string;
  status: string;
  transactionReference?: string | null;
  paymentDate?: string | null;
  createdAt: string;
  payeeName?: string | null;
  order?: { id: string; orderNumber: string; status: string; quantity?: number; variety?: string } | null;
}

export interface TransportRequest {
  id: string;
  requestNumber?: string | null;
  type: string;
  orderId?: string | null;
  status: string;
  pickupLocation?: string | null;
  deliveryLocation?: string | null;
  scheduledPickup?: string | null;
  scheduledDelivery?: string | null;
  actualPickup?: string | null;
  actualDelivery?: string | null;
  agreedCost?: number | null;
  driverName?: string | null;
  driverPhone?: string | null;
  vehicleType?: string | null;
  eta?: string | null;
  currentLocation?: string | null;
  createdAt: string;
  updatedAt?: string;
  provider?: PersonRef | null;
  order?: { id: string; orderNumber: string; status: string; quantity?: number; variety?: string; fulfillmentType?: string } | null;
}

export interface SupplierOffer {
  id: string;
  sourcingRequestId: string;
  farmerId: string;
  quantity: number;
  quantityUnit?: string | null;
  pricePerKg: number;
  qualityGrade: string;
  status: string;
  /** Present once the backend follow-ups land (role-audit batch). */
  notes?: string | null;
  deliveryDate?: string | null;
  rejectionReason?: string | null;
  /** The order created when the offer was accepted. */
  orderId?: string | null;
  createdAt: string;
  farmer?: PersonRef | null;
}

export interface SourcingRequest {
  id: string;
  requestId: string;
  title: string;
  productType: string;
  variety?: string | null;
  quantity: number;
  unit: string;
  priceRangeMin?: number | null;
  priceRangeMax?: number | null;
  pricePerUnit?: number | null;
  qualityGrade?: string | null;
  deadline: string;
  deliveryLocation?: string | null;
  /** Where the backend stores the create DTO's deliveryLocation. */
  deliveryRegion?: string | null;
  notes?: string | null;
  additionalRequirements?: string | null;
  status: string;
  fulfilled?: number | null;
  createdAt: string;
  offers?: SupplierOffer[] | null;
  /** Recurring requests (PARITY_CONTRACT_MARKETPLACE §3). */
  isRecurring?: boolean | null;
  recurringFrequency?: "WEEKLY" | "FORTNIGHTLY" | "MONTHLY" | null;
  recurringEndDate?: string | null;
  recurringStatus?: "ACTIVE" | "PAUSED" | "STOPPED" | null;
  nextCycleAt?: string | null;
  cycleNumber?: number | null;
  parentRequestId?: string | null;
}

export interface Rating {
  id: string;
  orderId?: string | null;
  raterId?: string | null;
  rating: number;
}

export interface BatchOrigin {
  batchId: string;
  variety?: string | null;
  quantity?: number | null;
  qualityGrade?: string | null;
  farmerName?: string | null;
  farmerLocation?: string | null;
  aggregationCenter?: string | null;
  steps?: Array<{ stage?: string; location?: string; timestamp?: string; status?: string }> | null;
}

function list<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === "object") {
    const v = value as Record<string, unknown>;
    for (const key of ["data", "items", "results"]) if (Array.isArray(v[key])) return v[key] as T[];
  }
  return [];
}

const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};

function normalizeOrder(o: Order): Order {
  return { ...o, quantity: num(o.quantity), pricePerKg: num(o.pricePerKg), totalAmount: num(o.totalAmount) };
}
function normalizeListing(l: Listing): Listing {
  return { ...l, quantity: num(l.quantity), availableQuantity: num(l.availableQuantity), pricePerKg: num(l.pricePerKg) };
}

// ---- Buy ----

export interface ListingQuery {
  searchQuery?: string;
  variety?: string;
  qualityGrade?: string;
  maxPrice?: number;
  minQuantity?: number;
  minPrice?: number;
  county?: string;
  subCounty?: string;
  /** newest (default) | price_asc | price_desc | rating | quantity (parity backend; ignored by older ones). */
  sort?: string;
}

export async function getListings(q: ListingQuery = {}): Promise<Listing[]> {
  const raw = await apiGet<unknown>("/marketplace/listings", { status: "ACTIVE", limit: 50, ...q });
  return list<Listing>(raw).map(normalizeListing);
}

export async function getCentres(): Promise<Centre[]> {
  return list<Centre>(await apiGet<unknown>("/aggregation/centers"));
}

export interface PlaceOrderInput {
  listingId: string;
  quantity: number;
  fulfillmentType: "self_pickup" | "request_transport";
  deliveryAddress?: string;
  deliveryCounty?: string;
  notes?: string;
}

export async function placeOrder(input: PlaceOrderInput): Promise<Order> {
  return normalizeOrder(await apiPost<Order>("/marketplace/orders", input, quiet));
}

/** Public batch origin (no auth). Null when the batch is unknown. */
export async function getBatchOrigin(batchId: string): Promise<BatchOrigin | null> {
  const res = await fetch(apiUrl(`/traceability/batch/${encodeURIComponent(batchId)}`), { credentials: "omit" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  return (json?.data ?? json) as BatchOrigin;
}

// ---- Orders ----

export async function getOrders(): Promise<Order[]> {
  return list<Order>(await apiGet<unknown>("/marketplace/orders", { limit: 100 })).map(normalizeOrder);
}

export async function getOrder(id: string): Promise<Order> {
  return normalizeOrder(await apiGet<Order>(`/marketplace/orders/${encodeURIComponent(id)}`));
}

export async function cancelOrder(id: string, reason: string): Promise<Order> {
  return apiPut<Order>(`/marketplace/orders/${encodeURIComponent(id)}/cancel`, { reason }, quiet);
}

/** "Something is wrong" after collection/delivery: raises a dispute; the team calls both sides. */
export async function reportOrderProblem(order: Pick<Order, "escrowId" | "escrow">, reason: string): Promise<void> {
  const escrowId = order.escrowId ?? order.escrow?.id;
  if (!escrowId) throw new Error("No payment record for this order");
  await apiPut(`/payments/escrow/${encodeURIComponent(escrowId)}/dispute`, { reason }, quiet);
}

export interface DeclarePaymentInput {
  method: "MPESA" | "BANK_TRANSFER" | "CASH";
  /** Required for M-Pesa and bank; optional for cash (AUDIT3 extra D). */
  transactionReference?: string;
  amount: number;
  paymentDate: string;
  paymentDetails?: string;
}

export async function declarePayment(orderId: string, input: DeclarePaymentInput): Promise<unknown> {
  return apiPost(`/payments/orders/${encodeURIComponent(orderId)}/confirm`, { ...input, confirmed: true }, quiet);
}

/** Self pickup: RELEASED → COLLECTED → COMPLETED ("I collected it — all good"). */
export async function collectAndComplete(order: Order): Promise<void> {
  const id = encodeURIComponent(order.id);
  if (order.status === "RELEASED") {
    await apiPut(`/marketplace/orders/${id}/collect`, {}, quiet);
  }
  await apiPut(`/marketplace/orders/${id}/status`, { status: "COMPLETED" }, quiet);
}

/** Delivery: (OUT_FOR_DELIVERY / IN_TRANSIT →) DELIVERED → COMPLETED ("I received it"). */
export async function receiveAndComplete(order: Order): Promise<void> {
  const id = encodeURIComponent(order.id);
  if (order.status !== "DELIVERED") {
    await apiPut(`/marketplace/orders/${id}/status`, { status: "DELIVERED" }, quiet);
  }
  await apiPut(`/marketplace/orders/${id}/confirm-delivery`, {}, quiet);
}

export async function getMyRatingsOf(farmerId: string): Promise<Rating[]> {
  return list<Rating>(await apiGet<unknown>(`/profiles/${encodeURIComponent(farmerId)}/ratings`));
}

export async function rateFarmer(farmerId: string, orderId: string, rating: number, comment?: string): Promise<void> {
  await apiPost(`/profiles/${encodeURIComponent(farmerId)}/ratings`, { rating, comment: comment || undefined, orderId }, quiet);
}

// ---- Track ----

export async function getTransportRequests(): Promise<TransportRequest[]> {
  return list<TransportRequest>(await apiGet<unknown>("/transport/requests", { limit: 100 }));
}

// ---- Payments ----

export async function getPayments(): Promise<Payment[]> {
  return list<Payment>(await apiGet<unknown>("/payments", { limit: 100 })).map((p) => ({ ...p, amount: num(p.amount) }));
}

// ---- Requests (sourcing requests and farmers' offers) ----

export async function getSourcingRequests(buyerId?: string): Promise<SourcingRequest[]> {
  return list<SourcingRequest>(await apiGet<unknown>("/marketplace/sourcing-requests", { buyerId, limit: 100 }));
}

export async function getSourcingRequest(id: string): Promise<SourcingRequest> {
  return apiGet<SourcingRequest>(`/marketplace/sourcing-requests/${encodeURIComponent(id)}`);
}

export interface CreateRequestInput {
  productType: string;
  variety: string;
  quantity: number;
  qualityGrade: string;
  deliveryDate: string;
  deliveryLocation: string;
  pricePerUnit?: number;
  description?: string;
  isRecurring?: boolean;
  recurringFrequency?: "WEEKLY" | "FORTNIGHTLY" | "MONTHLY";
  recurringEndDate?: string;
}

export async function createSourcingRequest(input: CreateRequestInput): Promise<SourcingRequest> {
  return apiPost<SourcingRequest>(
    "/marketplace/sourcing-requests",
    { ...input, unit: "kg", priceUnit: input.pricePerUnit ? "kg" : undefined, publishImmediately: true },
    quiet,
  );
}

export async function closeSourcingRequest(id: string): Promise<void> {
  await apiPut(`/marketplace/sourcing-requests/${encodeURIComponent(id)}/close`, undefined, quiet);
}

export async function acceptOffer(offerId: string): Promise<unknown> {
  return apiPut(`/marketplace/supplier-offers/${encodeURIComponent(offerId)}/accept`, undefined, quiet);
}

/**
 * Reject a farmer's offer with a reason (backend role-audit follow-up).
 * Resolves "unsupported" when the running backend has no such endpoint yet.
 */
export async function rejectOffer(offerId: string, reason: string): Promise<"ok" | "unsupported"> {
  try {
    await apiPut(`/marketplace/supplier-offers/${encodeURIComponent(offerId)}/reject`, { reason: reason || undefined }, quiet);
    return "ok";
  } catch (e) {
    if (isApiError(e) && e.status === 404 && /cannot put/i.test(e.message)) return "unsupported";
    throw e;
  }
}

/**
 * Aggregation-centre parity endpoints (PARITY_CONTRACT_AGGREGATION.md): grading,
 * receive at centre, order quality check, batches, ward transfers, stock
 * reservation, inventory detail, alerts, Today, reports, farmer history,
 * collection hand-over and receipts.
 *
 * Feature detection: when the running backend does not have an endpoint yet,
 * the read helpers return `null` ("not available") so the screen can hide the
 * entry or say so; writes throw (the screen shows the error) — never fake success.
 */
import { ApiError, apiDelete, apiGet, apiPost, apiPut } from "@/lib/api-client";
import { isNotSupported, num, type AggCenter, type InventoryBatch, type MarketOrder, type PersonRef, type StockTx } from "@/services/opsApi";

const quiet = { showErrorToast: false } as const;

/** null when the backend lacks the endpoint (older server), else the value. */
async function optional<T>(run: () => Promise<T>): Promise<T | null> {
  try {
    return await run();
  } catch (e) {
    if (isNotSupported(e) || (e instanceof ApiError && e.status === 404 && /cannot/i.test(e.message))) return null;
    throw e;
  }
}

function list<T>(value: unknown, ...keys: string[]): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === "object") {
    for (const k of [...keys, "items", "data", "results"]) {
      const v = (value as Record<string, unknown>)[k];
      if (Array.isArray(v)) return v as T[];
    }
  }
  return [];
}

// ---------------------------------------------------------------- shared types

export type Grade = "A" | "B" | "C";
export type AgeBandCode = "FRESH" | "AGING" | "CRITICAL";

/** Product decision: fresh < 5 days, aging 5–7 days, critical > 7 days (whole days since stock-in). */
export function ageBandOf(days: number): AgeBandCode {
  if (days < 5) return "FRESH";
  if (days <= 7) return "AGING";
  return "CRITICAL";
}

export interface GradingInput {
  weightRange?: string;
  colorIntensity?: number;
  physicalCondition?: string;
  freshness?: string;
  daysSinceHarvest?: number;
}

export interface GradingDetails extends GradingInput {
  recommendedGrade: Grade | null;
  confidence: "high" | "medium" | "low" | null;
  criteria?: Partial<Record<"weightRange" | "colorIntensity" | "physicalCondition" | "freshness", Grade[]>>;
}

export interface DispatchDetails {
  vehicleReg?: string | null;
  driverName?: string | null;
  driverPhone?: string | null;
  notes?: string | null;
}

/** Centre with the hierarchy fields (main centre / ward centre). */
export interface AggCenterFull extends AggCenter {
  centerType?: string | null;
  mainCenterId?: string | null;
  lowStockThresholdKg?: number | string | null;
}

/** Stock movement with the parity fields. */
export interface StockTxFull extends StockTx {
  batchCode?: string | null;
  qrCode?: string | null;
  qrValue?: string | null;
  photos?: string[] | null;
  gradingDetails?: GradingDetails | null;
  recommendedGrade?: Grade | null;
  dispatchType?: string | null;
  dispatchDetails?: DispatchDetails | null;
  buyerPhone?: string | null;
  destinationCenterId?: string | null;
  transferStatus?: string | null;
  gradeMismatch?: boolean;
  orderGrade?: Grade | null;
  orderProgress?: { orderedQuantity: number; releasedQuantity: number; remainingQuantity: number; fullyReleased: boolean } | null;
  pricePerKg?: number | string | null;
  sourceCenterId?: string | null;
  center?: { id: string; name?: string | null } | null;
}

/** Order with the fields the centre page reads (some only on newer servers). */
export interface CenterOrder extends MarketOrder {
  deliveryAddress?: string | null;
  deliveryCounty?: string | null;
  deliveryNotes?: string | null;
  notes?: string | null;
  qrCode?: string | null;
  releasedQuantity?: number | string | null;
  reservedQuantity?: number | string | null;
  collectedByName?: string | null;
  collectedByPhone?: string | null;
  collectedAt?: string | null;
  collectionCodeVerified?: boolean | null;
  /** How the hand-over was checked (audit round 3). */
  collectionMethod?: "CODE" | "FALLBACK_ID" | "BUYER_CONFIRMED" | "ADMIN_OVERRIDE" | null;
  collectorIdNumber?: string | null;
  collectionFallbackReason?: string | null;
}

// ---------------------------------------------------------------- stock in / out

export interface StockInBody extends GradingInput {
  centerId: string;
  variety: string;
  quantity: number;
  qualityGrade?: Grade;
  farmerId?: string;
  orderId?: string;
  batchId?: string;
  pricePerKg?: number;
  notes?: string;
  photos?: string[];
  sourceCenterId?: string;
  transferTransactionId?: string;
  transferSentAt?: string;
}

export interface StockOutBody {
  centerId: string;
  batchId: string;
  quantity: number;
  variety?: string;
  orderId?: string;
  notes?: string;
  pricePerKg?: number;
  buyerId?: string;
  buyerName?: string;
  buyerPhone?: string;
  dispatchType?: "ORDER" | "LOCAL_SALE" | "TRANSFER" | "OTHER";
  vehicleReg?: string;
  driverName?: string;
  driverPhone?: string;
  dispatchNotes?: string;
  photos?: string[];
  finalDispatch?: boolean;
}

/** Drops empty strings / undefined so optional fields are never sent blank. */
function clean<T extends object>(body: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(body)) {
    if (v === undefined || v === null || v === "") continue;
    if (Array.isArray(v) && v.length === 0) continue;
    out[k] = v;
  }
  return out as T;
}

// ---------------------------------------------------------------- batches / inventory

export interface BatchRow {
  id: string;
  batchId: string;
  batchCode?: string | null;
  qrValue?: string | null;
  centerId: string;
  centerName?: string | null;
  variety: string;
  qualityGrade?: string | null;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  stockInDate: string;
  ageDays: number;
  ageBand: AgeBandCode;
  farmerId?: string | null;
  farmerName?: string | null;
  location?: string | null;
}

/** Inventory row with the parity fields (computed client-side when the server lacks them). */
export interface InventoryRow extends InventoryBatch {
  ageDays: number;
  ageBand: AgeBandCode;
  reservedQuantity: number;
  availableQuantity: number;
  storageNotes?: string | null;
}

export interface Reservation {
  id: string;
  batchId: string;
  inventoryItemId?: string;
  quantity: number | string;
  status?: string;
  expiresAt?: string | null;
  createdAt?: string;
  orderId?: string;
  order?: { id: string; orderNumber?: string | null; status?: string } | null;
  batch?: { variety?: string; qualityGrade?: string | null; quantity?: number | string; availableQuantity?: number | string; ageDays?: number; ageBand?: AgeBandCode } | null;
}

export interface Movement {
  id: string;
  /** TRANSACTION (stock movement) or LOSS (wastage entry). */
  kind?: "TRANSACTION" | "LOSS";
  at?: string;
  centerName?: string | null;
  type?: string;
  transactionNumber?: string | null;
  quantity: number | string;
  createdAt?: string;
  recordedAt?: string;
  status?: string | null;
  category?: string | null;
  reason?: string | null;
  orderId?: string | null;
  order?: { orderNumber?: string | null } | null;
  buyerName?: string | null;
  dispatchType?: string | null;
}

export interface InventoryDetail extends InventoryRow {
  center?: { id: string; name?: string | null } | null;
  temperature?: number | null;
  humidity?: number | null;
  conditionsUpdatedAt?: string | null;
  movements?: Movement[];
  reservations?: Reservation[];
  qualityChecks?: Array<{ id: string; status?: string; qualityGrade?: string; createdAt?: string }>;
  qrValue?: string | null;
}

export interface InventorySummary {
  totalKg: number;
  reservedKg: number;
  availableKg: number;
  batches: number;
  bands: Record<AgeBandCode, { kg: number; batches: number }>;
  byVariety: { variety: string; kg: number; batches: number }[];
  byGrade: { grade: string; kg: number }[];
  capacity: { totalCapacity: number; currentStock: number; utilisationPct: number | null };
}

/** Fills the parity fields from the stock-in date when an older server leaves them out. */
export function toInventoryRow(b: InventoryBatch & Partial<InventoryRow>, now = Date.now()): InventoryRow {
  const days =
    typeof b.ageDays === "number"
      ? b.ageDays
      : Math.max(0, Math.floor((now - new Date(b.stockInDate).getTime()) / 86_400_000)) || 0;
  const qty = num(b.quantity);
  const reserved = num(b.reservedQuantity);
  return {
    ...b,
    ageDays: days,
    ageBand: (b.ageBand as AgeBandCode) ?? ageBandOf(days),
    reservedQuantity: reserved,
    availableQuantity: b.availableQuantity != null ? num(b.availableQuantity) : Math.max(0, qty - reserved),
  };
}

// ---------------------------------------------------------------- reservations / matching

export interface OrderReservations {
  orderId: string;
  orderNumber?: string;
  status?: string;
  orderedQuantity: number;
  releasedQuantity: number;
  reservedQuantity: number;
  remainingToReserve: number;
  reservations: Reservation[];
}

export interface MatchSuggestion {
  batchId: string;
  inventoryItemId?: string;
  variety: string;
  qualityGrade?: string | null;
  availableQuantity: number;
  reservedQuantity?: number;
  stockInDate: string;
  ageDays: number;
  ageBand: AgeBandCode;
  suggestedQuantity: number;
  sameFarmer?: boolean;
  gradeMatch?: boolean;
}

export interface MatchOrder {
  id: string;
  orderNumber: string;
  status: string;
  buyerName?: string | null;
  variety: string;
  orderGrade?: string | null;
  quantity: number;
  releasedQuantity: number;
  reservedQuantity: number;
  remainingToReserve: number;
  shortfall: number;
  reservations: Reservation[];
  suggestions: MatchSuggestion[];
}

export interface BuyerMatching {
  centerId: string;
  orders: MatchOrder[];
  totals: { openOrders: number; demandKg: number; reservedKg: number; availableKg: number };
}

// ---------------------------------------------------------------- transfers

export interface IncomingDispatch {
  id: string;
  transactionNumber?: string | null;
  sourceCenter: { id: string; name: string };
  batchId?: string | null;
  variety: string;
  qualityGrade?: string | null;
  quantity: number | string;
  sentAt: string;
  dispatchType?: string | null;
  transferStatus?: string | null;
  dispatchDetails?: DispatchDetails | null;
  farmerId?: string | null;
  farmerName?: string | null;
  notes?: string | null;
}

export interface IncomingTransfers {
  center: { id: string; name: string; centerType?: string };
  satellites: { id: string; name: string; code?: string | null; location?: string | null }[];
  dispatches: IncomingDispatch[];
}

// ---------------------------------------------------------------- alerts / today / reports

export interface CenterAlert {
  kind: "LOW_STOCK" | "AGING_STOCK" | "CAPACITY";
  severity: "warning" | "critical";
  centerId: string;
  batchId?: string;
  kg?: number;
  thresholdKg?: number;
  utilisationPct?: number;
  ageDays?: number;
  message?: string;
}

export interface TodaySummary {
  centerId: string;
  date: string;
  stockIn: { kg: number; count: number; farmers: number };
  stockOut: { kg: number; count: number; orders: number };
  transfersIn: { kg: number; count: number };
  pendingPickups: { count: number; kg: number };
  orders: { toPrepare: number; ready: number; toRelease: number; inTransitToCentre: number; toQualityCheck: number };
  ageing: Record<AgeBandCode, { kg: number; batches: number }>;
  stock: { currentKg: number; reservedKg: number; availableKg: number; totalCapacity: number; utilisationPct: number | null };
  alerts: CenterAlert[];
}

export interface ReportSummary {
  receivedKg: number;
  receivedCount: number;
  transfersInKg: number;
  releasedKg: number;
  releasedCount: number;
  localSalesKg: number;
  transfersOutKg: number;
  lostKg: number;
  netKg: number;
  farmersServed: number;
  buyersServed: number;
  ordersFulfilled: number;
  ordersFulfilledKg: number;
}

export interface CenterReport {
  period: { from: string; to: string };
  previousPeriod: { from: string; to: string } | null;
  summary: ReportSummary;
  previous: ReportSummary | null;
  change: Partial<Record<keyof ReportSummary, number | null>> | null;
  daily: { date: string; inKg: number; outKg: number; lostKg: number; netKg: number; stockIns: number; stockOuts: number; farmers: number; buyers: number }[];
  ordersFulfilled: { orderId: string; orderNumber: string; buyerName?: string | null; variety: string; quantity: number; releasedQuantity: number; status: string; releasedAt?: string | null }[];
  farmerVolumes: { farmerId: string; farmerName: string; deliveries: number; kg: number; gradeA: number; gradeB: number; gradeC: number; ungraded: number; lastDeliveryAt?: string | null }[];
  wardTransfers: { id: string; transactionNumber?: string | null; sourceCenter?: { id?: string; name?: string } | string | null; batchId?: string | null; variety: string; quantity: number; receivedAt: string; sentAt?: string | null }[];
  localSales: { id: string; transactionNumber?: string | null; batchId?: string | null; variety: string; quantity: number; pricePerKg?: number | null; totalAmount?: number | null; buyerName?: string | null; createdAt: string }[];
  losses: { id: string; batchId?: string | null; variety: string; quantity: number; category?: string | null; reason?: string | null; recordedAt: string }[];
  quality: { gradeDistribution: { A: number; B: number; C: number; UNGRADED: number }; checks: number; approved: number; rejected: number };
}

// ---------------------------------------------------------------- farmers

export interface FarmersSummary {
  total: number;
  active30d: number;
  inactive30d: number;
  deliveredKg30d: number;
  currentStockKg: number;
}

export interface FarmerDetail {
  farmer: { id: string; name: string; phone?: string | null; ward?: string | null; village?: string | null; subCounty?: string | null; farmerGroup?: { name?: string } | string | null; homeCenterId?: string | null };
  /** Audit round 3: deliveries / totalDeliveredKg count weighed (confirmed) deliveries only; pending ones apart. */
  stats: { deliveries: number; totalDeliveredKg: number; gradeACount: number; lastDeliveryAt?: string | null; currentStockKg: number; pendingDeliveries?: number; pendingKg?: number };
  deliveries: { id: string; transactionNumber?: string | null; type: string; createdAt: string; batchId?: string | null; variety: string; qualityGrade?: string | null; quantity: number; status?: string | null; centerId?: string; centerName?: string | null }[];
  currentStock: { batchId: string; variety: string; qualityGrade?: string | null; quantity: number; availableQuantity: number; ageDays: number; ageBand: AgeBandCode }[];
  orders: { id: string; orderNumber: string; status: string; variety: string; quantity: number; createdAt: string }[];
}

// ---------------------------------------------------------------- receipts

export interface StockReceipt {
  receiptType: "STOCK_IN" | "TRANSFER_IN" | "DISPATCH" | "FARMER_PICKUP";
  receiptNumber: string;
  issuedAt: string;
  status?: string | null;
  center: { id: string; name: string; code?: string | null; location?: string | null; county?: string | null; managerName?: string | null; managerPhone?: string | null };
  farmer: { id: string; name: string; phone?: string | null } | null;
  buyer: { name?: string | null; phone?: string | null } | null;
  order: { id: string; orderNumber: string } | null;
  batch: { batchId: string; batchCode?: string | null; qrCode?: string | null; qrValue?: string | null };
  variety: string;
  varietyLabel?: string | null;
  qualityGrade?: string | null;
  quantity: number | string;
  pricePerKg?: number | string | null;
  totalAmount?: number | string | null;
  gradingDetails?: GradingDetails | null;
  dispatchDetails?: DispatchDetails | null;
  sourceCenter?: { id?: string; name?: string } | null;
  destinationCenter?: { id?: string; name?: string } | null;
  recordedBy?: { name?: string | null } | null;
  notes?: string | null;
  photos?: string[] | null;
}

// ---------------------------------------------------------------- API

export const aggParityApi = {
  centers: () => apiGet<unknown>("/aggregation/centers", undefined, quiet).then((r) => list<AggCenterFull>(r)),

  /** Walk-in / farm-pickup / ward stock-in (contract §1, §2, §5). */
  stockIn: (body: StockInBody) => apiPost<StockTxFull>("/aggregation/stock-in", clean(body), quiet),
  /** Order dispatch, local sale, transfer to the main centre (contract §4). */
  stockOut: (body: StockOutBody) => apiPost<StockTxFull>("/aggregation/stock-out", clean(body), quiet),
  /** Weigh a pickup delivery (notes are optional). */
  confirmDelivery: (id: string, body: { actualQuantity: number; qualityGrade?: string; notes?: string }) =>
    apiPost<StockTxFull>(`/aggregation/stock-transactions/${id}/confirm`, clean(body), quiet),

  orderQualityCheck: (
    orderId: string,
    body: GradingInput & { decision: "APPROVE" | "REJECT"; qualityGrade?: Grade; reason?: string; notes?: string; photos?: string[] },
  ) => apiPost<{ orderStatus?: string } & Record<string, unknown>>(`/aggregation/orders/${orderId}/quality-check`, clean(body), quiet),

  /**
   * Complete a pending secondary quality check (ward transfer received without a grade). The server
   * takes centre, variety, kg and batch from the transfer; we send only the grade and decision.
   */
  completeQualityCheck: (
    body: GradingInput & { transactionId: string; qualityGrade: Grade; notes?: string; photos?: string[] },
  ) => {
    const { transactionId, ...rest } = body;
    return apiPost<unknown>(
      `/aggregation/stock-transactions/${transactionId}/complete-quality-check`,
      clean({ decision: "APPROVE", ...rest }),
      quiet,
    );
  },
  pendingQualityChecks: (params: { centerId?: string; transactionId?: string }) =>
    optional(() =>
      apiGet<unknown>("/aggregation/quality-checks", { ...params, limit: 50 }, quiet).then((r) =>
        list<{ id: string; status?: string; centerId?: string; batchId?: string | null; transactionId?: string | null; orderId?: string | null; variety?: string; quantity?: number | string; createdAt?: string; transaction?: StockTxFull | null }>(r, "qualityChecks"),
      ),
    ),

  batches: (params: { centerId?: string; q?: string; variety?: string; farmerId?: string; limit?: number }) =>
    optional(() => apiGet<unknown>("/aggregation/batches", { limit: 50, ...params }, quiet).then((r) => list<BatchRow>(r, "batches"))),

  /** Recent stock movements of the centre (any type), newest first. */
  movements: (params: { centerId?: string; type?: string; status?: string; batchId?: string; farmerId?: string; dateFrom?: string; limit?: number }) =>
    apiGet<unknown>("/aggregation/stock-transactions", { limit: 100, ...params }, quiet).then((r) => list<StockTxFull>(r, "transactions")),

  /** Orders without a stock-out yet that match a number or buyer name (walk-in "for an order"). */
  searchOrders: (q: string) =>
    apiGet<unknown>("/aggregation/orders/search", { q, limit: 20 }, quiet).then((r) => list<CenterOrder>(r, "orders")),

  incomingTransfers: (centerId?: string) => optional(() => apiGet<IncomingTransfers>("/aggregation/transfers/incoming", { centerId }, quiet)),

  reservations: (orderId: string) => optional(() => apiGet<OrderReservations>(`/aggregation/orders/${orderId}/reservations`, undefined, quiet)),
  reserve: (orderId: string, allocations: { batchId: string; quantity: number }[], expiresAt?: string) =>
    apiPut<OrderReservations>(`/aggregation/orders/${orderId}/reservations`, clean({ allocations, expiresAt }), quiet),
  unreserve: (orderId: string, batchId?: string) =>
    apiDelete<OrderReservations>(`/aggregation/orders/${orderId}/reservations${batchId ? `?batchId=${encodeURIComponent(batchId)}` : ""}`, quiet),
  buyerMatching: (centerId?: string) => optional(() => apiGet<BuyerMatching>("/aggregation/buyer-matching", { centerId }, quiet)),

  inventory: (params: { centerId?: string; variety?: string; grade?: string; band?: string; search?: string }) =>
    apiGet<unknown>("/aggregation/inventory", { limit: 200, ...params }, quiet).then((r) =>
      list<InventoryBatch & Partial<InventoryRow>>(r).map((b) => toInventoryRow(b)),
    ),
  inventorySummary: (centerId?: string) => optional(() => apiGet<InventorySummary>("/aggregation/inventory/summary", { centerId }, quiet)),
  inventoryItem: (id: string) => optional(() => apiGet<InventoryDetail>(`/aggregation/inventory/${id}`, undefined, quiet)),
  updateInventoryItem: (id: string, body: { location?: string; temperature?: number | null; humidity?: number | null; storageNotes?: string }) =>
    apiPut<InventoryDetail>(`/aggregation/inventory/${id}`, body, quiet),

  alerts: (centerId?: string) => optional(() => apiGet<unknown>("/aggregation/alerts", { centerId }, quiet).then((r) => list<CenterAlert>(r, "alerts"))),
  today: (centerId?: string) => optional(() => apiGet<TodaySummary>("/aggregation/today", { centerId }, quiet)),
  report: (params: { centerId?: string; dateFrom: string; dateTo: string; compare?: boolean }) =>
    optional(() => apiGet<CenterReport>("/aggregation/reports", { ...params, compare: params.compare ? "true" : undefined }, quiet)),

  farmers: (params: { centerId?: string; search?: string; inactiveDays?: number; limit?: number }) =>
    optional(() =>
      apiGet<unknown>("/aggregation/farmers", { limit: 100, ...params }, quiet).then((r) => ({
        farmers: list<FarmerRow>(r, "farmers"),
        summary: (r && typeof r === "object" && "summary" in (r as object) ? (r as { summary: FarmersSummary }).summary : null) as FarmersSummary | null,
      })),
    ),
  farmer: (farmerId: string, centerId?: string) => optional(() => apiGet<FarmerDetail>(`/aggregation/farmers/${farmerId}`, { centerId }, quiet)),

  /** Buyer collected: optional collector details and pickup code (contract §10). */
  collect: (orderId: string, body: { collectorName?: string; collectorPhone?: string; collectionCode?: string; collectorIdNumber?: string; reason?: string }) =>
    apiPut<CenterOrder>(`/marketplace/orders/${orderId}/collect`, clean(body), quiet),

  receipt: (transactionId: string) => apiGet<StockReceipt>(`/aggregation/stock-transactions/${transactionId}/receipt`, undefined, quiet),

  order: (id: string) => apiGet<CenterOrder>(`/marketplace/orders/${id}`, undefined, quiet),
};

export interface FarmerRow {
  id: string;
  name: string;
  phone?: string | null;
  ward?: string | null;
  village?: string | null;
  subCounty?: string | null;
  farmerGroup?: { id?: string; name?: string } | string | null;
  deliveries?: number;
  totalDeliveredKg?: number;
  lastDeliveryAt?: string | null;
  currentStockKg?: number | null;
  assignedToCenter?: boolean;
  /** Waiting to be weighed (audit round 3); not part of `deliveries` / `totalDeliveredKg`. */
  pendingDeliveries?: number;
  pendingKg?: number;
}

/** Name for a person reference or a flat name field. */
export function nameOf(p: PersonRef | null | undefined, flat?: string | null, fallback = ""): string {
  const pr = p?.profile;
  const full = [pr?.firstName, pr?.lastName].filter(Boolean).join(" ").trim();
  return pr?.businessName?.trim() || full || flat?.trim() || fallback;
}

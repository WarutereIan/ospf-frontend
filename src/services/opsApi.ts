/**
 * API calls for the operational screens (aggregation centre, transporter,
 * input provider, extension officer, staff/admin). Thin, typed wrappers over
 * the api-client that never show their own toasts: screens show inline errors.
 *
 * Endpoints from the second backend batch ("Role-audit follow-ups") are
 * feature-detected: when the running backend does not have them yet the
 * wrapper falls back to the older call or returns `null` ("not available"),
 * so the UI can stay honest instead of faking success.
 */
import { ApiError, apiDelete, apiGet, apiPost, apiPostFormData, apiPut, apiPatch } from "@/lib/api-client";

const quiet = { showErrorToast: false } as const;

/** True when the backend does not know this endpoint / body field (older backend). */
export function isNotSupported(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  if (error.status === 404 && /cannot (get|post|put|patch|delete)/i.test(error.message)) return true;
  if (error.status === 405) return true;
  return error.status === 400 && /should not exist/i.test(error.message);
}

/** Plain list from `{ data: [...] }`, `{ items }`, `{ users }`… or an array. */
function asList<T>(value: unknown, ...keys: string[]): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === "object") {
    for (const k of [...keys, "items", "data", "results"]) {
      const v = (value as Record<string, unknown>)[k];
      if (Array.isArray(v)) return v as T[];
    }
  }
  return [];
}

export const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : 0;
};

// ---------------------------------------------------------------- people

export interface PersonRef {
  id: string;
  role?: string;
  phone?: string | null;
  email?: string | null;
  profile?: {
    firstName?: string | null;
    lastName?: string | null;
    businessName?: string | null;
    county?: string | null;
    subCounty?: string | null;
    ward?: string | null;
    village?: string | null;
  } | null;
}

export function personName(p: PersonRef | null | undefined, fallback = ""): string {
  if (!p) return fallback;
  const pr = p.profile;
  const name = [pr?.firstName, pr?.lastName].filter(Boolean).join(" ").trim();
  return pr?.businessName?.trim() || name || fallback;
}

// ---------------------------------------------------------------- aggregation

export interface AggCenter {
  id: string;
  name: string;
  code?: string | null;
  location?: string | null;
  county?: string | null;
  subCounty?: string | null;
  totalCapacity?: number | string | null;
  currentStock?: number | string | null;
  managerId?: string | null;
  managerName?: string | null;
  managerPhone?: string | null;
  /** Round 3: the centre's manager, from `managerId` or the manager whose profile names this centre. */
  manager?: { id: string; name?: string | null; phone?: string | null } | null;
  status?: string | null;
}

/** Fill the flat manager fields from `manager` (a manager linked through their profile has no `managerId`). */
function withManager(c: AggCenter): AggCenter {
  const m = c.manager;
  if (!m) return c;
  return { ...c, managerId: c.managerId ?? m.id, managerName: c.managerName || m.name || null, managerPhone: c.managerPhone || m.phone || null };
}

export interface StockTx {
  id: string;
  transactionNumber?: string | null;
  centerId: string;
  type: string;
  variety: string;
  quantity: number | string;
  qualityGrade?: string | null;
  orderId?: string | null;
  farmerId?: string | null;
  farmerName?: string | null;
  buyerName?: string | null;
  batchId?: string | null;
  status?: string | null;
  notes?: string | null;
  createdAt: string;
  farmer?: PersonRef | null;
  order?: { id: string; orderNumber?: string | null } | null;
}

export interface InventoryBatch {
  id: string;
  centerId: string;
  variety: string;
  quantity: number | string;
  qualityGrade?: string | null;
  batchId: string;
  stockInDate: string;
  farmerName?: string | null;
  farmer?: PersonRef | null;
  status?: string | null;
  temperature?: number | null;
  humidity?: number | null;
  location?: string | null;
}

export interface MarketOrder {
  id: string;
  orderNumber: string;
  farmerId?: string;
  buyerId?: string;
  variety: string;
  quantity: number | string;
  pricePerKg?: number | string;
  totalAmount?: number | string;
  status: string;
  paymentStatus?: string | null;
  fulfillmentType?: string | null;
  batchId?: string | null;
  aggregationCenterId?: string | null;
  stockOutRecorded?: boolean;
  collected?: boolean;
  createdAt: string;
  updatedAt?: string;
  buyer?: PersonRef | null;
  farmer?: PersonRef | null;
  listing?: { id?: string; batchId?: string | null; qualityGrade?: string | null } | null;
  qualityGrade?: string | null;
}

export interface CenterFarmer {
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
  assignedToCenter?: boolean;
}

export const aggApi = {
  centers: () => apiGet<AggCenter[]>("/aggregation/centers", undefined, quiet).then((r) => asList<AggCenter>(r).map(withManager)),
  /** Staff/admin: create or change a collection centre (backend shapes: MAIN|SATELLITE, OPERATIONAL|MAINTENANCE|CLOSED). */
  createCenter: (body: Record<string, unknown>) => apiPost<AggCenter>("/aggregation/centers", body, quiet),
  updateCenter: (id: string, body: Record<string, unknown>) => apiPut<AggCenter>(`/aggregation/centers/${id}`, body, quiet),
  stockTransactions: (params: { centerId?: string; status?: string; type?: string; limit?: number; dateFrom?: string }) =>
    apiGet<unknown>("/aggregation/stock-transactions", params, quiet).then((r) => asList<StockTx>(r)),
  confirmStockIn: (id: string, body: { actualQuantity?: number; qualityGrade?: string }) =>
    apiPost<StockTx>(`/aggregation/stock-transactions/${id}/confirm`, body, quiet),
  rejectStockIn: (id: string, reason: string) =>
    apiPost<StockTx>(`/aggregation/stock-transactions/${id}/reject`, { reason }, quiet),
  createStockIn: (body: Record<string, unknown>) => apiPost<StockTx>("/aggregation/stock-in", body, quiet),
  createStockOut: (body: Record<string, unknown>) => apiPost<StockTx>("/aggregation/stock-out", body, quiet),
  inventory: (centerId?: string) =>
    apiGet<unknown>("/aggregation/inventory", { centerId, limit: 200 }, quiet).then((r) => asList<InventoryBatch>(r)),
  orders: (params: { centerId?: string; status?: string; limit?: number }) =>
    apiGet<unknown>("/marketplace/orders", { limit: 100, ...params }, quiet).then((r) => asList<MarketOrder>(r, "orders")),
  order: (id: string) => apiGet<MarketOrder>(`/marketplace/orders/${id}`, undefined, quiet),
  startProcessing: (id: string) => apiPut<MarketOrder>(`/marketplace/orders/${id}/start-processing`, {}, quiet),
  readyForCollection: (id: string) => apiPut<MarketOrder>(`/marketplace/orders/${id}/ready-for-collection`, {}, quiet),
  markCollected: (id: string) => apiPut<MarketOrder>(`/marketplace/orders/${id}/collect`, {}, quiet),
  recordLoss: (body: Record<string, unknown>) => apiPost<unknown>("/aggregation/wastage", body, quiet),
  losses: (params: { centerId?: string; dateFrom?: string }) =>
    apiGet<unknown>("/aggregation/wastage", { ...params, limit: 500 }, quiet).then((r) =>
      asList<{ id: string; variety: string; quantity: number | string; category?: string; createdAt: string }>(r),
    ),
  /**
   * Centre farmer directory (role-audit batch: GET /aggregation/farmers). Older
   * backends only have the search endpoint, which needs ≥2 characters.
   */
  async farmers(params: { centerId?: string; search?: string }): Promise<{ farmers: CenterFarmer[]; directory: boolean }> {
    try {
      const r = await apiGet<unknown>("/aggregation/farmers", { ...params, limit: 100 }, quiet);
      return { farmers: asList<CenterFarmer>(r, "farmers"), directory: true };
    } catch (e) {
      if (!isNotSupported(e)) throw e;
      const q = params.search?.trim() ?? "";
      if (q.length < 2) return { farmers: [], directory: false };
      const rows = await apiGet<unknown>("/aggregation/farmers/search", { q, limit: 50 }, quiet);
      return {
        farmers: asList<{ userId: string; name: string; phone?: string; ward?: string; subCounty?: string }>(rows).map((f) => ({
          id: f.userId,
          name: f.name,
          phone: f.phone,
          ward: f.ward,
          subCounty: f.subCounty,
        })),
        directory: false,
      };
    }
  },
};

// ---------------------------------------------------------------- transport

export interface TransportRequest {
  id: string;
  requestNumber?: string | null;
  type: string;
  status: string;
  requesterId: string;
  providerId?: string | null;
  orderId?: string | null;
  pickupLocation?: string | null;
  pickupCounty?: string | null;
  deliveryLocation?: string | null;
  deliveryCounty?: string | null;
  cargoDescription?: string | null;
  estimatedWeight?: number | string | null;
  actualWeight?: number | string | null;
  scheduledPickup?: string | null;
  scheduledDelivery?: string | null;
  actualPickup?: string | null;
  actualDelivery?: string | null;
  agreedCost?: number | string | null;
  estimatedCost?: number | string | null;
  createdAt: string;
  acceptedAt?: string | null;
  requester?: PersonRef | null;
  provider?: PersonRef | null;
  order?: {
    id: string;
    orderNumber?: string | null;
    status?: string | null;
    variety?: string | null;
    quantity?: number | string | null;
    stockOutRecorded?: boolean | null;
    deliveryAddress?: string | null;
  } | null;
  /** The linked order's collection centre (null = none; undefined = older API without it). */
  aggregationCenter?: Pick<AggCenter, "id" | "name" | "code" | "location" | "county" | "managerName" | "managerPhone"> | null;
}

export interface EarningsJob {
  id: string;
  requestNumber?: string | null;
  orderNumber?: string | null;
  agreedCost?: number | string | null;
  completedAt?: string | null;
  actualDelivery?: string | null;
  updatedAt?: string | null;
  pickupLocation?: string | null;
  deliveryLocation?: string | null;
  status?: string | null;
}

export interface TransportEarnings {
  totals: {
    completedJobs: number;
    jobsWithPrice: number;
    totalAgreedCost: number | string;
    thisMonth?: { completedJobs: number; totalAgreedCost: number | string };
  };
  jobs: EarningsJob[];
}

export interface PickupSchedule {
  id: string;
  scheduleNumber?: string | null;
  aggregationCenterId: string;
  aggregationCenter?: AggCenter | null;
  route: string;
  scheduledDate: string;
  scheduledTime?: string | null;
  totalCapacity: number | string;
  usedCapacity?: number | string | null;
  availableCapacity?: number | string | null;
  status: string;
  vehicleType?: string | null;
  driverName?: string | null;
  driverPhone?: string | null;
  pricePerKg?: number | string | null;
  fixedPrice?: number | string | null;
  notes?: string | null;
  _count?: { bookings?: number } | null;
  bookings?: PickupBooking[];
}

export interface PickupBooking {
  id: string;
  quantity?: number | string | null;
  status: string;
  bookedAt?: string | null;
  location?: string | null;
  variety?: string | null;
  qualityGrade?: string | null;
  farmer?: PersonRef | null;
  farmerId?: string;
  slot?: { id: string; location?: string | null } | null;
  notes?: string | null;
}

export const transportApi = {
  requests: () => apiGet<unknown>("/transport/requests", { limit: 100 }, quiet).then((r) => asList<TransportRequest>(r)),
  /** Accept with the agreed trip price; an older backend rejects the field, so retry without it. */
  async accept(id: string, agreedCost?: number): Promise<{ request: TransportRequest; priceSaved: boolean }> {
    if (agreedCost && agreedCost > 0) {
      try {
        const request = await apiPut<TransportRequest>(`/transport/requests/${id}/accept`, { agreedCost }, quiet);
        return { request, priceSaved: true };
      } catch (e) {
        if (!isNotSupported(e)) throw e;
      }
    }
    const request = await apiPut<TransportRequest>(`/transport/requests/${id}/accept`, {}, quiet);
    return { request, priceSaved: false };
  },
  setStatus: (id: string, status: string) => apiPut<TransportRequest>(`/transport/requests/${id}/status`, { status }, quiet),
  withdraw: (id: string) => apiPut<TransportRequest>(`/transport/requests/${id}/reject`, {}, quiet),
  /** GET /transport/earnings (role-audit batch); null when the backend lacks it. */
  async earnings(): Promise<TransportEarnings | null> {
    try {
      return await apiGet<TransportEarnings>("/transport/earnings", { limit: 100 }, quiet);
    } catch (e) {
      if (isNotSupported(e)) return null;
      throw e;
    }
  },
  schedules: (providerId?: string) =>
    apiGet<unknown>("/transport/pickup-schedules", { providerId, limit: 100 }, quiet).then((r) => asList<PickupSchedule>(r)),
  schedule: (id: string) => apiGet<PickupSchedule>(`/transport/pickup-schedules/${id}`, undefined, quiet),
  /**
   * Create and publish in one go. The role-audit backend accepts `publish: true`;
   * an older one rejects the field, so create the draft and publish it after.
   */
  async createAndPublish(body: Record<string, unknown>): Promise<PickupSchedule> {
    try {
      return await apiPost<PickupSchedule>("/transport/pickup-schedules", { ...body, publish: true }, quiet);
    } catch (e) {
      if (!isNotSupported(e)) throw e;
    }
    const draft = await apiPost<PickupSchedule>("/transport/pickup-schedules", body, quiet);
    return apiPut<PickupSchedule>(`/transport/pickup-schedules/${draft.id}/publish`, {}, quiet);
  },
  publish: (id: string) => apiPut<PickupSchedule>(`/transport/pickup-schedules/${id}/publish`, {}, quiet),
  cancelSchedule: (id: string, reason?: string) =>
    apiPut<PickupSchedule>(`/transport/pickup-schedules/${id}/cancel`, reason ? { reason } : {}, quiet),
  bookings: (scheduleId: string) =>
    apiGet<unknown>("/transport/pickup-slots/bookings", { scheduleId, limit: 100 }, quiet).then((r) => asList<PickupBooking>(r)),
  confirmPickup: (bookingId: string, body: { variety: string; qualityGrade: string; measuredWeightKg?: number; notes?: string }) =>
    apiPost<unknown>(`/transport/pickup-slots/bookings/${bookingId}/confirm`, body, quiet),
};

// ---------------------------------------------------------------- inputs

export interface InputProduct {
  id: string;
  providerId: string;
  name: string;
  category: string;
  description?: string | null;
  price: number | string;
  unit: string;
  stock: number;
  minimumStock?: number | null;
  location?: string | null;
  status: string;
  images?: string[];
}

export interface InputOrderRow {
  id: string;
  orderNumber: string;
  quantity: number;
  unit?: string | null;
  pricePerUnit?: number | string;
  totalAmount: number | string;
  status: string;
  paymentStatus: string;
  paymentReference?: string | null;
  paidAt?: string | null;
  requiresTransport?: boolean;
  notes?: string | null;
  createdAt: string;
  updatedAt?: string | null;
  farmer?: PersonRef | null;
  input?: InputProduct | null;
}

export interface InputCustomer {
  id?: string;
  farmerId?: string;
  userId?: string;
  name?: string;
  farmerName?: string;
  phone?: string | null;
  county?: string | null;
  subCounty?: string | null;
  ward?: string | null;
  totalOrders?: number;
  totalSpent?: number | string;
  lastOrderDate?: string | null;
  farmer?: PersonRef | null;
}

export const inputApi = {
  orders: () => apiGet<unknown>("/inputs/orders", undefined, quiet).then((r) => asList<InputOrderRow>(r)),
  /**
   * PUT /inputs/orders/:id/status. `transactionReference` is optional; an older
   * backend rejects it, so retry without the code and report `codeSaved: false`.
   */
  async update(
    id: string,
    body: { status?: string; paymentStatus?: "PAID"; transactionReference?: string },
  ): Promise<{ order: InputOrderRow; codeSaved: boolean }> {
    try {
      const order = await apiPut<InputOrderRow>(`/inputs/orders/${id}/status`, body, quiet);
      return { order, codeSaved: !!body.transactionReference };
    } catch (e) {
      if (!body.transactionReference || !isNotSupported(e)) throw e;
      const { transactionReference: _drop, ...rest } = body;
      void _drop;
      const order = await apiPut<InputOrderRow>(`/inputs/orders/${id}/status`, rest, quiet);
      return { order, codeSaved: false };
    }
  },
  products: (providerId: string) =>
    apiGet<unknown>("/inputs", { providerId }, quiet).then((r) => asList<InputProduct>(r)),
  createProduct: (body: Record<string, unknown>) => apiPost<InputProduct>("/inputs", body, quiet),
  updateProduct: (id: string, body: Record<string, unknown>) => apiPut<InputProduct>(`/inputs/${id}`, body, quiet),
  customers: (search?: string) =>
    apiGet<unknown>("/inputs/customers", { search }, quiet).then((r) => asList<InputCustomer>(r, "customers")),
  customer: (id: string) => apiGet<InputCustomer>(`/inputs/customers/${id}`, undefined, quiet),
  customerOrders: (id: string) =>
    apiGet<unknown>(`/inputs/customers/${id}/orders`, undefined, quiet).then((r) => asList<InputOrderRow>(r, "orders")),
};

// ---------------------------------------------------------------- officer

export interface MyArea {
  assignment: { county: string | null; subCounty: string | null; ward: string | null; hasAllAccess: boolean };
  unrestricted: boolean;
  counties: { id: string; name: string }[];
  subCounties: { id: string; name: string; county?: string }[];
  /** Round 3: `farmerCount` per ward; wards only known from farmer profiles come with `id: null, unlisted: true`. */
  wards: { id: string | null; name: string; subCounty?: string; farmerCount?: number; unlisted?: boolean }[];
  farmerGroups: { id: string; name: string; code?: string | null; memberCount?: number | null }[];
}

export interface AdvisoryReach {
  total: number;
  sms: number;
  app: number;
}

export interface Advisory {
  id: string;
  title: string;
  content?: string;
  message?: string;
  type?: string;
  targetAudience?: string[] | string | null;
  targetValue?: string | null;
  deliveryCount?: number | null;
  sentDate?: string | null;
  createdAt: string;
}

export interface FarmerProfileRow {
  id: string;
  userId: string;
  firstName?: string | null;
  lastName?: string | null;
  businessName?: string | null;
  county?: string | null;
  subCounty?: string | null;
  ward?: string | null;
  wardId?: string | null;
  village?: string | null;
  farmSize?: number | string | null;
  farmerGroupId?: string | null;
  createdAt?: string;
  user?: { id: string; phone?: string | null; email?: string | null; role?: string; status?: string; createdAt?: string; lastLogin?: string | null } | null;
}

export const officerApi = {
  /** GET /locations/my-area (role-audit batch); null on an older backend. */
  async myArea(): Promise<MyArea | null> {
    try {
      return await apiGet<MyArea>("/locations/my-area", undefined, quiet);
    } catch (e) {
      if (isNotSupported(e)) return null;
      throw e;
    }
  },
  /** GET /analytics/advisories/preview; null when the backend cannot preview. */
  async preview(params: { targetAudience: string; targetValue?: string }): Promise<AdvisoryReach | null> {
    try {
      return await apiGet<AdvisoryReach>("/analytics/advisories/preview", params, quiet);
    } catch (e) {
      if (isNotSupported(e)) return null;
      throw e;
    }
  },
  /**
   * Send advice. `confirmLargeAudience` (fix round) is sent after the person confirmed a
   * large audience; an older backend rejects the unknown field, so it is retried without it.
   */
  async send(body: { title: string; content: string; type?: string; targetAudience: string; targetValue?: string; confirmLargeAudience?: boolean } & Record<string, unknown>) {
    type R = { advisory?: Advisory; delivered?: AdvisoryReach | number; recipients?: number } & Partial<Advisory>;
    try {
      return await apiPost<R>("/analytics/advisories", body, quiet);
    } catch (e) {
      if (!body.confirmLargeAudience || !isNotSupported(e)) throw e;
      const { confirmLargeAudience: _drop, ...rest } = body;
      void _drop;
      return apiPost<R>("/analytics/advisories", rest, quiet);
    }
  },
  advisories: (limit = 20) => apiGet<unknown>("/analytics/advisories", { limit }, quiet).then((r) => asList<Advisory>(r, "advisories")),
  dashboard: () => apiGet<Record<string, unknown>>("/analytics/county-officer", undefined, quiet),
  farmers: (search?: string) =>
    apiGet<unknown>("/profiles/farmers", { search, limit: 100 }, quiet).then((r) => asList<FarmerProfileRow>(r, "profiles", "farmers")),
  farmerProfile: (userId: string) => apiGet<FarmerProfileRow>(`/profiles/${userId}/farmer`, undefined, quiet),
  farmerOrders: (farmerId: string) =>
    apiGet<unknown>("/marketplace/orders", { farmerId, limit: 20 }, quiet).then((r) => asList<MarketOrder>(r, "orders")),
  farmerListings: (farmerId: string) =>
    apiGet<unknown>("/marketplace/listings", { farmerId, limit: 20 }, quiet).then((r) => asList<Record<string, unknown>>(r, "listings")),
};

// ---------------------------------------------------------------- staff / admin

export interface AdminUser {
  id: string;
  email?: string | null;
  phone: string;
  role: string;
  status: string;
  createdAt: string;
  lastLogin?: string | null;
  profile?: (PersonRef["profile"] & {
    farmerGroupId?: string | null;
    aggregationCenterId?: string | null;
    assignedCounty?: string | null;
    assignedSubCounty?: string | null;
    assignedWard?: string | null;
    hasAllAccess?: boolean | null;
    farmerGroup?: { id: string; name: string } | null;
  }) | null;
}

export interface FarmerGroup {
  id: string;
  name: string;
  code?: string | null;
  county?: string | null;
  subCounty?: string | null;
  ward?: string | null;
  description?: string | null;
  isActive?: boolean;
  memberCount?: number | null;
  leadFarmerId?: string | null;
  leadFarmer?: PersonRef | null;
  members?: Array<PersonRef & { userId?: string; firstName?: string; lastName?: string; ward?: string | null; user?: PersonRef }>;
}

export interface ActivityLog {
  id: string;
  userId?: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  description?: string | null;
  summary?: string | null;
  details?: unknown;
  metadata?: unknown;
  createdAt: string;
  user?: (PersonRef & { email?: string | null }) | null;
  userName?: string | null;
  userRole?: string | null;
}

export interface ActivityFilters {
  actions: Array<{ value: string; label?: string; count?: number } | string>;
  entityTypes: Array<{ value: string; label?: string; count?: number } | string>;
  users?: Array<{ id: string; name?: string; role?: string }>;
}

export interface BulkResult {
  dryRun?: boolean;
  created?: number;
  valid?: number;
  failed: number;
  errors?: { row: number; message: string }[];
  details?: { row: number; name: string; phone: string; status: string; message: string; messages?: string[]; farmerGroup?: { id: string; name: string } | null }[];
  total?: number;
}

export const staffApi = {
  users: (params: { role?: string; status?: string; search?: string }) =>
    apiGet<unknown>("/users", params, quiet).then((r) => asList<AdminUser>(r, "users")),
  /** Suspend/activate with a reason; an older backend rejects `reason`, so retry without it. */
  async setStatus(id: string, status: string, reason?: string): Promise<{ reasonSaved: boolean }> {
    if (reason) {
      try {
        await apiPatch(`/users/${id}/status`, { status, reason }, quiet);
        return { reasonSaved: true };
      } catch (e) {
        if (!isNotSupported(e)) throw e;
      }
    }
    await apiPatch(`/users/${id}/status`, { status }, quiet);
    return { reasonSaved: false };
  },
  setRole: (id: string, role: string, reason?: string) => apiPatch(`/users/${id}/role`, reason ? { role, reason } : { role }, quiet),
  resetPassword: (id: string, newPassword?: string) =>
    apiPost<{ message?: string }>(`/users/${id}/reset-password`, newPassword ? { newPassword } : {}, quiet),
  createUser: (body: Record<string, unknown>) => apiPost<AdminUser>("/users", body, quiet),
  updateUser: (id: string, body: Record<string, unknown>) => apiPut<AdminUser>(`/users/${id}`, body, quiet),
  /** PUT /profiles/:userId — staff may set group / centre for non-privileged users; scope fields are admin-only. */
  updateProfile: (userId: string, body: Record<string, unknown>) => apiPut<unknown>(`/profiles/${userId}`, body, quiet),
  /**
   * Bulk farmer upload. `dryRun` validates without creating anything
   * (role-audit batch); returns null for a dry run the backend can't do, so
   * the screen must not pretend it previewed anything.
   */
  async bulkFarmers(file: File, dryRun: boolean): Promise<BulkResult | null> {
    const form = new FormData();
    form.append("file", file);
    if (!dryRun) return apiPostFormData<BulkResult>("/users/bulk-farmers", form, quiet);
    // An older backend ignores ?dryRun and would CREATE the rows. Probe first with a
    // one-row file whose row has no phone (it can never create anyone): only a server that echoes
    // `dryRun: true` gets the real file.
    try {
      const probe = new FormData();
      probe.append("file", new File(["first_name,last_name,phone\nProbe,Row,\n"], "probe.csv", { type: "text/csv" }));
      const p = await apiPostFormData<BulkResult>("/users/bulk-farmers?dryRun=true", probe, quiet);
      if (!p || p.dryRun !== true) return null;
    } catch (e) {
      if (isNotSupported(e) || (e instanceof ApiError && e.status === 400)) return null;
      throw e;
    }
    return apiPostFormData<BulkResult>("/users/bulk-farmers?dryRun=true", form, quiet);
  },
  activityLogs: (params: Record<string, string | number | undefined>) =>
    apiGet<unknown>("/staff/activity-logs", params, quiet).then((r) => ({
      logs: asList<ActivityLog>(r, "logs"),
      total: (r && typeof r === "object" && "total" in (r as object) ? num((r as { total: unknown }).total) : undefined) as
        | number
        | undefined,
    })),
  /** Filter options that match stored data (role-audit batch); null when not available. */
  async activityFilters(): Promise<ActivityFilters | null> {
    for (const path of ["/staff/activity-logs/filters", "/activity-logs/filters"]) {
      try {
        return await apiGet<ActivityFilters>(path, undefined, quiet);
      } catch (e) {
        if (!isNotSupported(e) && !(e instanceof ApiError && e.status === 404)) throw e;
      }
    }
    return null;
  },
  groups: (params: { search?: string } = {}) =>
    apiGet<unknown>("/farmer-groups", params, quiet).then((r) => asList<FarmerGroup>(r, "groups")),
  group: (id: string) => apiGet<FarmerGroup>(`/farmer-groups/${id}`, undefined, quiet),
  createGroup: (body: Record<string, unknown>) => apiPost<FarmerGroup>("/farmer-groups", body, quiet),
  updateGroup: (id: string, body: Record<string, unknown>) => apiPut<FarmerGroup>(`/farmer-groups/${id}`, body, quiet),
  deleteGroup: (id: string) => apiDelete(`/farmer-groups/${id}`, quiet),
  /** Member management (role-audit batch). Throws ApiError; check isNotSupported. */
  addMembers: (groupId: string, userIds: string[]) => apiPost<FarmerGroup>(`/farmer-groups/${groupId}/members`, { userIds }, quiet),
  removeMember: (groupId: string, userId: string) => apiDelete<FarmerGroup>(`/farmer-groups/${groupId}/members/${userId}`, quiet),
  setLead: (groupId: string, userId: string | null) => apiPut<FarmerGroup>(`/farmer-groups/${groupId}/lead`, { userId }, quiet),
  counties: () => apiGet<unknown>("/locations/counties", undefined, quiet).then((r) => asList<{ id: string; name: string }>(r)),
  subCounties: (countyId?: string) =>
    apiGet<unknown>("/locations/subcounties", { countyId }, quiet).then((r) => asList<{ id: string; name: string; countyId: string }>(r)),
  wards: (subCountyId?: string) =>
    apiGet<unknown>("/locations/wards", { subCountyId }, quiet).then((r) => asList<{ id: string; name: string; subCountyId: string }>(r)),
};

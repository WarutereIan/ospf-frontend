/**
 * Feature-parity API calls for the transporter, input provider, extension officer, staff/admin
 * and the shared profile (PARITY_CONTRACT_MARKETPLACE.md §6–10). Kept apart from `opsApi.ts`
 * so the shared file stays small. Every new endpoint is feature-detected: on an older backend the
 * call returns `null` ("not available yet") instead of pretending it worked.
 */
import { ApiError, apiDelete, apiGet, apiPatch, apiPost, apiPut } from "@/lib/api-client";
import { apiUrl } from "@/lib/config";
import { isNotSupported, type InputCustomer, type InputOrderRow, type InputProduct } from "@/services/opsApi";

const quiet = { showErrorToast: false } as const;

/** True when the endpoint itself is missing (route 404) or the body field is unknown. */
export function notAvailable(error: unknown): boolean {
  return isNotSupported(error);
}

/** Runs a call; `null` when the backend does not have it yet. */
async function optional<T>(call: () => Promise<T>): Promise<T | null> {
  try {
    return await call();
  } catch (e) {
    if (isNotSupported(e)) return null;
    throw e;
  }
}

/**
 * Downloads a file the server builds (CSV export). Auth is the session cookie. Returns false when
 * the backend has no such endpoint yet (so the screen can say "not available yet").
 */
export async function downloadFromApi(path: string, params: Record<string, string | undefined>, filename: string): Promise<boolean> {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v && q.append(k, v));
  const url = apiUrl(q.toString() ? `${path}?${q}` : path);
  const get = () => fetch(url, { credentials: "include" });
  let res: Response;
  try {
    res = await get();
    if (res.status === 401) {
      // Refreshes the session cookie through the normal client, then retries once.
      await apiGet("/auth/me");
      res = await get();
    }
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError("Network error", 0);
  }
  if (!res.ok) {
    let message = "";
    try {
      const body = await res.json();
      message = Array.isArray(body?.message) ? body.message.join(", ") : String(body?.message ?? "");
    } catch {
      /* not JSON */
    }
    const err = new ApiError(message || "An error occurred", res.status);
    if (isNotSupported(err)) return false;
    throw err;
  }
  const blob = await res.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return true;
}

// ---------------------------------------------------------------- locations

export type Place = { id: string; name: string };

export const placesApi = {
  villages: (wardId?: string) =>
    apiGet<unknown>("/locations/villages", { wardId }, quiet).then((r) => (Array.isArray(r) ? (r as Place[]) : [])),
};

// ---------------------------------------------------------------- profile (§8)

export interface MyProfileFields {
  address?: string | null;
  county?: string | null;
  subCounty?: string | null;
  ward?: string | null;
  village?: string | null;
  businessName?: string | null;
  bio?: string | null;
  bankName?: string | null;
  bankAccount?: string | null;
}

export const profileApi = {
  update: (body: MyProfileFields) => apiPatch<unknown>("/users/me", body, quiet),
  /**
   * Saves the place. The parity backend also takes the location ids (and fills the names from
   * them); an older one rejects the id fields, so the names alone are sent again.
   */
  async saveLocation(
    names: { county: string; subCounty: string; ward: string; village: string; address: string },
    ids: { countyId?: string; subCountyId?: string; wardId?: string; villageId?: string },
  ): Promise<void> {
    const body = {
      county: names.county,
      subCounty: names.subCounty,
      ward: names.ward,
      village: names.village,
      address: names.address,
    };
    const withIds = Object.fromEntries(Object.entries(ids).map(([k, v]) => [k, v ?? null]));
    try {
      await apiPatch("/users/me", { ...body, ...withIds }, quiet);
    } catch (e) {
      if (!isNotSupported(e)) throw e;
      await apiPatch("/users/me", body, quiet);
    }
  },
};

// ---------------------------------------------------------------- transport (§6)

export interface TrackingUpdate {
  id: string;
  location: string;
  notes?: string | null;
  status?: string | null;
  photos?: string[] | null;
  eta?: string | null;
  createdAt: string;
}

export interface DeliveryReceipt {
  receiptNumber?: string | null;
  requestNumber?: string | null;
  jobNumber?: string | null;
  orderNumber?: string | null;
  pickupLocation?: string | null;
  deliveryLocation?: string | null;
  route?: string | null;
  weightKg?: number | string | null;
  kg?: number | string | null;
  agreedCost?: number | string | null;
  acceptedAt?: string | null;
  pickedUpAt?: string | null;
  deliveredAt?: string | null;
  completedAt?: string | null;
  providerName?: string | null;
  requesterName?: string | null;
  provider?: { name?: string | null } | null;
  requester?: { name?: string | null } | null;
  lastUpdate?: { location?: string | null; notes?: string | null; at?: string | null } | null;
  proofOfDeliveryPhotos?: string[] | null;
  lastNote?: string | null;
  lastTrackingNote?: string | null;
  photos?: string[] | null;
  proofPhotos?: string[] | null;
  paymentStatus?: string | null;
  paidAt?: string | null;
  paymentReference?: string | null;
}

export interface PickupReceipt {
  id: string;
  receiptNumber: string;
  batchId?: string | null;
  quantity: number;
  variety: string;
  qualityGrade?: string | null;
  pickupLocation?: string | null;
  pickupDate?: string | null;
  pickupTime?: string | null;
  aggregationCenter?: { name?: string | null } | null;
  photos?: string[] | null;
}

export interface ParityEarningsJob {
  id: string;
  requestNumber?: string | null;
  orderNumber?: string | null;
  agreedCost?: number | string | null;
  completedAt?: string | null;
  pickupLocation?: string | null;
  deliveryLocation?: string | null;
  status?: string | null;
  paymentStatus?: "PAID" | "PENDING" | null;
  paidAt?: string | null;
  paymentReference?: string | null;
}

export interface ParityEarnings {
  totals: {
    completedJobs: number;
    jobsWithPrice: number;
    totalAgreedCost: number | string;
    thisMonth?: { completedJobs: number; totalAgreedCost: number | string };
    paidTotal?: number | string;
    pendingTotal?: number | string;
    periodTotal?: number | string;
  };
  jobs: ParityEarningsJob[];
}

export const transportParityApi = {
  /** PUT /transport/pickup-schedules/:id — capacity, time, price, driver, notes (farmers told). */
  updateSchedule: (id: string, body: Record<string, unknown>) => apiPut<unknown>(`/transport/pickup-schedules/${id}`, body, quiet),
  tracking: (requestId: string) =>
    apiGet<unknown>(`/transport/tracking/${requestId}`, undefined, quiet).then((r) => (Array.isArray(r) ? (r as TrackingUpdate[]) : [])),
  /**
   * POST /transport/tracking/:id. `photos` and `eta` are parity fields: an older backend rejects
   * them, so the update is sent again without them and `extrasSaved` says so.
   */
  async addTracking(
    requestId: string,
    body: { location: string; notes?: string; status: string; coordinates?: string; photos?: string[]; eta?: string },
  ): Promise<{ extrasSaved: boolean }> {
    const { photos, eta, ...base } = body;
    const extras = { ...(photos?.length ? { photos } : {}), ...(eta ? { eta } : {}) };
    if (Object.keys(extras).length) {
      try {
        await apiPost(`/transport/tracking/${requestId}`, { ...base, ...extras }, quiet);
        return { extrasSaved: true };
      } catch (e) {
        if (!isNotSupported(e)) throw e;
      }
      await apiPost(`/transport/tracking/${requestId}`, base, quiet);
      return { extrasSaved: false };
    }
    await apiPost(`/transport/tracking/${requestId}`, base, quiet);
    return { extrasSaved: true };
  },
  /** GET /transport/earnings?from&to&status — null when the backend lacks the parity filters. */
  async earnings(params: { from?: string; to?: string; status?: "paid" | "pending" }): Promise<ParityEarnings | null> {
    return optional(() => apiGet<ParityEarnings>("/transport/earnings", { ...params, limit: 100 }, quiet));
  },
  /** PUT /transport/requests/:id/paid — null when not available yet. */
  markPaid: (id: string, paymentReference?: string) =>
    optional(() => apiPut<unknown>(`/transport/requests/${id}/paid`, paymentReference ? { paymentReference } : {}, quiet)),
  /** GET /transport/requests/:id/receipt — null when not available yet. */
  receipt: (id: string) => optional(() => apiGet<DeliveryReceipt>(`/transport/requests/${id}/receipt`, undefined, quiet)),
  pickupReceipt: (bookingId: string) => apiGet<PickupReceipt>("/transport/receipts", { bookingId }, quiet),
};

// ---------------------------------------------------------------- inputs (§7)

export interface CustomerWithLocation extends InputCustomer {
  place?: { county?: string | null; subCounty?: string | null; ward?: string | null; village?: string | null } | null;
}

export const inputParityApi = {
  /** DELETE /inputs/:id (the server refuses while the product has open orders). */
  deleteProduct: (id: string) => apiDelete<unknown>(`/inputs/${id}`, quiet),
  /** GET /inputs/orders?search= (server search); null when the backend ignores/lacks it. */
  searchOrders: (search: string) =>
    optional(() =>
      apiGet<unknown>("/inputs/orders", { search }, quiet).then((r) =>
        Array.isArray(r) ? (r as InputOrderRow[]) : ((r as { data?: InputOrderRow[] })?.data ?? []),
      ),
    ),
  /**
   * PUT /inputs/orders/:id/status with the provider's note (parity). An older backend rejects
   * `providerNotes`, so the step is saved without it and `noteSaved` is false.
   */
  async updateWithNote(
    id: string,
    body: { status?: string; paymentStatus?: "PAID"; transactionReference?: string; providerNotes?: string },
  ): Promise<{ order: InputOrderRow; noteSaved: boolean }> {
    const { providerNotes, ...rest } = body;
    if (providerNotes) {
      try {
        return { order: await apiPut<InputOrderRow>(`/inputs/orders/${id}/status`, { ...rest, providerNotes }, quiet), noteSaved: true };
      } catch (e) {
        if (!isNotSupported(e)) throw e;
      }
    }
    return { order: await apiPut<InputOrderRow>(`/inputs/orders/${id}/status`, rest, quiet), noteSaved: !providerNotes };
  },
  /** Create/update a product with photos; retried without `images` on an older backend. */
  async saveProduct(id: string | null, body: Record<string, unknown>): Promise<{ product: InputProduct; imagesSaved: boolean }> {
    const call = (b: Record<string, unknown>) => (id ? apiPut<InputProduct>(`/inputs/${id}`, b, quiet) : apiPost<InputProduct>("/inputs", b, quiet));
    const images = body.images as string[] | undefined;
    try {
      return { product: await call(body), imagesSaved: true };
    } catch (e) {
      if (!images || !isNotSupported(e)) throw e;
      const { images: _drop, ...rest } = body;
      void _drop;
      return { product: await call(rest), imagesSaved: false };
    }
  },
};

// ---------------------------------------------------------------- officer (§10)

export interface AdvisoryStats {
  recipients?: number;
  inApp?: number;
  read?: number;
  smsSent?: number;
  smsDelivered?: number;
  smsFailed?: number;
  smsPending?: number;
}

export interface OfficerTrends {
  weeks: { weekStart: string; deliveredKg: number; orders: number }[];
  farmersByWard: { ward: string; farmers: number }[];
}

export const officerParityApi = {
  farmers: (params: { search?: string; subCounty?: string; ward?: string; wardId?: string; farmerGroupId?: string }) =>
    apiGet<unknown>("/profiles/farmers", { ...params, limit: 100 }, quiet),
  /**
   * Area-scoped CSV (farmers | deliveries | orders); false when the backend lacks it.
   * `filters` = the screen's filters (AUDIT3_CONTRACT §10), so the file holds what the screen shows.
   */
  exportCsv: (type: "farmers" | "deliveries" | "orders", filename: string, filters: Record<string, string | undefined> = {}) =>
    downloadFromApi("/analytics/county-officer/export", { type, ...filters }, filename),
};

// ---------------------------------------------------------------- staff / admin (§9)

export interface ProgrammeTargets {
  beneficiaries: number | null;
  volumeKg: number | null;
  gradeAPercent: number | null;
  revenueKes: number | null;
  periodStart?: string | null;
  periodEnd?: string | null;
  updatedAt?: string | null;
  updatedBy?: string | { name?: string | null } | null;
}

export interface TargetsProgress {
  targets: ProgrammeTargets;
  actual: { beneficiaries: number; volumeKg: number; gradeAPercent: number; revenueKes: number };
  percent: Partial<Record<"beneficiaries" | "volumeKg" | "gradeAPercent" | "revenueKes", number | null>>;
  /** Round 3: grade A share minus its target, in percentage points; whether the target is met. */
  gradeAPointsVsTarget?: number | null;
  gradeATargetMet?: boolean;
}

export const staffParityApi = {
  /** Soft delete (parity). 400 with a reason when the person has open orders or jobs. */
  deleteUser: (id: string) => apiDelete<unknown>(`/users/${id}`, quiet),
  /** DELETE /farmer-groups/:id (optionally moving the members to another group first). */
  deleteGroup: (id: string, moveMembersTo?: string) =>
    apiDelete<unknown>(moveMembersTo ? `/farmer-groups/${id}?moveMembersTo=${encodeURIComponent(moveMembersTo)}` : `/farmer-groups/${id}`, quiet),
  exportActivityLogs: (params: Record<string, string | undefined>, filename: string) =>
    downloadFromApi("/staff/activity-logs/export", params, filename),
  targets: () => optional(() => apiGet<ProgrammeTargets>("/staff/programme-targets", undefined, quiet)),
  saveTargets: (body: Partial<ProgrammeTargets>) => apiPut<ProgrammeTargets>("/staff/programme-targets", body, quiet),
  progress: () => optional(() => apiGet<TargetsProgress>("/staff/programme-targets/progress", undefined, quiet)),
};

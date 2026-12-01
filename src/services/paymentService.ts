/**
 * Payment Service
 * 
 * Handles all payment-related API calls:
 * - Payments
 * - Escrow transactions
 * - Payment history
 * 
 * Backend API endpoints:
 * - GET /api/v1/payments - List payments
 * - GET /api/v1/payments/:id - Get payment details
 * - POST /api/v1/payments - Create payment
 * - PUT /api/v1/payments/:id/status - Update payment status
 * - GET /api/v1/payments/escrow - List escrow transactions
 * - GET /api/v1/payments/escrow/:id - Get escrow details
 * - PUT /api/v1/payments/escrow/:id/release - Release escrow
 * - PUT /api/v1/payments/escrow/:id/dispute - Dispute escrow
 * - GET /api/v1/payments/history - Get payment history
 * - GET /api/v1/payments/stats - Get payment statistics
 */

import type {
  Payment,
  EscrowTransaction,
  PaymentHistoryItem,
  PaymentFilters,
  PaymentStats,
} from "@/types/payment";
import { apiGet, apiPut } from "@/lib/api-client";

// All functions throw ApiError on failure so pages can show an error state
// (a failed request must never look like "no payments").

/** Backend enums are UPPER_CASE; the UI uses lower_case. */
function lower<T extends string>(value: unknown): T {
  return String(value ?? "").toLowerCase() as T;
}

function asArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === "object" && Array.isArray((value as { data?: unknown }).data)) {
    return (value as { data: T[] }).data;
  }
  return [];
}

function toStatusParam(status?: string): string | undefined {
  return status && status !== "all" ? status.toUpperCase() : undefined;
}

function toMethodParam(method?: string): string | undefined {
  if (!method || method === "all") return undefined;
  const upper = method.toUpperCase();
  // Only send values the backend enum accepts (invalid filters → 400)
  return ["MPESA", "BANK_TRANSFER", "CASH", "CREDIT"].includes(upper) ? upper : undefined;
}

// ==================== Payments ====================

/**
 * Get payments (backend scopes the list to the caller unless admin).
 * Backend: GET /api/v1/payments
 */
export async function getPayments(filters?: PaymentFilters): Promise<Payment[]> {
  const params: Record<string, any> = {
    payerId: filters?.payerId,
    payeeId: filters?.payeeId,
    status: toStatusParam(filters?.status),
    method: toMethodParam(filters?.method),
    orderType: filters?.orderType && filters.orderType !== "all" ? filters.orderType.toUpperCase() : undefined,
    orderId: filters?.orderId,
    dateFrom: filters?.dateFrom,
    dateTo: filters?.dateTo,
  };
  return asArray<Payment>(await apiGet<unknown>("/payments", params));
}

/**
 * Get payment by ID
 * Backend: GET /api/v1/payments/:id
 */
export async function getPaymentById(id: string): Promise<Payment> {
  return apiGet<Payment>(`/payments/${id}`);
}

// ==================== Escrow Transactions ====================

/**
 * Get escrow transactions
 * Backend: GET /api/v1/payments/escrow
 */
export async function getEscrowTransactions(orderId?: string): Promise<EscrowTransaction[]> {
  const raw = asArray<Record<string, any>>(await apiGet<unknown>("/payments/escrow", { orderId }));
  return raw.map((e) => normalizeEscrow(e));
}

/**
 * Get escrow by ID
 * Backend: GET /api/v1/payments/escrow/:id
 */
export async function getEscrowById(id: string): Promise<EscrowTransaction> {
  return normalizeEscrow(await apiGet<Record<string, any>>(`/payments/escrow/${id}`));
}

function personName(p: any): string {
  if (!p) return "";
  if (p.profile?.firstName) return `${p.profile.firstName} ${p.profile.lastName ?? ""}`.trim();
  return p.name ?? "";
}

function normalizeEscrow(e: Record<string, any>): EscrowTransaction {
  return {
    ...e,
    status: lower(e.status),
    buyerName: e.buyerName ?? e.payerName ?? personName(e.buyer),
    farmerName: e.farmerName ?? e.payeeName ?? personName(e.farmer),
  } as EscrowTransaction;
}

/**
 * Release escrow. Only the order's buyer (or an admin) may release; the backend
 * answers 403 otherwise. Throws ApiError with the server message.
 * Backend: PUT /api/v1/payments/escrow/:id/release
 */
export async function releaseEscrow(id: string, notes?: string): Promise<EscrowTransaction> {
  return apiPut<EscrowTransaction>(`/payments/escrow/${id}/release`, notes ? { notes } : {});
}

/**
 * Dispute escrow (buyer or farmer of the order).
 * Backend: PUT /api/v1/payments/escrow/:id/dispute
 */
export async function disputeEscrow(id: string, reason: string): Promise<EscrowTransaction> {
  return apiPut<EscrowTransaction>(`/payments/escrow/${id}/dispute`, { reason });
}

/**
 * Resolve a disputed escrow (ADMIN/STAFF only).
 * Backend: PUT /api/v1/payments/escrow/:id/resolve { resolution, notes? }
 */
export async function resolveEscrow(
  id: string,
  resolution: "RELEASE" | "REFUND",
  notes?: string,
): Promise<EscrowTransaction> {
  return apiPut<EscrowTransaction>(`/payments/escrow/${id}/resolve`, { resolution, notes });
}

// ==================== Payment History ====================

/**
 * Get payment history. Backend item shape (payment.service.ts getPaymentHistory):
 * { id, paymentId, orderId, orderNumber, type: 'payment'|'escrow'|'escrow_release',
 *   amount, status (UPPER), method (UPPER), description, date, counterparty,
 *   buyerName?, farmerName? }
 * Backend: GET /api/v1/payments/history
 */
export async function getPaymentHistory(filters?: PaymentFilters): Promise<PaymentHistoryItem[]> {
  const params: Record<string, any> = {
    userId: filters?.userId ?? filters?.payerId,
    orderId: filters?.orderId,
    dateFrom: filters?.dateFrom,
    dateTo: filters?.dateTo,
  };
  const raw = asArray<Record<string, any>>(await apiGet<unknown>("/payments/history", params));
  return raw.map((item) => ({
    ...item,
    type: lower(item.type),
    status: lower(item.status),
    method: lower(item.method),
  })) as PaymentHistoryItem[];
}

// ==================== Statistics ====================

/**
 * Get payment statistics. Shape matches payment.service.ts getPaymentStats.
 * Backend: GET /api/v1/payments/stats
 */
export async function getPaymentStats(): Promise<PaymentStats> {
  const stats = await apiGet<PaymentStats>("/payments/stats");
  const byMethod: Record<string, number> = {};
  Object.entries(stats?.byMethod ?? {}).forEach(([k, v]) => {
    byMethod[k.toLowerCase()] = v as number;
  });
  return { ...stats, byMethod: byMethod as PaymentStats["byMethod"] };
}

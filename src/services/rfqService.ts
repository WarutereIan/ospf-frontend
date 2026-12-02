/**
 * Requests for quotes ("tenders") — PARITY_CONTRACT_MARKETPLACE §1 and §3.
 * Buyers create, attach documents, publish, compare quotes and award;
 * farmers read, download documents and quote. Mutations never toast here:
 * the screens show the error in plain words.
 */
import { ApiError, apiDelete, apiGet, apiPost, apiPut } from "@/lib/api-client";
import { uploadWithProgress } from "@/services/documentTransfer";

const quiet = { showErrorToast: false } as const;

export type RfqStatus = "DRAFT" | "PUBLISHED" | "CLOSED" | "EVALUATING" | "AWARDED" | "CANCELLED";
export type RecurringFrequency = "WEEKLY" | "FORTNIGHTLY" | "MONTHLY";
export type RecurringStatus = "ACTIVE" | "PAUSED" | "STOPPED";

export interface RfqDocument {
  id: string;
  originalName: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
  createdAt?: string;
  kind?: "RFQ" | "QUOTE";
  downloadUrl?: string | null;
}

export interface QuoteFarmer {
  id: string;
  name?: string | null;
  rating?: number | null;
  totalRatings?: number | null;
  county?: string | null;
  subCounty?: string | null;
  ward?: string | null;
}

export interface Quote {
  id: string;
  rfqId: string;
  status: string;
  pricePerKg: number;
  quantityKg: number;
  totalAmount?: number | null;
  availableDate?: string | null;
  notes?: string | null;
  awardedQuantityKg?: number | null;
  orderId?: string | null;
  documents?: RfqDocument[] | null;
  farmer?: QuoteFarmer | null;
  createdAt?: string;
  submittedAt?: string | null;
}

export interface RfqBuyer {
  id: string;
  profile?: { firstName?: string | null; lastName?: string | null; businessName?: string | null; county?: string | null } | null;
}

export interface Rfq {
  id: string;
  rfqNumber?: string | null;
  title?: string | null;
  status: string;
  variety?: string | null;
  productType?: string | null;
  qualityGrade?: string | null;
  quantityKg: number;
  neededBy?: string | null;
  closesAt?: string | null;
  county?: string | null;
  deliveryPlace?: string | null;
  targetPricePerKg?: number | null;
  description?: string | null;
  terms?: string | null;
  isOpen?: boolean;
  quoteCount?: number;
  awardedKg?: number;
  documents?: RfqDocument[] | null;
  /** Count only (farmer list endpoint, AUDIT3 §3). */
  documentCount?: number;
  myQuote?: Quote | null;
  /** Owner/admin: every quote; farmers: only their own. */
  responses?: Quote[] | null;
  buyer?: RfqBuyer | null;
  isRecurring?: boolean;
  recurringFrequency?: RecurringFrequency | null;
  recurringEndDate?: string | null;
  recurringStatus?: RecurringStatus | null;
  nextCycleAt?: string | null;
  createdAt: string;
}

const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};
const numOrNull = (v: unknown): number | null => (v === null || v === undefined || v === "" ? null : num(v));

function list<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === "object") {
    const v = value as Record<string, unknown>;
    for (const key of ["data", "items", "results"]) if (Array.isArray(v[key])) return v[key] as T[];
  }
  return [];
}

function normalizeQuote(q: Quote & Record<string, unknown>): Quote {
  return {
    ...q,
    pricePerKg: num(q.pricePerKg ?? q.price),
    quantityKg: num(q.quantityKg ?? q.quantity),
    totalAmount: numOrNull(q.totalAmount),
    awardedQuantityKg: numOrNull(q.awardedQuantityKg),
    status: String(q.status ?? "SUBMITTED").toUpperCase(),
  };
}

function normalizeRfq(r: Rfq & Record<string, unknown>): Rfq {
  return {
    ...r,
    status: String(r.status ?? "").toUpperCase(),
    quantityKg: num(r.quantityKg ?? r.quantity),
    neededBy: (r.neededBy ?? r.deadline ?? r.deliveryDate ?? null) as string | null,
    closesAt: (r.closesAt ?? r.quoteDeadline ?? null) as string | null,
    county: (r.county ?? r.deliveryRegion ?? null) as string | null,
    deliveryPlace: (r.deliveryPlace ?? r.deliveryLocation ?? null) as string | null,
    targetPricePerKg: numOrNull(r.targetPricePerKg ?? r.priceRangeMax),
    description: (r.description ?? r.additionalRequirements ?? null) as string | null,
    awardedKg: num(r.awardedKg),
    myQuote: r.myQuote ? normalizeQuote(r.myQuote as Quote & Record<string, unknown>) : null,
    responses: Array.isArray(r.responses) ? (r.responses as Array<Quote & Record<string, unknown>>).map(normalizeQuote) : null,
  };
}

/** True while farmers can still quote (server flag, else PUBLISHED and closing in the future). */
export function rfqIsOpen(r: Pick<Rfq, "isOpen" | "status" | "closesAt">): boolean {
  if (typeof r.isOpen === "boolean") return r.isOpen;
  return r.status === "PUBLISHED" && (!r.closesAt || Date.parse(r.closesAt) > Date.now());
}

/** Quotes closed before the closing date (the buyer closed it early): don't say "closed on <future date>". */
export function rfqClosedEarly(r: Pick<Rfq, "isOpen" | "status" | "closesAt">): boolean {
  return !rfqIsOpen(r) && !!r.closesAt && Date.parse(r.closesAt) > Date.now();
}

/** The buyer may award while the request is published, closed or being evaluated. */
export function rfqCanAward(r: Pick<Rfq, "status">): boolean {
  return ["PUBLISHED", "CLOSED", "EVALUATING"].includes(r.status);
}

export function quoteIsLive(q: Pick<Quote, "status">): boolean {
  return !["WITHDRAWN", "REJECTED", "DRAFT"].includes(q.status);
}

// ---------------------------------------------------------------- Read

/** Buyer: own requests. */
export async function getMyRfqs(signal?: AbortSignal): Promise<Rfq[]> {
  return list<Rfq & Record<string, unknown>>(await apiGet<unknown>("/marketplace/rfqs", { mine: true, limit: 100 }, { signal })).map(normalizeRfq);
}

/** Farmer / lead farmer: open requests plus the ones they quoted on. */
export async function getFarmerRfqs(signal?: AbortSignal): Promise<Rfq[]> {
  return list<Rfq & Record<string, unknown>>(await apiGet<unknown>("/marketplace/rfqs", { limit: 100 }, { signal })).map(normalizeRfq);
}

export async function getRfq(id: string, signal?: AbortSignal): Promise<Rfq> {
  return normalizeRfq(await apiGet<Rfq & Record<string, unknown>>(`/marketplace/rfqs/${encodeURIComponent(id)}`, undefined, { signal }));
}

export type QuoteSort = "price" | "rating" | "kg" | "newest";

export async function getQuotes(rfqId: string, sort: QuoteSort, signal?: AbortSignal): Promise<Quote[]> {
  return list<Quote & Record<string, unknown>>(
    await apiGet<unknown>(`/marketplace/rfqs/${encodeURIComponent(rfqId)}/quotes`, { sort }, { signal }),
  ).map(normalizeQuote);
}

// ---------------------------------------------------------------- Buyer actions

export interface RfqInput {
  variety: string;
  quantityKg: number;
  neededBy: string;
  closesAt: string;
  qualityGrade?: "A" | "B" | "C";
  county?: string;
  deliveryPlace?: string;
  targetPricePerKg?: number;
  description?: string;
  title?: string;
  productType?: string;
  publish?: boolean;
  /** Repeat on a schedule (same fields as sourcing requests). */
  isRecurring?: boolean;
  recurringFrequency?: RecurringFrequency;
  recurringEndDate?: string;
}

export async function createRfq(input: RfqInput): Promise<Rfq> {
  return normalizeRfq(await apiPost<Rfq & Record<string, unknown>>("/marketplace/rfqs", input, quiet));
}

export async function updateRfq(id: string, input: Partial<RfqInput>): Promise<Rfq> {
  return normalizeRfq(await apiPut<Rfq & Record<string, unknown>>(`/marketplace/rfqs/${encodeURIComponent(id)}`, input, quiet));
}

export async function publishRfq(id: string): Promise<void> {
  await apiPut(`/marketplace/rfqs/${encodeURIComponent(id)}/publish`, undefined, quiet);
}

/** "I have enough": finish a partly awarded request; the other quotes are told (AUDIT3 §4). */
export async function finishAward(id: string): Promise<void> {
  await apiPost(`/marketplace/rfqs/${encodeURIComponent(id)}/finish-award`, {}, quiet);
}

export async function closeRfq(id: string): Promise<void> {
  await apiPut(`/marketplace/rfqs/${encodeURIComponent(id)}/close`, undefined, quiet);
}

export async function cancelRfq(id: string, reason?: string): Promise<void> {
  await apiPut(`/marketplace/rfqs/${encodeURIComponent(id)}/cancel`, { reason: reason || undefined }, quiet);
}

export function uploadRfqDocument(rfqId: string, file: File, onProgress?: (f: number) => void): Promise<RfqDocument> {
  return uploadWithProgress<RfqDocument>(`/marketplace/rfqs/${encodeURIComponent(rfqId)}/documents`, file, onProgress);
}

export async function deleteDocument(id: string): Promise<void> {
  await apiDelete(`/marketplace/documents/${encodeURIComponent(id)}`, quiet);
}

export interface AwardInput {
  awards: Array<{ responseId: string; quantityKg?: number }>;
  fulfillmentType?: "self_pickup" | "request_transport";
  deliveryAddress?: string;
  deliveryCounty?: string;
}

export interface AwardResult {
  rfq?: Rfq;
  orders: Array<{ id: string; orderNumber: string }>;
}

export async function awardRfq(id: string, input: AwardInput): Promise<AwardResult> {
  const res = await apiPost<{ rfq?: Rfq & Record<string, unknown>; orders?: Array<{ id: string; orderNumber: string }> }>(
    `/marketplace/rfqs/${encodeURIComponent(id)}/award`,
    input,
    quiet,
  );
  return { rfq: res?.rfq ? normalizeRfq(res.rfq) : undefined, orders: res?.orders ?? [] };
}

// ---------------------------------------------------------------- Farmer actions

export interface QuoteInput {
  pricePerKg: number;
  quantityKg: number;
  availableDate?: string;
  notes?: string;
}

export async function submitQuote(rfqId: string, input: QuoteInput): Promise<Quote> {
  return normalizeQuote(await apiPost<Quote & Record<string, unknown>>(`/marketplace/rfqs/${encodeURIComponent(rfqId)}/responses`, input, quiet));
}

export async function updateQuote(id: string, input: Partial<QuoteInput>): Promise<Quote> {
  return normalizeQuote(await apiPut<Quote & Record<string, unknown>>(`/marketplace/rfq-responses/${encodeURIComponent(id)}`, input, quiet));
}

export async function withdrawQuote(id: string): Promise<void> {
  await apiPut(`/marketplace/rfq-responses/${encodeURIComponent(id)}/withdraw`, undefined, quiet);
}

export function uploadQuoteDocument(quoteId: string, file: File, onProgress?: (f: number) => void): Promise<RfqDocument> {
  return uploadWithProgress<RfqDocument>(`/marketplace/rfq-responses/${encodeURIComponent(quoteId)}/documents`, file, onProgress);
}

// ---------------------------------------------------------------- Recurring (sourcing requests and RFQs, §3)

export type RecurringAction = "pause" | "resume" | "stop";

export async function setSourcingRecurring(id: string, action: RecurringAction): Promise<void> {
  await apiPut(`/marketplace/sourcing-requests/${encodeURIComponent(id)}/recurring`, { action }, quiet);
}

/** True when the error means the running backend does not have this endpoint yet. */
export function isMissingEndpoint(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 405) && /cannot (get|post|put|delete)/i.test(error.message);
}

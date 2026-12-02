/**
 * Price offers on a listing ("negotiations") — PARITY_CONTRACT_MARKETPLACE §2.
 * Buyer offers a price → farmer accepts / counters / declines (and back);
 * accepting creates the order at the agreed price.
 */
import { ApiError, apiGet, apiPost, apiPut } from "@/lib/api-client";

const quiet = { showErrorToast: false } as const;

export type Side = "BUYER" | "FARMER";

export interface NegotiationParty {
  id: string;
  phone?: string | null;
  profile?: { firstName?: string | null; lastName?: string | null; businessName?: string | null; county?: string | null; subCounty?: string | null } | null;
}

export interface NegotiationMessage {
  id: string;
  senderId: string;
  senderType: string;
  message?: string | null;
  pricePerKg?: number | null;
  quantity?: number | null;
  isCounterOffer?: boolean;
  createdAt: string;
}

export interface Negotiation {
  id: string;
  negotiationNumber?: string | null;
  listingId: string;
  buyerId: string;
  farmerId: string;
  status: string;
  originalPricePerKg: number;
  originalQuantity: number;
  /** The offer on the table now. */
  pricePerKg: number;
  quantityKg: number;
  expiresAt?: string | null;
  orderId?: string | null;
  createdAt: string;
  listing?: { id: string; variety?: string | null; qualityGrade?: string | null; availableQuantity?: number | null; pricePerKg?: number | null } | null;
  buyer?: NegotiationParty | null;
  farmer?: NegotiationParty | null;
  messages: NegotiationMessage[];
  currentOfferBy: Side;
  offersMade: number;
  offersLeft: number | null;
  /** For the caller (server flag, else computed). */
  canAccept: boolean;
  canCounter: boolean;
  isExpired: boolean;
  order?: { id: string; orderNumber: string } | null;
}

export const OPEN_NEGOTIATION = new Set(["PENDING", "COUNTER_OFFER"]);
const MAX_OFFERS = 6;

const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};

function list<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === "object") {
    const v = value as Record<string, unknown>;
    for (const key of ["data", "items", "results"]) if (Array.isArray(v[key])) return v[key] as T[];
  }
  return [];
}

function lastOfferSide(messages: NegotiationMessage[]): Side {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.isCounterOffer || m.pricePerKg != null || m.quantity != null) return String(m.senderType).toUpperCase() === "FARMER" ? "FARMER" : "BUYER";
  }
  return "BUYER";
}

/** Fills the contract's computed fields when an older backend leaves them out. */
function normalize(raw: Record<string, unknown>, myId: string | undefined): Negotiation {
  const messages = list<NegotiationMessage>(raw.messages).map((m) => ({
    ...m,
    pricePerKg: m.pricePerKg == null ? null : num(m.pricePerKg),
    quantity: m.quantity == null ? null : num(m.quantity),
  }));
  const status = String(raw.status ?? "").toUpperCase();
  const currentOfferBy = (String(raw.currentOfferBy ?? "").toUpperCase() as Side) || lastOfferSide(messages);
  const offersMade = raw.offersMade != null ? num(raw.offersMade) : messages.filter((m) => m.pricePerKg != null).length;
  const expiresAt = (raw.expiresAt as string | null | undefined) ?? null;
  const isExpired = typeof raw.isExpired === "boolean" ? raw.isExpired : status === "EXPIRED" || (!!expiresAt && Date.parse(expiresAt) < Date.now());
  const mySide: Side | null = myId ? (raw.buyerId === myId ? "BUYER" : raw.farmerId === myId ? "FARMER" : null) : null;
  const open = OPEN_NEGOTIATION.has(status) && !isExpired;
  const offersLeft = raw.offersLeft != null ? num(raw.offersLeft) : Math.max(0, MAX_OFFERS - offersMade);
  return {
    ...(raw as unknown as Negotiation),
    status: isExpired && OPEN_NEGOTIATION.has(status) ? "EXPIRED" : status,
    originalPricePerKg: num(raw.originalPricePerKg),
    originalQuantity: num(raw.originalQuantity),
    pricePerKg: num(raw.negotiatedPricePerKg ?? raw.originalPricePerKg),
    quantityKg: num(raw.negotiatedQuantity ?? raw.originalQuantity),
    messages,
    currentOfferBy,
    offersMade,
    offersLeft,
    isExpired,
    canAccept: typeof raw.canAccept === "boolean" ? raw.canAccept : open && !!mySide && mySide !== currentOfferBy,
    canCounter: typeof raw.canCounter === "boolean" ? raw.canCounter : open && !!mySide && mySide !== currentOfferBy && offersLeft > 0,
    order: (raw.order as Negotiation["order"]) ?? null,
  };
}

export async function getNegotiations(myId: string | undefined, signal?: AbortSignal): Promise<Negotiation[]> {
  return list<Record<string, unknown>>(await apiGet<unknown>("/marketplace/negotiations", { limit: 100 }, { signal })).map((n) => normalize(n, myId));
}

export async function getNegotiation(id: string, myId: string | undefined, signal?: AbortSignal): Promise<Negotiation> {
  return normalize(await apiGet<Record<string, unknown>>(`/marketplace/negotiations/${encodeURIComponent(id)}`, undefined, { signal }), myId);
}

export async function startNegotiation(input: { listingId: string; proposedPrice: number; proposedQuantity: number; message?: string }): Promise<Negotiation> {
  return normalize(await apiPost<Record<string, unknown>>("/marketplace/negotiations", input, quiet), undefined);
}

export async function counterOffer(id: string, input: { pricePerKg: number; quantityKg?: number; message?: string }): Promise<void> {
  const path = `/marketplace/negotiations/${encodeURIComponent(id)}`;
  try {
    await apiPut(`${path}/counter`, { pricePerKg: input.pricePerKg, quantityKg: input.quantityKg, message: input.message?.trim() || undefined }, quiet);
  } catch (e) {
    if (!(e instanceof ApiError && e.status === 404 && /cannot put/i.test(e.message))) throw e;
    // Older backend: a counter-offer is a message carrying the price (its text is required there).
    await apiPost(`${path}/messages`, { message: input.message?.trim() || `KSh ${input.pricePerKg}/kg`, counterPrice: input.pricePerKg, counterQuantity: input.quantityKg }, quiet);
  }
}

export async function acceptNegotiation(
  id: string,
  delivery?: { fulfillmentType: "self_pickup" | "request_transport"; deliveryAddress?: string; deliveryCounty?: string },
): Promise<{ orderId: string | null; orderNumber: string | null }> {
  const res = await apiPut<Record<string, unknown>>(`/marketplace/negotiations/${encodeURIComponent(id)}/accept`, delivery ?? {}, quiet);
  const order = (res?.order as { id?: string; orderNumber?: string } | undefined) ?? undefined;
  return { orderId: order?.id ?? (res?.orderId as string | undefined) ?? null, orderNumber: order?.orderNumber ?? null };
}

export async function declineNegotiation(id: string): Promise<void> {
  await apiPut(`/marketplace/negotiations/${encodeURIComponent(id)}/reject`, undefined, quiet);
}

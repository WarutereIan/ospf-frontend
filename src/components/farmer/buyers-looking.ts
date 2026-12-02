/** Data for "Buyers looking for produce" (BuyersLooking.tsx): both kinds of buyer request in one list. */
import { getOpenBuyerRequests, getOpenBuyerRequestsAll, type BuyerRequest, type OpenBuyerRequestItem } from "@/services/farmerService";
import { getFarmerRfqs, rfqIsOpen, type Rfq } from "@/services/rfqService";
import { PATHS } from "@/lib/navigation";
import { useLoad } from "./farmer-utils";

export const farmerRfqPath = (id: string, quote = false) => `${PATHS.farmerRfqs}/${encodeURIComponent(id)}${quote ? "?quote=1" : ""}`;

/** One row of the mixed list. */
export type LookingItem =
  | { kind: "bulk"; id: string; sortAt: number; createdAt: number; request: BuyerRequest }
  | { kind: "tender"; id: string; sortAt: number; createdAt: number; rfq: Rfq };

const time = (iso?: string | null) => {
  const n = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(n) ? n : Number.MAX_SAFE_INTEGER;
};

/** Merge both kinds; `answered` = the farmer already sent a price. */
export function mergeLooking(requests: BuyerRequest[], rfqs: Rfq[], myId?: string) {
  const open: LookingItem[] = [];
  const answered: LookingItem[] = [];
  for (const r of requests) {
    const mine = (r.offers ?? []).some((o) => o.farmerId === myId);
    const item: LookingItem = { kind: "bulk", id: r.id, sortAt: time(r.deadline), createdAt: time((r as { createdAt?: string }).createdAt), request: r };
    if (mine) answered.push(item);
    else open.push(item);
  }
  for (const q of rfqs) {
    const mine = !!q.myQuote && q.myQuote.status !== "WITHDRAWN";
    const item: LookingItem = { kind: "tender", id: q.id, sortAt: time(q.closesAt ?? q.neededBy), createdAt: time(q.createdAt), rfq: q };
    if (mine) answered.push(item);
    else if (rfqIsOpen(q)) open.push(item);
  }
  open.sort((a, b) => a.sortAt - b.sortAt);
  answered.sort((a, b) => b.createdAt - a.createdAt);
  return { open, answered };
}

/** The one-call list (AUDIT3 §3) in the shapes the cards use. */
function fromUnified(items: OpenBuyerRequestItem[], myId?: string): { requests: BuyerRequest[]; rfqs: Rfq[] } {
  const requests: BuyerRequest[] = [];
  const rfqs: Rfq[] = [];
  for (const i of items) {
    const buyer = { name: i.buyerFirstName || null };
    if (i.kind === "REQUEST") {
      requests.push({
        id: i.id,
        variety: i.variety,
        quantity: i.kg,
        fulfilled: Math.max(0, i.kg - i.remainingKg),
        qualityGrade: i.grade,
        pricePerUnit: i.targetPricePerKg,
        deadline: i.neededBy,
        deliveryLocation: i.deliveryPlace,
        deliveryRegion: i.county,
        status: "OPEN",
        buyer,
        isRecurring: i.isRecurring,
        offers: i.myResponse ? [{ id: i.myResponse.id, farmerId: myId ?? "me", quantity: i.myResponse.kg, pricePerKg: i.myResponse.pricePerKg, status: i.myResponse.status }] : [],
      } as BuyerRequest);
    } else {
      rfqs.push({
        id: i.id,
        rfqNumber: i.number ?? null,
        status: "PUBLISHED",
        isOpen: true,
        variety: i.variety,
        qualityGrade: i.grade,
        quantityKg: i.kg,
        awardedKg: Math.max(0, i.kg - i.remainingKg),
        neededBy: i.neededBy,
        closesAt: i.closesAt,
        county: i.county,
        deliveryPlace: i.deliveryPlace,
        targetPricePerKg: i.targetPricePerKg,
        documentCount: i.documentCount,
        isRecurring: i.isRecurring,
        buyer: { id: "", profile: { firstName: i.buyerFirstName ?? null } },
        myQuote: i.myResponse
          ? { id: i.myResponse.id, rfqId: i.id, status: String(i.myResponse.status).toUpperCase(), pricePerKg: i.myResponse.pricePerKg, quantityKg: i.myResponse.kg }
          : null,
        createdAt: i.myResponse?.submittedAt ?? i.neededBy ?? "",
      });
    }
  }
  return { requests, rfqs };
}

/**
 * Both lists for the screen: one matched call on the audit-3 backend, else the
 * two older lists in parallel.
 */
export function useBuyersLooking(myId?: string, all = false) {
  return useLoad(async (signal) => {
    const unified = await getOpenBuyerRequestsAll(signal, all);
    if (unified) return { ...fromUnified(unified, myId), matched: true };
    const [requests, rfqs] = await Promise.all([
      getOpenBuyerRequests(signal),
      // RFQs are optional: an older backend or a failure must not hide the bulk requests.
      getFarmerRfqs(signal).catch(() => [] as Rfq[]),
    ]);
    return { requests, rfqs, matched: false };
  }, [myId, all]);
}


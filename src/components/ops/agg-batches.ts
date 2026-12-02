/**
 * Batches of one variety at the centre, for releasing and setting aside stock:
 * GET /aggregation/batches (reserved / available per batch) with a fallback to
 * the inventory list on an older server. Sorted oldest first (FIFO).
 */
import { aggParityApi, toInventoryRow, type AgeBandCode, type Reservation } from "@/services/aggParityApi";
import { aggApi, num, personName, type InventoryBatch } from "@/services/opsApi";
import { useLoad } from "@/components/ops/kit";

export interface PickBatch {
  inventoryId: string;
  batchId: string;
  variety: string;
  grade: string | null;
  quantity: number;
  /** Free for anyone (quantity − all reservations). */
  available: number;
  /** Set aside for THIS order on this batch (usable by this order). */
  reservedForOrder: number;
  stockInDate: string;
  ageDays: number;
  ageBand: AgeBandCode;
  farmerName: string;
}

const sameVariety = (a: string, b: string) => {
  const n = (v: string) => {
    const u = String(v ?? "").trim().toUpperCase();
    return u === "KAKAMEGA" ? "SPK004" : u;
  };
  return n(a) === n(b);
};

export function useVarietyBatches(centerId: string, variety: string, reservations: Reservation[] = []) {
  const state = useLoad(
    async () => {
      const rows = await aggParityApi.batches({ centerId, variety, limit: 100 });
      if (rows) {
        return rows.map(
          (b): Omit<PickBatch, "reservedForOrder"> => ({
            inventoryId: b.id,
            batchId: b.batchId,
            variety: b.variety,
            grade: b.qualityGrade ?? null,
            quantity: num(b.quantity),
            available: num(b.availableQuantity),
            stockInDate: b.stockInDate,
            ageDays: b.ageDays,
            ageBand: b.ageBand,
            farmerName: b.farmerName ?? "",
          }),
        );
      }
      const inv: InventoryBatch[] = await aggApi.inventory(centerId);
      return inv.map((raw) => {
        const b = toInventoryRow(raw);
        return {
          inventoryId: b.id,
          batchId: b.batchId,
          variety: b.variety,
          grade: b.qualityGrade ?? null,
          quantity: num(b.quantity),
          available: b.availableQuantity,
          stockInDate: b.stockInDate,
          ageDays: b.ageDays,
          ageBand: b.ageBand,
          farmerName: personName(b.farmer, b.farmerName ?? ""),
        };
      });
    },
    [centerId, variety],
    !!centerId,
  );
  const mine = new Map<string, number>();
  for (const r of reservations) {
    if (r.status && r.status !== "ACTIVE") continue;
    mine.set(r.batchId, (mine.get(r.batchId) ?? 0) + num(r.quantity));
  }
  const batches: PickBatch[] = (state.data ?? [])
    .filter((b) => sameVariety(b.variety, variety))
    .map((b) => ({ ...b, reservedForOrder: mine.get(b.batchId) ?? 0 }))
    .filter((b) => b.quantity > 0)
    .sort((a, b) => new Date(a.stockInDate).getTime() - new Date(b.stockInDate).getTime());
  return { ...state, batches };
}

/** Grade letter or null (UNGRADED / empty → null). */
export function gradeLetter(g: string | null | undefined): "A" | "B" | "C" | null {
  const u = String(g ?? "").trim().toUpperCase();
  return u === "A" || u === "B" || u === "C" ? u : null;
}

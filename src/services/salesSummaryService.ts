/**
 * "My sales" (farmer) and "Spending" (buyer): the `summary` block of
 * GET /analytics/farmer and /analytics/buyer (PARITY_CONTRACT_MARKETPLACE §11).
 * Resolves null when the running backend does not send the summary yet.
 */
import { apiGet } from "@/lib/api-client";

export interface MonthTotals {
  kg: number;
  amount: number;
  orders: number;
}

export interface SalesSummary {
  thisMonth: MonthTotals;
  lastMonth: MonthTotals;
  byVariety: Array<{ variety: string; kg: number; amount: number }>;
  /** Last 6 months, oldest first ("YYYY-MM"). */
  months: Array<{ month: string } & MonthTotals>;
}

const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};
const totals = (v: unknown): MonthTotals => {
  const o = (v ?? {}) as Record<string, unknown>;
  return { kg: num(o.kg), amount: num(o.amount), orders: num(o.orders) };
};

export async function getSalesSummary(role: "farmer" | "buyer", signal?: AbortSignal): Promise<SalesSummary | null> {
  const raw = await apiGet<Record<string, unknown>>(`/analytics/${role}`, undefined, { signal });
  const s = (raw?.summary ?? null) as Record<string, unknown> | null;
  if (!s || typeof s !== "object") return null;
  const months = (Array.isArray(s.months) ? s.months : [])
    .map((m) => ({ month: String((m as Record<string, unknown>).month ?? ""), ...totals(m) }))
    .filter((m) => /^\d{4}-\d{2}$/.test(m.month))
    .sort((a, b) => a.month.localeCompare(b.month));
  return {
    thisMonth: totals(s.thisMonth),
    lastMonth: totals(s.lastMonth),
    byVariety: (Array.isArray(s.byVariety) ? s.byVariety : [])
      .map((v) => ({ variety: String((v as Record<string, unknown>).variety ?? ""), kg: num((v as Record<string, unknown>).kg), amount: num((v as Record<string, unknown>).amount) }))
      .sort((a, b) => b.amount - a.amount),
    months,
  };
}

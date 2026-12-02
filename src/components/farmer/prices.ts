/** Helpers for honest "Today's prices" (AUDIT3 §2) and the >25% price warning. */
import { useT } from "@/i18n";
import type { TodayPrice } from "@/services/farmerService";
import "@/i18n/ns/farmer";

/** The single number to compare against: the median (new API) or the old average. */
export const priceOf = (p: Pick<TodayPrice, "pricePerKg" | "avgPricePerKg">): number | null => {
  const v = p.pricePerKg ?? p.avgPricePerKg;
  return typeof v === "number" && v > 0 ? v : null;
};

/** "Based on 12 sales" / "Based on 4 farmers' prices" (older API: no source → listings). */
export function useBasisText() {
  const t = useT();
  return (p: TodayPrice) =>
    p.source === "SALES"
      ? t("farmer.a3.prices.basisSales", { count: p.sampleSize ?? p.listings })
      : t("farmer.a3.prices.basisListings", { count: p.sellers ?? p.sampleSize ?? p.listings });
}


/** How far `price` is from the usual price, when more than 25% (audit 3: warn the farmer like the lead farmer is warned). */
export function priceGap(price: number | null | undefined, usual: number | null | undefined): { dir: "high" | "low"; percent: number } | null {
  if (!price || !usual || usual <= 0) return null;
  const ratio = (price - usual) / usual;
  if (Math.abs(ratio) <= 0.25) return null;
  return { dir: ratio > 0 ? "high" : "low", percent: Math.round(Math.abs(ratio) * 100) };
}

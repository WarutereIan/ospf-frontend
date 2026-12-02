/**
 * "Today's prices" (audit round 3, P1): honest prices. Each row shows the
 * middle price of real sales (or approved listings) in the last 30 days, the
 * range and how many it is based on. With too little data it says "Not enough
 * sales yet" instead of turning one listing into "the price" (AUDIT3 §2).
 */
import { Money } from "@/components/ui/money";
import { useFormat, useT } from "@/i18n";
import type { TodayPrice } from "@/services/farmerService";
import { useVarietyLabel } from "./farmer-utils";
import { priceOf, useBasisText } from "./prices";
import "@/i18n/ns/farmer";

export function PriceRange({ p }: { p: TodayPrice }) {
  const t = useT();
  const f = useFormat();
  if (p.minPricePerKg == null || p.maxPricePerKg == null || p.minPricePerKg === p.maxPricePerKg) return null;
  return <>{t("farmer.a3.prices.range", { min: f.money(p.minPricePerKg), max: f.money(p.maxPricePerKg) })}</>;
}

export function TodaysPrices({ prices }: { prices: TodayPrice[] }) {
  const t = useT();
  const variety = useVarietyLabel();
  const basis = useBasisText();
  const rows = prices.filter((p) => priceOf(p) != null && p.reason !== "NOT_ENOUGH_DATA");
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      {rows.length > 0 ? (
        <ul className="divide-y divide-border">
          {rows.map((p) => (
            <li key={`${p.variety}-${p.grade}`} className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2">
              <span className="min-w-0">
                <span className="block text-base font-semibold">{t("farmer.home.priceRow", { variety: p.label || variety(p.variety), grade: p.grade })}</span>
                <span className="block text-sm text-muted-foreground">
                  <PriceRange p={p} />
                  {p.minPricePerKg != null && p.maxPricePerKg != null && p.minPricePerKg !== p.maxPricePerKg ? " · " : ""}
                  {basis(p)}
                </span>
              </span>
              <Money amount={priceOf(p)} perKg size="md" className="ml-auto min-w-0 text-right wrap-anywhere" />
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 py-4 text-base text-muted-foreground">{t("farmer.a3.prices.notEnough")}</p>
      )}
      <p className="border-t border-border px-4 py-2 text-sm text-muted-foreground">
        {rows.some((p) => p.source === "LISTINGS") ? t("farmer.a3.prices.noteListings") : t("farmer.a3.prices.note")}
      </p>
    </div>
  );
}

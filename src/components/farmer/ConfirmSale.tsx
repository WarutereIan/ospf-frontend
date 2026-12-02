/**
 * Stock-in produce waiting for the farmer (product decision 1, AUDIT3 §1).
 * A delivery weighed at the centre is NOT put on sale by itself: the farmer is
 * asked "Sell at KSh X?" [Yes, sell] [Change price], or can keep it at the centre.
 * Used on Home (needs-action card), in My produce, and from the SMS / in-app
 * link `/dashboard/farmer/sell?confirm=<listingId>`.
 */
import { useEffect, useRef, useState } from "react";
import { IconBuildingWarehouse, IconInfoCircle, IconLoader2 } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Money } from "@/components/ui/money";
import { Sheet } from "@/components/ui/sheet";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { useFormat, useT } from "@/i18n";
import { showError, showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { cn } from "@/lib/utils";
import { focusFirstError } from "@/lib/focus-first-error";
import { isUngraded } from "@/lib/grade";
import { getImageFullUrl } from "@/services/uploadService";
import { confirmStockSale, keepAtCentre } from "@/services/farmerService";
import { actionError, markFarmerActionDone, parsePositive, useGradeText, useVarietyLabel } from "./farmer-utils";
import { priceGap } from "./prices";
import "@/i18n/ns/farmer";

export interface StockSale {
  listingId: string;
  variety: string;
  grade?: string | null;
  kg: number;
  centre: string | null;
  suggestedPricePerKg: number | null;
  priceRange?: { min: number; max: number } | null;
  priceSampleSize?: number;
  photos?: string[];
}

/** The question in one sentence: "Your 50 kg Kabode is at Kangundo centre." */
function useStockSaleText() {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  return (s: StockSale) =>
    s.centre
      ? t("farmer.a3.confirm.atCentre", { kg: f.kg(s.kg), variety: variety(s.variety), centre: s.centre })
      : t("farmer.a3.confirm.atCentreUnknown", { kg: f.kg(s.kg), variety: variety(s.variety) });
}

function PriceBasis({ sale }: { sale: StockSale }) {
  const t = useT();
  const f = useFormat();
  if (sale.suggestedPricePerKg == null) return <>{t("farmer.a3.prices.notEnoughShort")}</>;
  if (sale.priceRange && sale.priceRange.min !== sale.priceRange.max) {
    return (
      <>
        {t("farmer.a3.confirm.basisRange", {
          min: f.money(sale.priceRange.min),
          max: f.money(sale.priceRange.max),
          count: sale.priceSampleSize ?? 0,
        })}
      </>
    );
  }
  return <>{t("farmer.a3.confirm.basis")}</>;
}

/** "Yes, sell" / "Change price" / "Keep it at the centre" — shared by the Home card and My produce. */
export function StockSaleActions({ sale, onDone, compact = false }: { sale: StockSale; onDone: () => void; compact?: boolean }) {
  const t = useT();
  const f = useFormat();
  const { role } = useAuth();
  const [busy, setBusy] = useState<"sell" | "keep" | null>(null);
  const [pricing, setPricing] = useState(false);
  const [keeping, setKeeping] = useState(false);
  const sentMsg = role === "lead_farmer" ? t("farmer.a3.confirm.sentLead") : t("farmer.a3.confirm.sent");

  const sell = async () => {
    setBusy("sell");
    try {
      await confirmStockSale(sale.listingId);
      showSuccess(sentMsg);
      announce(sentMsg);
      markFarmerActionDone();
      onDone();
    } catch (e) {
      showError(actionError(t, e, "farmer.a3.confirm.failed"));
    } finally {
      setBusy(null);
    }
  };
  const keep = async () => {
    setBusy("keep");
    try {
      await keepAtCentre(sale.listingId);
      showSuccess(t("farmer.a3.confirm.kept"));
      announce(t("farmer.a3.confirm.kept"));
      onDone();
    } catch (e) {
      showError(actionError(t, e, "farmer.a3.confirm.failed"));
    } finally {
      setBusy(null);
      setKeeping(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className={cn("flex flex-col gap-2", !compact && "sm:flex-row")}>
        {sale.suggestedPricePerKg != null ? (
          <>
            <Button size="lg" variant="success" className="w-full sm:flex-1" disabled={!!busy} onClick={sell}>
              {busy === "sell" && <IconLoader2 aria-hidden="true" className="animate-spin" />}
              {t("farmer.a3.confirm.yesSell", { price: f.pricePerKg(sale.suggestedPricePerKg) })}
            </Button>
            <Button size="lg" variant="outline" className="w-full sm:flex-1" disabled={!!busy} onClick={() => setPricing(true)}>
              {t("farmer.sell.changePrice")}
            </Button>
          </>
        ) : (
          <Button size="lg" className="w-full" disabled={!!busy} onClick={() => setPricing(true)}>
            {t("farmer.a3.confirm.setPrice")}
          </Button>
        )}
      </div>
      {keeping ? (
        <div className="flex flex-col gap-2 rounded-lg bg-muted p-3">
          <p className="text-base">{t("farmer.a3.confirm.keepBody")}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button variant="outline" className="w-full sm:flex-1" disabled={!!busy} onClick={keep}>
              {busy === "keep" && <IconLoader2 aria-hidden="true" className="animate-spin" />}
              {t("farmer.a3.confirm.keepConfirm")}
            </Button>
            <Button variant="ghost" className="w-full sm:flex-1" disabled={!!busy} onClick={() => setKeeping(false)}>
              {t("farmer.a3.confirm.keepCancel")}
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="ghost" className="w-full sm:w-auto sm:self-start" disabled={!!busy} onClick={() => setKeeping(true)}>
          {t("farmer.a3.confirm.keep")}
        </Button>
      )}
      {pricing && <StockSalePriceSheet sale={sale} onClose={() => setPricing(false)} onDone={onDone} />}
    </div>
  );
}

/** Home needs-action card. */
export function StockSaleCard({ sale, onDone }: { sale: StockSale; onDone: () => void }) {
  const t = useT();
  const f = useFormat();
  const gradeText = useGradeText();
  const text = useStockSaleText();
  const photo = sale.photos?.[0];
  return (
    <div className="flex flex-col gap-3 rounded-xl border-2 border-warning bg-card p-4">
      <div className="flex flex-wrap items-start gap-3">
        {photo ? (
          <img src={getImageFullUrl(photo)} alt={t("farmer.a3.confirm.photoAlt")} className="size-16 shrink-0 rounded-lg object-cover" loading="lazy" />
        ) : (
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-warning-tint">
            <IconBuildingWarehouse aria-hidden="true" className="size-6 text-warning" />
          </span>
        )}
        <div className="min-w-[min(10rem,100%)] flex-1 break-words">
          <h3 className="text-lg leading-snug font-bold">{text(sale)}</h3>
          {sale.grade && !isUngraded(sale.grade) && <p className="text-base text-muted-foreground">{gradeText(sale.grade)}</p>}
        </div>
      </div>
      {sale.suggestedPricePerKg != null ? (
        <div>
          <p className="text-lg font-bold">
            {t("farmer.a3.confirm.question", { price: f.pricePerKg(sale.suggestedPricePerKg) })}
          </p>
          <p className="text-base text-muted-foreground">
            <PriceBasis sale={sale} />
          </p>
          <p className="mt-1 text-base">
            <span className="text-muted-foreground">{t("farmer.a3.confirm.youGet")} </span>
            <Money amount={Math.round(sale.suggestedPricePerKg * sale.kg * 100) / 100} size="sm" />
          </p>
        </div>
      ) : (
        <p className="text-base">{t("farmer.a3.confirm.noPrice")}</p>
      )}
      <StockSaleActions sale={sale} onDone={onDone} />
    </div>
  );
}

/** Change (or set) the price, then send it for checking. Warns when >25% from the usual price. */
export function StockSalePriceSheet({ sale, onClose, onDone }: { sale: StockSale; onClose: () => void; onDone: () => void }) {
  const t = useT();
  const f = useFormat();
  const { role } = useAuth();
  const text = useStockSaleText();
  const formRef = useRef<HTMLFormElement>(null);
  const [price, setPrice] = useState(sale.suggestedPricePerKg ? String(sale.suggestedPricePerKg) : "");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setError(null), [price]);
  const priceNum = parsePositive(price);
  const gap = priceGap(priceNum, sale.suggestedPricePerKg);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!priceNum) {
      focusFirstError(formRef.current);
      return;
    }
    setBusy(true);
    try {
      await confirmStockSale(sale.listingId, priceNum);
      const msg = role === "lead_farmer" ? t("farmer.a3.confirm.sentLead") : t("farmer.a3.confirm.sent");
      showSuccess(msg);
      announce(msg);
      markFarmerActionDone();
      onDone();
      onClose();
    } catch (err) {
      setError(actionError(t, err, "farmer.a3.confirm.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onOpenChange={(o) => !o && !busy && onClose()} title={t("farmer.a3.confirm.sheetTitle")}>
      <form ref={formRef} onSubmit={save} noValidate className="flex flex-col gap-4 p-4">
        <p className="text-base">{text(sale)}</p>
        <Field>
          <FieldLabel>{t("farmer.editPrice.label")}</FieldLabel>
          <Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className="text-xl" />
          <FieldDescription>
            {sale.suggestedPricePerKg != null ? t("farmer.a3.prices.average", { price: f.pricePerKg(sale.suggestedPricePerKg) }) : t("farmer.a3.prices.notEnoughShort")}
          </FieldDescription>
          {tried && !priceNum && <FieldError>{t("farmer.common.numberRequired")}</FieldError>}
        </Field>
        {gap && sale.suggestedPricePerKg != null && (
          <p role="status" className="rounded-lg bg-warning-tint px-3 py-2 text-base text-warning-ink">
            {t(gap.dir === "high" ? "farmer.a3.prices.warnHigh" : "farmer.a3.prices.warnLow", {
              percent: gap.percent,
              price: f.pricePerKg(sale.suggestedPricePerKg),
            })}
          </p>
        )}
        {priceNum && (
          <p className="text-base">
            <span className="text-muted-foreground">{t("farmer.a3.confirm.youGet")} </span>
            <Money amount={Math.round(priceNum * sale.kg * 100) / 100} size="sm" />
          </p>
        )}
        <p className="flex items-start gap-2 text-base text-muted-foreground">
          <IconInfoCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-info" />
          {role === "lead_farmer" ? t("farmer.a3.confirm.checkNoteLead") : t("farmer.a3.confirm.checkNote")}
        </p>
        <div role="alert" aria-live="assertive">
          {error && <p className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">{error}</p>}
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy && <IconLoader2 aria-hidden="true" className="animate-spin" />}
          {priceNum ? t("farmer.a3.confirm.sellAt", { price: f.pricePerKg(priceNum) }) : t("farmer.a3.confirm.sell")}
        </Button>
      </form>
    </Sheet>
  );
}

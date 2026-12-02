/* eslint-disable react-refresh/only-export-components -- small shared helpers for the buyer screens */
import { isUngraded } from "@/lib/grade";
import { useCallback } from "react";
import { IconCheck, IconStar, IconStarFilled } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { useFormat, useT, type TranslationKey } from "@/i18n";
import { StatusChip } from "@/components/ui/status-chip";
import { isApiError } from "@/lib/api-client";
import { isNetworkFailure } from "@/components/ui/error-state";
import { serverErrorText } from "@/lib/server-errors";
import { STAGE_TONE, completedSteps, firstName, gradeLetter, type BuyerStage } from "./stage";
import { useVarietyName } from "@/lib/labels";
import "@/i18n/ns/buyer";

/** Labels for codes the API returns (variety, grade, product type, stage). */
export function useBuyerLabels() {
  const t = useT();
  const varietyName = useVarietyName();
  const variety = useCallback((code: string | null | undefined) => varietyName(code || "OTHER"), [varietyName]);
  const grade = useCallback(
    (g: string | null | undefined) => {
      if (isUngraded(g)) return t("common.grade.ungraded");
      const letter = gradeLetter(g);
      return letter ? t("buyer.grade", { grade: letter }) : "";
    },
    [t],
  );
  const productType = useCallback(
    (code: string | null | undefined) => {
      const c = String(code ?? "").trim().toUpperCase();
      return t.dynamic(`buyer.productTypes.${c}`, undefined, t("buyer.productTypes.OFSP"));
    },
    [t],
  );
  const stage = useCallback(
    (s: BuyerStage, farmerName?: string | null) =>
      t.dynamic(`buyer.stage.${s}`, { farmer: firstName(farmerName) || t("buyer.stage.theFarmer") }),
    [t],
  );
  return { variety, grade, productType, stage };
}

export function StageChip({ stage, farmerName, className }: { stage: BuyerStage; farmerName?: string | null; className?: string }) {
  const labels = useBuyerLabels();
  return <StatusChip tone={STAGE_TONE[stage]} label={labels.stage(stage, farmerName)} className={className} />;
}

/** Accepted → Paid → Ready at centre / On the way → Received. Hidden for stopped orders. */
export function StepProgress({ stage, delivery }: { stage: BuyerStage; delivery: boolean }) {
  const t = useT();
  const done = completedSteps(stage);
  if (done === null) return null;
  const labels: string[] = [
    t("buyer.steps.accepted"),
    t("buyer.steps.paid"),
    delivery ? t("buyer.steps.onTheWay") : t("buyer.steps.readyAtCentre"),
    t("buyer.steps.received"),
  ];
  return (
    <ol aria-label={t("buyer.steps.label")} className="grid grid-cols-4 gap-1">
      {labels.map((label, i) => {
        const isDone = i < done;
        const isNow = i === done;
        const sr = isDone ? t("buyer.steps.stepDone", { label }) : isNow ? t("buyer.steps.stepNow", { label }) : t("buyer.steps.stepLater", { label });
        return (
          <li key={label} className="flex min-w-0 flex-col items-center gap-1 text-center" aria-current={isNow ? "step" : undefined}>
            <span className="sr-only">{sr}</span>
            <span
              aria-hidden="true"
              className={cn(
                "flex h-2 w-full rounded-full",
                // The current step is outlined, not filled: it has not happened yet.
                isDone ? "bg-success" : isNow ? "border-2 border-primary bg-card" : "bg-border",
              )}
            />
            <span
              aria-hidden="true"
              className={cn(
                "text-sm leading-tight wrap-anywhere hyphens-auto",
                isDone ? "font-semibold text-success-ink" : isNow ? "font-semibold text-foreground" : "text-muted-foreground",
              )}
            >
              {isDone && <IconCheck className="mr-0.5 inline size-4 align-[-3px]" stroke={2.5} />}
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * A plain message for a failed request. Backend messages are English and may
 * carry internal words, so the screen's own message is used, except for
 * network failures and rate limits.
 */
export function errorText(t: ReturnType<typeof useT>, error: unknown, fallback: TranslationKey): string {
  if (isNetworkFailure(error)) return t("common.errors.network");
  if (isApiError(error) && error.status === 429) return t("auth.errors.tooMany");
  return serverErrorText(t, error) ?? t(fallback);
}

/** Star picker: five 48 px radio buttons. */
export function StarPicker({ value, onChange, labelledBy }: { value: number; onChange: (v: number) => void; labelledBy: string }) {
  const t = useT();
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => {
        const active = n <= value;
        const Icon = active ? IconStarFilled : IconStar;
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={t("buyer.rate.star", { count: n })}
            onClick={() => onChange(n)}
            className="flex size-12 items-center justify-center rounded-lg hover:bg-muted"
          >
            <Icon aria-hidden="true" className={cn("size-8", active ? "text-primary" : "text-muted-foreground")} />
          </button>
        );
      })}
    </div>
  );
}

/** A label/value row used in summaries. */
export function Fact({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-0.5", className)}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-base font-semibold break-words text-foreground">{children}</dd>
    </div>
  );
}

/**
 * The picked date in words under a native date input ("Tue, 3 Dec 2026"), because
 * phones show the browser's own format (mm/dd/yyyy) in the box (audit round 3).
 */
export function DateWords({ value }: { value: string }) {
  const t = useT();
  const f = useFormat();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  return <p className="text-sm font-semibold text-foreground">{t("buyer.a3.dateChosen", { date: f.date(`${value}T12:00:00+03:00`, true) })}</p>;
}

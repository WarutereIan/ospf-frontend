import { IconCheck } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { useFormat, useT } from "@/i18n";
import { FARMER_STEPS, farmerOrderStep, normalizeStatus, type FarmerStep } from "@/lib/status";

/** Statuses that finish each farmer step, used to date the step from statusHistory. */
const STEP_STATUSES: Record<FarmerStep, string[]> = {
  accepted: ["ORDER_ACCEPTED"],
  paid: ["READY_TO_PROCESS"], // the farmer confirmed the money arrived
  collected: ["COLLECTED", "RELEASED", "OUT_FOR_DELIVERY", "DELIVERED", "IN_TRANSIT", "AT_AGGREGATION"],
  done: ["COMPLETED"],
};

interface Props {
  status: string;
  history?: Array<{ status: string; timestamp: string }> | null;
  /** When the farmer confirmed the payment (payment.farmerConfirmedAt). */
  paidAt?: string | null;
  className?: string;
}

/**
 * The farmer's 4-step progress: Accepted → Paid → Collected → Done.
 * Dates come only from the order's real status history; steps that did not
 * happen show no date (nothing is invented).
 */
export function OrderProgress({ status, history, paidAt, className }: Props) {
  const t = useT();
  const f = useFormat();
  const step = farmerOrderStep(status);
  if (step.state === "cancelled" || step.state === "problem") return null;

  const dateOf = (s: FarmerStep): string | null => {
    if (s === "paid" && paidAt) return paidAt;
    const wanted = STEP_STATUSES[s];
    const hit = (history ?? []).find((h) => wanted.includes(normalizeStatus(h.status)));
    return hit?.timestamp ?? null;
  };

  const currentIndex = step.current ? FARMER_STEPS.indexOf(step.current) : FARMER_STEPS.length;
  const currentLabel = step.current ? t(`status.farmerSteps.${step.current}`) : t("status.farmerSteps.done");

  return (
    <div className={className}>
      <p className="sr-only">
        {t("status.farmerSteps.stepOf", {
          current: Math.min(currentIndex + 1, FARMER_STEPS.length),
          total: FARMER_STEPS.length,
          label: currentLabel,
        })}
      </p>
      <ol aria-label={t("status.farmerSteps.progressLabel")} className="grid grid-cols-4 gap-1">
        {FARMER_STEPS.map((s, i) => {
          const done = i < step.completed;
          const current = i === currentIndex;
          const date = done ? dateOf(s) : null;
          return (
            <li key={s} aria-current={current ? "step" : undefined} className="flex min-w-0 flex-col items-center gap-1 text-center">
              <div className="flex w-full items-center">
                <span className={cn("h-1 flex-1 rounded-full", i === 0 ? "invisible" : done || current ? "bg-success" : "bg-border")} />
                <span
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold",
                    done && "border-success bg-success text-success-foreground",
                    current && "border-warning bg-warning-tint text-warning-ink",
                    !done && !current && "border-border bg-card text-muted-foreground",
                  )}
                >
                  {done ? <IconCheck aria-hidden="true" className="size-5" stroke={3} /> : i + 1}
                </span>
                <span className={cn("h-1 flex-1 rounded-full", i === FARMER_STEPS.length - 1 ? "invisible" : done ? "bg-success" : "bg-border")} />
              </div>
              <span className={cn("text-sm leading-tight", done || current ? "font-semibold text-foreground" : "text-muted-foreground")}>
                {t(`status.farmerSteps.${s}`)}
              </span>
              {date && <span className="text-sm leading-tight text-muted-foreground">{f.date(date)}</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/**
 * One money definition on every screen (audit round 3, P1 "money totals disagree"):
 * "confirmed" (the farmer said the money arrived, this month) next to "waiting
 * for you / the farmer to confirm" (the buyer says they paid). Farmer Home,
 * My sales and the buyer's Spending all use this block.
 */
import { IconCircleCheck, IconHourglass } from "@tabler/icons-react";
import { Money } from "@/components/ui/money";
import { cn } from "@/lib/utils";

export function MoneyStatus({
  confirmed,
  waiting,
  confirmedLabel,
  waitingLabel,
  waitingSub,
  className,
}: {
  confirmed: number;
  waiting: number;
  confirmedLabel: string;
  waitingLabel: string;
  /** e.g. "1 payment" — shown under the waiting amount. */
  waitingSub?: string | null;
  className?: string;
}) {
  return (
    <dl className={cn("grid gap-3 sm:grid-cols-2", className)}>
      <div className="flex min-w-0 flex-col gap-1 rounded-xl border border-border bg-card p-4">
        <dt className="flex items-center gap-2 text-base font-semibold text-success-ink">
          <IconCircleCheck aria-hidden="true" className="size-5 shrink-0 text-success" />
          <span className="min-w-0 wrap-anywhere">{confirmedLabel}</span>
        </dt>
        <dd>
          <Money amount={confirmed} size="lg" className="wrap-anywhere" />
        </dd>
      </div>
      <div className={cn("flex min-w-0 flex-col gap-1 rounded-xl border bg-card p-4", waiting > 0 ? "border-warning" : "border-border")}>
        <dt className="flex items-center gap-2 text-base font-semibold text-warning-ink">
          <IconHourglass aria-hidden="true" className="size-5 shrink-0 text-warning" />
          <span className="min-w-0 wrap-anywhere">{waitingLabel}</span>
        </dt>
        <dd>
          <Money amount={waiting} size="lg" className="wrap-anywhere" />
          {waitingSub && <span className="block text-sm text-muted-foreground">{waitingSub}</span>}
        </dd>
      </div>
    </dl>
  );
}

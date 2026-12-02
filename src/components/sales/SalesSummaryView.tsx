/**
 * "My sales" / "Spending": this month vs last month (stat tiles with a delta),
 * the last 6 months as simple columns (one series, value on the current and
 * the biggest month, every value on hover/focus and in the table view), and a
 * ranked "by variety" list. Labels come from the role's own namespace.
 */
import { useId, useMemo, useState } from "react";
import { IconArrowDownRight, IconArrowUpRight, IconMinus } from "@tabler/icons-react";
import { useFormat } from "@/i18n";
import { cn } from "@/lib/utils";
import type { SalesSummary } from "@/services/salesSummaryService";

export interface SalesSummaryLabels {
  thisMonth: string;
  lastMonth: string;
  amountLabel: string;
  kgLabel: string;
  ordersLabel: (n: number) => string;
  vsLastMonth: (delta: string) => string;
  sameAsLast: string;
  noLastMonth: string;
  monthsTitle: string;
  monthsCaption: string;
  showTable: string;
  monthCol: string;
  byVarietyTitle: string;
  byVarietyEmpty: string;
  measureLabel: string;
  measureMoney: string;
  measureKg: string;
  variety: (code: string) => string;
  /** "up" counts as good for sales; for spending neither direction is good or bad. */
  upIsGood: boolean;
}

type Measure = "amount" | "kg";

function monthName(ym: string, lang: "en" | "sw", long = false): string {
  const d = new Date(`${ym}-15T12:00:00+03:00`);
  return new Intl.DateTimeFormat(lang === "sw" ? "sw-KE" : "en-KE", { month: long ? "long" : "short", year: long ? "numeric" : undefined, timeZone: "Africa/Nairobi" }).format(d);
}

function StatTile({ label, value, sub, delta }: { label: string; value: string; sub: string; delta?: { text: string; tone: "up" | "down" | "flat"; good: boolean | null } }) {
  const DeltaIcon = delta?.tone === "up" ? IconArrowUpRight : delta?.tone === "down" ? IconArrowDownRight : IconMinus;
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-xl border border-border bg-card p-4">
      <p className="text-base text-muted-foreground">{label}</p>
      <p className="text-2xl font-bold break-words">{value}</p>
      <p className="text-base">{sub}</p>
      {delta && (
        <p className={cn("flex items-center gap-1 text-sm font-semibold", delta.good === true ? "text-success-ink" : delta.good === false ? "text-warning-ink" : "text-muted-foreground")}>
          <DeltaIcon aria-hidden="true" className="size-4 shrink-0" />
          {delta.text}
        </p>
      )}
    </div>
  );
}

export function SalesSummaryView({ summary, labels }: { summary: SalesSummary; labels: SalesSummaryLabels }) {
  const f = useFormat();
  const id = useId();
  const [measure, setMeasure] = useState<Measure>("amount");
  const [hover, setHover] = useState<string | null>(null);
  const fmt = (v: number) => (measure === "amount" ? f.money(v) : f.kg(v));

  const { thisMonth: now, lastMonth: last } = summary;
  const delta = (() => {
    if (!(last.amount > 0)) return { text: labels.noLastMonth, tone: "flat" as const, good: null };
    const pct = Math.round(((now.amount - last.amount) / last.amount) * 100);
    if (pct === 0) return { text: labels.sameAsLast, tone: "flat" as const, good: null };
    const sign = pct > 0 ? "+" : "−";
    return { text: labels.vsLastMonth(`${sign}${Math.abs(pct)}%`), tone: pct > 0 ? ("up" as const) : ("down" as const), good: labels.upIsGood ? pct > 0 : null };
  })();

  const months = summary.months;
  const max = Math.max(0, ...months.map((m) => m[measure]));
  // Clean axis top: a round step (1, 1.5, 2, 2.5, 3, 4, 5, 6, 8) × a power of ten.
  const top = useMemo(() => {
    if (!(max > 0)) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(max)));
    return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((s) => s * p).find((v) => v >= max) ?? max;
  }, [max]);
  const maxMonth = months.reduce<string | null>((best, m) => (best === null || m[measure] > (months.find((x) => x.month === best)?.[measure] ?? 0) ? m.month : best), null);
  const current = months[months.length - 1]?.month ?? null;
  const labelled = new Set([current, maxMonth].filter((m): m is string => !!m && (months.find((x) => x.month === m)?.[measure] ?? 0) > 0));
  const varietyTotal = summary.byVariety.reduce((s, v) => s + v[measure], 0);
  const varieties = [...summary.byVariety].sort((a, b) => b[measure] - a[measure]);
  const varietyMax = Math.max(0, ...varieties.map((v) => v[measure]));

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StatTile label={labels.thisMonth} value={f.money(now.amount)} sub={`${f.kg(now.kg)} · ${labels.ordersLabel(now.orders)}`} delta={delta} />
        <StatTile label={labels.lastMonth} value={f.money(last.amount)} sub={`${f.kg(last.kg)} · ${labels.ordersLabel(last.orders)}`} />
      </div>

      <div role="group" aria-label={labels.measureLabel} className="flex flex-wrap gap-2">
        {(["amount", "kg"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={measure === m}
            onClick={() => setMeasure(m)}
            className={cn(
              "min-h-12 rounded-full border px-4 text-base font-semibold",
              measure === m ? "border-primary bg-primary text-primary-foreground" : "border-input/60 bg-card hover:bg-accent",
            )}
          >
            {m === "amount" ? labels.measureMoney : labels.measureKg}
          </button>
        ))}
      </div>

      <section aria-labelledby={`${id}-months`} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
        <div>
          <h2 id={`${id}-months`} className="text-xl font-bold">
            {labels.monthsTitle}
          </h2>
          <p className="text-sm text-muted-foreground">{labels.monthsCaption}</p>
        </div>
        {/* Columns: one series, no legend (the title names it). Each column is a focusable hit target with its value. */}
        <div className="relative pt-7">
          <div className="pointer-events-none absolute inset-x-0 top-7 flex justify-between text-sm text-muted-foreground tabular-nums" aria-hidden="true">
            <span className="-translate-y-full bg-card pr-1">{fmt(top)}</span>
          </div>
          <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-7 border-t border-border/60" />
          <ul className="relative flex h-44 items-end justify-around gap-1 border-b border-border" aria-label={labels.monthsTitle}>
            {months.map((m, i) => {
              const v = m[measure];
              const edge = i === 0 ? "left-0" : i === months.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2";
              const h = top > 0 ? Math.max(v > 0 ? 2 : 0, (v / top) * 100) : 0;
              const isCurrent = m.month === current;
              const active = hover === m.month;
              const text = `${monthName(m.month, f.lang, true)}: ${fmt(v)}`;
              return (
                <li key={m.month} className="relative flex h-full min-w-0 flex-1 items-end justify-center">
                  <button
                    type="button"
                    className="group relative flex h-full w-full items-end justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={text}
                    onPointerEnter={() => setHover(m.month)}
                    onPointerLeave={() => setHover((x) => (x === m.month ? null : x))}
                    onFocus={() => setHover(m.month)}
                    onBlur={() => setHover((x) => (x === m.month ? null : x))}
                  >
                    {(labelled.has(m.month) || active) && (
                      <span
                        className={cn(
                          "absolute z-10 rounded px-1 text-sm font-semibold whitespace-nowrap tabular-nums",
                          edge,
                          active && !labelled.has(m.month) ? "bg-foreground text-background" : "text-foreground",
                        )}
                        style={{ bottom: `calc(${h}% + 4px)` }}
                        aria-hidden="true"
                      >
                        {fmt(v)}
                      </span>
                    )}
                    <span
                      aria-hidden="true"
                      className={cn("block w-full max-w-6 rounded-t-[4px] transition-opacity", isCurrent ? "bg-primary" : "bg-brand-orange", active ? "opacity-80" : "opacity-100")}
                      style={{ height: `${h}%` }}
                    />
                  </button>
                </li>
              );
            })}
          </ul>
          <ol className="mt-1 flex justify-around gap-1" aria-hidden="true">
            {months.map((m) => (
              <li key={m.month} className={cn("min-w-0 flex-1 text-center text-sm", m.month === current ? "font-semibold text-foreground" : "text-muted-foreground")}>
                {monthName(m.month, f.lang)}
              </li>
            ))}
          </ol>
        </div>
        <details className="group">
          <summary className="flex min-h-12 cursor-pointer items-center text-base font-semibold text-primary underline underline-offset-4">{labels.showTable}</summary>
          <div className="overflow-x-auto" role="region" aria-label={labels.monthsTitle} tabIndex={0}>
            <table className="w-full text-base">
              <thead>
                <tr className="border-b border-border text-left">
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    {labels.monthCol}
                  </th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">
                    {labels.amountLabel}
                  </th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">
                    {labels.kgLabel}
                  </th>
                </tr>
              </thead>
              <tbody>
                {[...months].reverse().map((m) => (
                  <tr key={m.month} className="border-b border-border/60">
                    <th scope="row" className="py-2 pr-3 text-left font-normal">
                      {monthName(m.month, f.lang, true)}
                    </th>
                    <td className="py-2 pr-3 text-right tabular-nums">{f.money(m.amount)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{f.kg(m.kg)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <section aria-labelledby={`${id}-var`} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
        <h2 id={`${id}-var`} className="text-xl font-bold">
          {labels.byVarietyTitle}
        </h2>
        {varieties.length === 0 || varietyTotal <= 0 ? (
          <p className="text-base text-muted-foreground">{labels.byVarietyEmpty}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {varieties.map((v) => (
              <li key={v.variety} className="flex flex-col gap-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="text-base font-semibold">{labels.variety(v.variety)}</span>
                  <span className="text-base tabular-nums">
                    {fmt(v[measure])} <span className="text-muted-foreground">· {Math.round((v[measure] / varietyTotal) * 100)}%</span>
                  </span>
                </div>
                <span aria-hidden="true" className="block h-2 w-full rounded-full bg-muted">
                  <span className="block h-2 rounded-full bg-brand-orange" style={{ width: `${varietyMax > 0 ? (v[measure] / varietyMax) * 100 : 0}%` }} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

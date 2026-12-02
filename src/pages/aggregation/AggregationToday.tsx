/**
 * Centre manager home: "what needs me now". Real alerts (low stock, old stock,
 * space) on top, then the work queues — deliveries to weigh, farm-pickup orders
 * to receive and check, orders to hand over and to prepare — and one summary
 * line (in / out today, stock) linking to Stock. Three requests (Today summary,
 * deliveries, orders).
 */
import { Link } from "react-router-dom";
import { IconAlertTriangle, IconBuildingWarehouse, IconChevronRight } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { PATHS } from "@/lib/navigation";
import { aggApi, num, type MarketOrder, type StockTx } from "@/services/opsApi";
import { aggParityApi, type CenterAlert, type TodaySummary } from "@/services/aggParityApi";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { Section, useLoad } from "@/components/ops/kit";
import { CenterOrderCard, CenterPicker, PREPARE_STATUSES, StockInCard, needsRelease, releaseActionKey, useMyCenter } from "@/components/ops/aggregation";
import { needsQualityCheck, needsReceive } from "@/components/ops/agg-status";
import "@/i18n/ns/ops";

function alertHref(a: CenterAlert): string {
  if (a.kind === "AGING_STOCK") return `${PATHS.aggStock}?band=CRITICAL`;
  return PATHS.aggStock;
}

function AlertList({ alerts }: { alerts: CenterAlert[] }) {
  const t = useT();
  const f = useFormat();
  if (!alerts.length) return null;
  // One line per kind (several old batches → one "N batches older than 7 days").
  const aging = alerts.filter((a) => a.kind === "AGING_STOCK");
  const others = alerts.filter((a) => a.kind !== "AGING_STOCK");
  const rows: { key: string; text: string; href: string; critical: boolean }[] = others.map((a, i) => ({
    key: `${a.kind}-${i}`,
    href: alertHref(a),
    critical: a.severity === "critical",
    text:
      a.kind === "LOW_STOCK"
        ? t("ops.aggregation.todayPlus.alerts.LOW_STOCK", { kg: f.kg(num(a.kg)), threshold: f.kg(num(a.thresholdKg)) })
        : t("ops.aggregation.todayPlus.alerts.CAPACITY", { pct: Math.round(num(a.utilisationPct)) }),
  }));
  if (aging.length) {
    rows.push({
      key: "aging",
      href: `${PATHS.aggStock}?band=CRITICAL`,
      critical: aging.some((a) => a.severity === "critical"),
      text: t("ops.aggregation.todayPlus.alerts.AGING_STOCK", { count: aging.length, kg: f.kg(aging.reduce((s, a) => s + num(a.kg), 0)) }),
    });
  }
  return (
    <section aria-labelledby="alerts-h" className="flex flex-col gap-2">
      <h2 id="alerts-h" className="sr-only">
        {t("ops.aggregation.todayPlus.alertsTitle")}
      </h2>
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <li key={r.key}>
            <Link
              to={r.href}
              className={cn(
                "flex min-h-12 items-center justify-between gap-3 rounded-xl px-4 py-3 text-base font-semibold",
                r.critical ? "bg-destructive-tint text-destructive-ink" : "bg-warning-tint text-warning-ink",
              )}
            >
              <span className="flex min-w-0 items-start gap-2">
                <IconAlertTriangle aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
                <span className="min-w-0">{r.text}</span>
              </span>
              <IconChevronRight aria-hidden="true" className="size-5 shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * One line under the work: in / out today and stock (with how full), linking to Stock.
 * The age of the stock lives on Stock; old batches already show as an alert above.
 */
function SummaryLine({ today, capacityFallback, stockFallback }: { today: TodaySummary | null | undefined; capacityFallback: number; stockFallback: number }) {
  const t = useT();
  const f = useFormat();
  const stock = today ? num(today.stock.currentKg) : stockFallback;
  const capacity = today ? num(today.stock.totalCapacity) : capacityFallback;
  const pct = capacity > 0 ? Math.min(100, Math.round((stock / capacity) * 100)) : null;
  const part = (label: string, value: string, extra?: string) => (
    <span className="whitespace-nowrap">
      <span className="text-muted-foreground">{label}</span> <span className="font-bold tabular-nums">{value}</span>
      {extra ? <span className="text-muted-foreground"> ({extra})</span> : null}
    </span>
  );
  return (
    <Link
      to={PATHS.aggStock}
      className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-base hover:bg-accent"
    >
      <span className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 [&>span]:whitespace-normal">
        <IconBuildingWarehouse aria-hidden="true" className="size-5 shrink-0 text-primary" />
        {today && part(t("ops.aggregation.todayPlus.inToday"), f.kg(num(today.stockIn.kg) + num(today.transfersIn?.kg)))}
        {today && part(t("ops.aggregation.todayPlus.outToday"), f.kg(num(today.stockOut.kg)))}
        {part(t("ops.aggregation.today.inStock"), f.kg(stock), pct !== null ? t("ops.aggregation.todayPlus.full", { pct }) : undefined)}
      </span>
      <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-primary">
        <span className="sr-only sm:not-sr-only">{t("ops.aggregation.today.openStock")}</span>
        <IconChevronRight aria-hidden="true" className="size-5" />
      </span>
    </Link>
  );
}

export function AggregationToday() {
  const t = useT();
  const { center, centers, loading: centerLoading, error: centerError, reload: reloadCenters, select } = useMyCenter();
  const centerId = center?.id;

  const summary = useLoad(() => aggParityApi.today(centerId), [centerId], !!centerId);
  const queue = useLoad(
    async () => {
      const [deliveries, orders] = await Promise.all([
        aggApi.stockTransactions({ centerId, status: "PENDING_CONFIRMATION", type: "STOCK_IN", limit: 50 }),
        aggApi.orders({ centerId }),
      ]);
      return { deliveries, orders };
    },
    [centerId],
    !!centerId,
  );

  const deliveries: StockTx[] = queue.data?.deliveries ?? [];
  const orders: MarketOrder[] = queue.data?.orders ?? [];
  const toReceive = orders.filter(needsReceive);
  const toCheck = orders.filter(needsQualityCheck);
  const toPrepare = orders.filter((o) => PREPARE_STATUSES.includes(o.status));
  const toRelease = orders.filter(needsRelease);
  const nothing = !queue.loading && !queue.error && deliveries.length + toReceive.length + toCheck.length + toPrepare.length + toRelease.length === 0;

  const removeDelivery = (id: string) => {
    queue.setData((d) => (d ? { ...d, deliveries: d.deliveries.filter((x) => x.id !== id) } : d));
    void reloadCenters();
    void summary.reload();
  };

  if (centerError) {
    return (
      <>
        <PageHeader title={t("ops.aggregation.today.title")} />
        <ErrorState error={centerError} onRetry={reloadCenters} />
      </>
    );
  }
  if (!centerLoading && !center) {
    return (
      <>
        <PageHeader title={t("ops.aggregation.today.title")} />
        <EmptyState title={t("ops.aggregation.noCentreTitle")} description={t("ops.aggregation.noCentreBody")} />
      </>
    );
  }

  const today = summary.data;
  const queueSection = (id: string, title: string, list: MarketOrder[], label: (o: MarketOrder) => string) =>
    list.length > 0 && (
      <Section id={id} title={title} count={list.length}>
        <ul className="flex flex-col gap-3">
          {list.map((o) => (
            <li key={o.id}>
              <CenterOrderCard order={o} actionLabel={label(o)} />
            </li>
          ))}
        </ul>
      </Section>
    );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.aggregation.today.title")} description={center?.name} />
      <CenterPicker centers={centers} value={centerId} onChange={select} />

      {today && <AlertList alerts={today.alerts ?? []} />}

      {queue.error ? (
        <ErrorState error={queue.error} onRetry={queue.reload} />
      ) : queue.loading && !queue.data ? (
        <SkeletonList count={3} />
      ) : nothing ? (
        <EmptyState title={t("ops.aggregation.today.allDoneTitle")} description={t("ops.aggregation.today.allDoneBody")} />
      ) : (
        <>
          {deliveries.length > 0 && (
            <Section id="weigh" title={t("ops.aggregation.today.toWeigh")} count={deliveries.length}>
              <ul className="flex flex-col gap-3">
                {deliveries.map((tx) => (
                  <li key={tx.id}>
                    <StockInCard tx={tx} onDone={removeDelivery} />
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {queueSection("receive", t("ops.aggregation.todayPlus.toReceive"), toReceive, () => t("ops.aggregation.receive.action"))}
          {queueSection("check", t("ops.aggregation.todayPlus.toCheck"), toCheck, () => t("ops.aggregation.qc.action"))}
          {queueSection("release", t("ops.aggregation.today.toRelease"), toRelease, (o) =>
            t(releaseActionKey(o)),
          )}
          {queueSection("prepare", t("ops.aggregation.today.toPrepare"), toPrepare, (o) =>
            o.status === "PROCESSING" ? t("ops.aggregation.orders.markReadyAction") : t("ops.aggregation.orders.startAction"),
          )}
        </>
      )}
      <SummaryLine today={today} capacityFallback={num(center?.totalCapacity)} stockFallback={num(center?.currentStock)} />
    </div>
  );
}

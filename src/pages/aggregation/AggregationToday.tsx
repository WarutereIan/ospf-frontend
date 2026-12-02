/**
 * Centre manager home: "what needs me now". Real alerts (low stock, old stock,
 * space) on top, today's in / out and stock with its age, then the work
 * queues — deliveries to weigh, farm-pickup orders to receive and check,
 * orders to release and to prepare. Three requests (Today summary, deliveries, orders).
 */
import { Link } from "react-router-dom";
import { IconAlertTriangle, IconArrowDownRight, IconArrowUpRight, IconBuildingWarehouse, IconChevronRight } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { PATHS } from "@/lib/navigation";
import { aggApi, num, type MarketOrder, type StockTx } from "@/services/opsApi";
import { aggParityApi, type AgeBandCode, type CenterAlert, type TodaySummary } from "@/services/aggParityApi";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { Section, useLoad } from "@/components/ops/kit";
import { CenterOrderCard, CenterPicker, PREPARE_STATUSES, StockInCard, needsRelease, useMyCenter } from "@/components/ops/aggregation";
import { needsQualityCheck, needsReceive } from "@/components/ops/agg-status";
import "@/i18n/ns/ops";

const BANDS: AgeBandCode[] = ["FRESH", "AGING", "CRITICAL"];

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

function Tiles({ today, capacityFallback, stockFallback }: { today: TodaySummary | null | undefined; capacityFallback: number; stockFallback: number }) {
  const t = useT();
  const f = useFormat();
  const stock = today ? num(today.stock.currentKg) : stockFallback;
  const capacity = today ? num(today.stock.totalCapacity) : capacityFallback;
  const pct = capacity > 0 ? Math.min(100, Math.round((stock / capacity) * 100)) : null;
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-3 lg:grid-cols-3">
      {today && (
        <>
          <Link to={PATHS.aggStockIn} className="flex min-h-12 min-w-0 flex-col gap-1 rounded-xl border border-border bg-card p-3 hover:bg-accent sm:p-4">
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <IconArrowDownRight aria-hidden="true" className="size-5 text-success" />
              {t("ops.aggregation.todayPlus.inToday")}
            </span>
            <span className="text-2xl font-bold tabular-nums">{f.kg(num(today.stockIn.kg) + num(today.transfersIn?.kg))}</span>
            <span className="text-sm text-muted-foreground">
              {t("ops.aggregation.todayPlus.inDetail", { count: num(today.stockIn.count) + num(today.transfersIn?.count), farmers: num(today.stockIn.farmers) })}
            </span>
          </Link>
          <Link to={PATHS.aggStockOut} className="flex min-h-12 min-w-0 flex-col gap-1 rounded-xl border border-border bg-card p-3 hover:bg-accent sm:p-4">
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <IconArrowUpRight aria-hidden="true" className="size-5 text-info" />
              {t("ops.aggregation.todayPlus.outToday")}
            </span>
            <span className="text-2xl font-bold tabular-nums">{f.kg(num(today.stockOut.kg))}</span>
            <span className="text-sm text-muted-foreground">{t("ops.aggregation.todayPlus.outDetail", { count: num(today.stockOut.count), orders: num(today.stockOut.orders) })}</span>
          </Link>
        </>
      )}
      <Link to={PATHS.aggStock} className="col-span-full flex min-h-12 flex-col gap-2 rounded-xl border border-border bg-card p-4 hover:bg-accent lg:col-span-1">
        <span className="flex items-center gap-2 text-sm text-muted-foreground">
          <IconBuildingWarehouse aria-hidden="true" className="size-5 text-primary" />
          {t("ops.aggregation.today.inStock")}
        </span>
        <span className="text-2xl font-bold tabular-nums">
          {f.kg(stock)}
          {capacity > 0 && <span className="ml-2 text-base font-semibold text-muted-foreground">{t("ops.aggregation.today.ofCapacity", { kg: f.kg(capacity) })}</span>}
        </span>
        {pct !== null && (
          <span className="flex flex-col gap-1">
            <span className="block h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <span className={cn("block h-full rounded-full", pct > 90 ? "bg-destructive" : pct > 70 ? "bg-warning" : "bg-success")} style={{ width: `${pct}%` }} />
            </span>
            <span className="text-sm text-muted-foreground">{t("ops.aggregation.todayPlus.full", { pct })}</span>
          </span>
        )}
        {today && num(today.stock.reservedKg) > 0 && (
          <span className="text-sm text-muted-foreground">
            {t("ops.aggregation.todayPlus.reserved", { reserved: f.kg(num(today.stock.reservedKg)), available: f.kg(num(today.stock.availableKg)) })}
          </span>
        )}
      </Link>
    </div>
  );
}

function Ageing({ ageing }: { ageing: TodaySummary["ageing"] }) {
  const t = useT();
  const f = useFormat();
  const total = BANDS.reduce((s, b) => s + num(ageing[b]?.kg), 0);
  if (total <= 0) return null;
  return (
    <section aria-labelledby="age-h" className="flex flex-col gap-2">
      <h2 id="age-h" className="text-xl font-bold">
        {t("ops.aggregation.todayPlus.ageTitle")}
      </h2>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {BANDS.map((b) => (
          <li key={b}>
            <Link
              to={`${PATHS.aggStock}?band=${b}`}
              className={cn(
                "flex min-h-12 items-center justify-between gap-2 rounded-xl px-4 py-3",
                b === "FRESH" ? "bg-success-tint text-success-ink" : b === "AGING" ? "bg-warning-tint text-warning-ink" : "bg-destructive-tint text-destructive-ink",
              )}
            >
              <span className="min-w-0">
                <span className="block text-base font-semibold">{t(`ops.aggregation.inventory.bands.${b}`)}</span>
                <span className="text-sm">{t(`ops.aggregation.inventory.bandRule.${b}`)}</span>
              </span>
              <span className="text-xl font-bold tabular-nums">{f.kg(num(ageing[b]?.kg))}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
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
      <Tiles today={today} capacityFallback={num(center?.totalCapacity)} stockFallback={num(center?.currentStock)} />
      {today?.ageing && <Ageing ageing={today.ageing} />}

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
            o.status === "QUALITY_APPROVED" ? t("ops.aggregation.orders.handOverAction") : t("ops.aggregation.orders.releaseAction"),
          )}
          {queueSection("prepare", t("ops.aggregation.today.toPrepare"), toPrepare, (o) =>
            o.status === "PROCESSING" ? t("ops.aggregation.orders.markReadyAction") : t("ops.aggregation.orders.startAction"),
          )}
        </>
      )}
    </div>
  );
}

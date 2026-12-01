/**
 * Centre manager home: "what needs me now" — deliveries to weigh, orders to
 * prepare and orders to release — with the stock total on top. Three requests.
 */
import { Link } from "react-router-dom";
import { IconBuildingWarehouse, IconChevronRight } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { PATHS } from "@/lib/navigation";
import { aggApi, num, type MarketOrder, type StockTx } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { Section, useLoad } from "@/components/ops/kit";
import {
  CenterOrderCard,
  CenterPicker,
  PREPARE_STATUSES,
  StockInCard,
  needsRelease,
  useMyCenter,
} from "@/components/ops/aggregation";
import "@/i18n/ns/ops";

export function AggregationToday() {
  const t = useT();
  const f = useFormat();
  const { center, centers, loading: centerLoading, error: centerError, reload: reloadCenters, select } = useMyCenter();
  const centerId = center?.id;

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
  const toPrepare = orders.filter((o) => PREPARE_STATUSES.includes(o.status));
  const toRelease = orders.filter(needsRelease);
  const nothing = !queue.loading && !queue.error && deliveries.length + toPrepare.length + toRelease.length === 0;

  const removeDelivery = (id: string) => {
    queue.setData((d) => (d ? { ...d, deliveries: d.deliveries.filter((x) => x.id !== id) } : d));
    void reloadCenters(); // the stock total changed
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

  const stock = num(center?.currentStock);
  const capacity = num(center?.totalCapacity);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.aggregation.today.title")} description={center?.name} />
      <CenterPicker centers={centers} value={centerId} onChange={select} />

      <Link
        to={PATHS.aggStock}
        className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 hover:bg-accent"
      >
        <span className="flex items-center gap-3">
          <IconBuildingWarehouse aria-hidden="true" className="size-7 text-primary" />
          <span className="flex flex-col">
            <span className="text-sm text-muted-foreground">{t("ops.aggregation.today.inStock")}</span>
            <span className="text-2xl font-bold tabular-nums">
              {f.kg(stock)}
              {capacity > 0 && (
                <span className="ml-2 text-base font-semibold text-muted-foreground">
                  {t("ops.aggregation.today.ofCapacity", { kg: f.kg(capacity) })}
                </span>
              )}
            </span>
          </span>
        </span>
        <IconChevronRight aria-hidden="true" className="size-6 text-muted-foreground" />
      </Link>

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
          {toRelease.length > 0 && (
            <Section id="release" title={t("ops.aggregation.today.toRelease")} count={toRelease.length}>
              <ul className="flex flex-col gap-3">
                {toRelease.map((o) => (
                  <li key={o.id}>
                    <CenterOrderCard order={o} actionLabel={t("ops.aggregation.orders.releaseAction")} />
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {toPrepare.length > 0 && (
            <Section id="prepare" title={t("ops.aggregation.today.toPrepare")} count={toPrepare.length}>
              <ul className="flex flex-col gap-3">
                {toPrepare.map((o) => (
                  <li key={o.id}>
                    <CenterOrderCard
                      order={o}
                      actionLabel={o.status === "PROCESSING" ? t("ops.aggregation.orders.markReadyAction") : t("ops.aggregation.orders.startAction")}
                    />
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </>
      )}
    </div>
  );
}

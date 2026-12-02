/**
 * Match orders to stock (under More): open orders at the centre with what is
 * already set aside, what is still short and the batches that fit (same
 * variety, the order's grade, oldest first). "Set aside" reserves stock for
 * the order for real; the order page shows it and Release uses it first.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { IconAlertTriangle, IconChevronRight, IconLock } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { aggParityApi, type MatchOrder } from "@/services/aggParityApi";
import { num } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Fact, Facts, OpsCard, useGradeLabel, useLoad, useVarietyLabel } from "@/components/ops/kit";
import { CenterPicker, useMyCenter } from "@/components/ops/aggregation";
import { CentreOrderChip } from "@/components/ops/agg-status";
import { ReserveSheet } from "@/components/ops/agg-reserve";
import "@/i18n/ns/ops";

export function BuyerMatching() {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const { center, centers, error: centerError, reload: reloadCenters, select } = useMyCenter();
  const data = useLoad(() => aggParityApi.buyerMatching(center?.id), [center?.id], !!center?.id);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<MatchOrder | null>(null);
  const orders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data.data?.orders ?? []).filter(
      (o) => !q || o.orderNumber.toLowerCase().includes(q) || String(o.buyerName ?? "").toLowerCase().includes(q) || variety(o.variety).toLowerCase().includes(q),
    );
  }, [data.data, search, variety]);
  const totals = data.data?.totals;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("ops.aggregation.matching.title")} description={t("ops.aggregation.matching.description")} />
      <CenterPicker centers={centers} value={center?.id} onChange={select} />
      {centerError ? <ErrorState error={centerError} onRetry={reloadCenters} /> : null}

      {data.error ? (
        <ErrorState error={data.error} onRetry={data.reload} />
      ) : data.loading && data.data === undefined ? (
        <SkeletonList count={3} />
      ) : data.data === null ? (
        <EmptyState title={t("ops.common.notAvailableYet")} offlineAware={false} />
      ) : (
        <>
          {totals && (
            <OpsCard>
              <Facts>
                <Fact label={t("ops.aggregation.matching.openOrders")}>{totals.openOrders}</Fact>
                <Fact label={t("ops.aggregation.matching.demand")}>{f.kg(num(totals.demandKg))}</Fact>
                <Fact label={t("ops.aggregation.matching.reserved")}>{f.kg(num(totals.reservedKg))}</Fact>
                <Fact label={t("ops.aggregation.matching.available")}>{f.kg(num(totals.availableKg))}</Fact>
              </Facts>
            </OpsCard>
          )}
          {(data.data?.orders.length ?? 0) > 3 && (
            <Input type="search" aria-label={t("ops.aggregation.matching.search")} placeholder={t("ops.aggregation.matching.search")} value={search} onChange={(e) => setSearch(e.target.value)} />
          )}
          {orders.length === 0 ? (
            <EmptyState title={search ? t("common.states.noResults") : t("ops.aggregation.matching.empty")} description={search ? undefined : t("ops.aggregation.matching.emptyBody")} />
          ) : (
            <ul className="flex flex-col gap-3">
              {orders.map((o) => {
                const need = Math.max(0, num(o.quantity) - num(o.releasedQuantity));
                const matchKg = o.suggestions.reduce((s, x) => s + num(x.suggestedQuantity), 0);
                return (
                  <li key={o.id}>
                    <OpsCard as="article">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="text-lg font-bold">
                            {variety(o.variety)} · {f.kg(need)}
                            {o.orderGrade ? ` · ${grade(o.orderGrade)}` : ""}
                          </h2>
                          <p className="text-base text-muted-foreground wrap-anywhere">
                            {o.orderNumber}
                            {o.buyerName ? ` · ${o.buyerName}` : ""}
                          </p>
                        </div>
                        <CentreOrderChip order={{ status: o.status }} size="sm" />
                      </div>
                      <p className="flex items-center gap-2 text-base">
                        <IconLock aria-hidden="true" className="size-5 text-muted-foreground" />
                        {t("ops.aggregation.reserve.progress", { reserved: f.kg(num(o.reservedQuantity)), needed: f.kg(need) })}
                      </p>
                      {num(o.shortfall) > 0 ? (
                        <p className="flex items-start gap-2 rounded-lg bg-warning-tint px-3 py-2 text-base text-warning-ink">
                          <IconAlertTriangle aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
                          {t("ops.aggregation.matching.short", { kg: f.kg(num(o.shortfall)) })}
                        </p>
                      ) : null}
                      {o.suggestions.length > 0 && num(o.remainingToReserve) > 0 && (
                        <p className="text-base text-muted-foreground">{t("ops.aggregation.matching.fits", { count: o.suggestions.length, kg: f.kg(matchKg) })}</p>
                      )}
                      <div className="flex flex-col gap-2 sm:flex-row">
                        {(num(o.remainingToReserve) > 0 || o.reservations.length > 0) && (o.suggestions.length > 0 || o.reservations.length > 0) && (
                          <Button className="w-full sm:w-auto" onClick={() => setOpen(o)}>
                            <IconLock aria-hidden="true" />
                            {o.reservations.length ? t("ops.aggregation.reserve.change") : t("ops.aggregation.reserve.open")}
                          </Button>
                        )}
                        <Link
                          to={`/dashboard/aggregation/orders/${o.id}`}
                          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-input/60 bg-card px-4 text-base font-semibold hover:bg-accent sm:w-auto md:min-h-10"
                        >
                          {t("ops.aggregation.orders.open")}
                          <IconChevronRight aria-hidden="true" className="size-5" />
                        </Link>
                      </div>
                    </OpsCard>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {open && center && (
        <ReserveSheet
          order={{ id: open.id, orderNumber: open.orderNumber, variety: open.variety, grade: open.orderGrade ?? null }}
          centerId={center.id}
          current={{
            orderId: open.id,
            orderNumber: open.orderNumber,
            status: open.status,
            orderedQuantity: num(open.quantity),
            releasedQuantity: num(open.releasedQuantity),
            reservedQuantity: num(open.reservedQuantity),
            remainingToReserve: num(open.remainingToReserve),
            reservations: open.reservations,
          }}
          suggestions={open.suggestions}
          onClose={() => setOpen(null)}
          onSaved={async () => {
            setOpen(null);
            await data.reload();
          }}
        />
      )}
    </div>
  );
}

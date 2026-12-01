/**
 * Stock out: pick the order to release from a list (no order numbers from
 * memory) — the release itself happens on the order page — and see what left
 * the centre recently.
 */
import { useMemo, useState } from "react";
import { useFormat, useT } from "@/i18n";
import { aggApi, personName, type StockTx } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { DataList } from "@/components/ui/data-list";
import { Input } from "@/components/ui/input";
import { Quantity } from "@/components/ui/money";
import { OpsCard, Section, useGradeLabel, useLoad, useVarietyLabel } from "@/components/ops/kit";
import { CenterOrderCard, CenterPicker, needsRelease, useMyCenter } from "@/components/ops/aggregation";
import "@/i18n/ns/ops";

export function StockOutForm() {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const { center, centers, error: centerError, reload: reloadCenters, select } = useMyCenter();
  const data = useLoad(
    async () => {
      const [orders, out] = await Promise.all([
        aggApi.orders({ centerId: center?.id }),
        aggApi.stockTransactions({ centerId: center?.id, type: "STOCK_OUT", limit: 20 }),
      ]);
      return { orders, out };
    },
    [center?.id],
    !!center?.id,
  );
  const [search, setSearch] = useState("");
  const ready = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data.data?.orders ?? [])
      .filter(needsRelease)
      .filter((o) => !q || o.orderNumber.toLowerCase().includes(q) || personName(o.buyer).toLowerCase().includes(q));
  }, [data.data, search]);
  const out = data.data?.out ?? [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.aggregation.stockOut.title")} description={t("ops.aggregation.stockOut.description")} />
      <CenterPicker centers={centers} value={center?.id} onChange={select} />
      {centerError ? <ErrorState error={centerError} onRetry={reloadCenters} /> : null}
      <Section id="ready" title={t("ops.aggregation.today.toRelease")} count={data.data ? ready.length : undefined}>
        <Input
          type="search"
          aria-label={t("ops.aggregation.orders.search")}
          placeholder={t("ops.aggregation.orders.search")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {data.error ? (
          <ErrorState error={data.error} onRetry={data.reload} />
        ) : data.loading && !data.data ? (
          <SkeletonList count={2} />
        ) : ready.length === 0 ? (
          <EmptyState title={t("ops.aggregation.stockOut.noneReady")} description={t("ops.aggregation.stockOut.noneReadyBody")} />
        ) : (
          <ul className="flex flex-col gap-3">
            {ready.map((o) => (
              <li key={o.id}>
                <CenterOrderCard order={o} actionLabel={t("ops.aggregation.orders.releaseAction")} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      {out.length > 0 && (
        <Section id="out" title={t("ops.aggregation.stockOut.recent")}>
          <DataList<StockTx>
            label={t("ops.aggregation.stockOut.recent")}
            items={out}
            getKey={(x) => x.id}
            renderCard={(x) => (
              <OpsCard>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-lg font-bold tabular-nums">{x.order?.orderNumber ?? t("ops.aggregation.stockOut.noOrder")}</p>
                    <p className="text-base text-muted-foreground">
                      {[x.buyerName, variety(x.variety), grade(x.qualityGrade)].filter(Boolean).join(" · ")}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {t("ops.aggregation.batchCodeValue", { code: x.batchId ?? "—" })} · {f.dateTime(x.createdAt)}
                    </p>
                  </div>
                  <Quantity kg={x.quantity} />
                </div>
              </OpsCard>
            )}
            columns={[
              { id: "order", header: t("ops.common.order"), cell: (x) => x.order?.orderNumber ?? t("ops.aggregation.stockOut.noOrder") },
              { id: "buyer", header: t("ops.common.buyer"), cell: (x) => x.buyerName ?? "" },
              { id: "what", header: t("ops.common.produce"), cell: (x) => `${variety(x.variety)} · ${grade(x.qualityGrade)}` },
              { id: "qty", header: t("ops.common.quantity"), cell: (x) => <Quantity kg={x.quantity} size="sm" />, align: "right" },
              { id: "batch", header: t("ops.aggregation.batchCode"), cell: (x) => x.batchId ?? "", priority: 2 },
              { id: "when", header: t("ops.common.when"), cell: (x) => f.dateTime(x.createdAt) },
            ]}
          />
        </Section>
      )}
    </div>
  );
}

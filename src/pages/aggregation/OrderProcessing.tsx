/** Centre orders: cards on phones, a table from md; tap an order to prepare or release it. */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useT } from "@/i18n";
import { aggApi, personName, type MarketOrder } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { StatusChip } from "@/components/ui/status-chip";
import { Quantity } from "@/components/ui/money";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useLoad, useVarietyLabel } from "@/components/ops/kit";
import { CenterOrderCard, CenterPicker, PREPARE_STATUSES, needsRelease, useMyCenter } from "@/components/ops/aggregation";
import "@/i18n/ns/ops";

type Filter = "prepare" | "release" | "out" | "all";
const OUT = ["RELEASED", "COLLECTED", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED", "COMPLETED"];

export function OrderProcessing() {
  const t = useT();
  const variety = useVarietyLabel();
  const { center, centers, error: centerError, reload: reloadCenters, select } = useMyCenter();
  const list = useLoad(() => aggApi.orders({ centerId: center?.id }), [center?.id], !!center?.id);
  const [filter, setFilter] = useState<Filter>("prepare");
  const [search, setSearch] = useState("");

  const counts = useMemo(() => {
    const all = list.data ?? [];
    return {
      prepare: all.filter((o) => PREPARE_STATUSES.includes(o.status)).length,
      release: all.filter(needsRelease).length,
      out: all.filter((o) => OUT.includes(o.status)).length,
      all: all.length,
    };
  }, [list.data]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (list.data ?? [])
      .filter((o) =>
        filter === "prepare" ? PREPARE_STATUSES.includes(o.status) : filter === "release" ? needsRelease(o) : filter === "out" ? OUT.includes(o.status) : true,
      )
      .filter((o) => !q || o.orderNumber.toLowerCase().includes(q) || personName(o.buyer).toLowerCase().includes(q));
  }, [list.data, filter, search]);

  const filters: { id: Filter; label: string }[] = [
    { id: "prepare", label: t("ops.aggregation.orders.filters.prepare") },
    { id: "release", label: t("ops.aggregation.orders.filters.release") },
    { id: "out", label: t("ops.aggregation.orders.filters.out") },
    { id: "all", label: t("ops.aggregation.orders.filters.all") },
  ];

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("ops.aggregation.orders.title")} description={center?.name} />
      <CenterPicker centers={centers} value={center?.id} onChange={select} />
      {centerError ? <ErrorState error={centerError} onRetry={reloadCenters} /> : null}
      <div role="group" aria-label={t("ops.common.show")} className="flex flex-wrap gap-2">
        {filters.map((fl) => (
          <Button key={fl.id} variant={filter === fl.id ? "secondary" : "outline"} aria-pressed={filter === fl.id} onClick={() => setFilter(fl.id)}>
            {fl.label} <span className="tabular-nums">({counts[fl.id]})</span>
          </Button>
        ))}
      </div>
      <Input
        type="search"
        aria-label={t("ops.aggregation.orders.search")}
        placeholder={t("ops.aggregation.orders.search")}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <DataList<MarketOrder>
        label={t("ops.aggregation.orders.title")}
        items={rows}
        getKey={(o) => o.id}
        loading={list.loading}
        error={list.error || undefined}
        onRetry={list.reload}
        empty={<EmptyState title={t("ops.aggregation.orders.empty")} />}
        renderCard={(o) => <CenterOrderCard order={o} level={2} />}
        columns={[
          {
            id: "ref",
            header: t("ops.common.order"),
            cell: (o) => (
              <Link className="font-semibold text-primary underline-offset-4 hover:underline" to={`/dashboard/aggregation/orders/${o.id}`}>
                {o.orderNumber}
              </Link>
            ),
          },
          { id: "buyer", header: t("ops.common.buyer"), cell: (o) => personName(o.buyer, t("ops.common.unknownBuyer")) },
          { id: "what", header: t("ops.common.produce"), cell: (o) => variety(o.variety) },
          { id: "qty", header: t("ops.common.quantity"), cell: (o) => <Quantity kg={o.quantity} size="sm" />, align: "right" },
          { id: "status", header: t("ops.common.status"), cell: (o) => <StatusChip kind="order" status={o.status} size="sm" /> },
        ]}
      />
    </div>
  );
}

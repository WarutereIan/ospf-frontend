/**
 * Centre orders: cards on phones, a table from md; tap an order to receive,
 * check, prepare or release it. Status words are the centre's single
 * vocabulary (agg-status.tsx), the same the farmer and buyer read where the
 * state is the same.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useT } from "@/i18n";
import { aggApi, personName, type MarketOrder } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Quantity } from "@/components/ui/money";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useGradeLabel, useLoad, useVarietyLabel } from "@/components/ops/kit";
import { CenterOrderCard, CenterPicker, PREPARE_STATUSES, needsRelease, useMyCenter } from "@/components/ops/aggregation";
import { CentreOrderChip, needsQualityCheck, needsReceive } from "@/components/ops/agg-status";
import "@/i18n/ns/ops";

type Filter = "receive" | "prepare" | "release" | "out" | "all";
const OUT = ["RELEASED", "COLLECTED", "OUT_FOR_DELIVERY", "DELIVERED", "COMPLETED"];
const isOut = (o: MarketOrder) => OUT.includes(o.status) || (o.status === "IN_TRANSIT" && !!o.stockOutRecorded);
const match: Record<Filter, (o: MarketOrder) => boolean> = {
  receive: (o) => needsReceive(o) || needsQualityCheck(o),
  prepare: (o) => PREPARE_STATUSES.includes(o.status),
  release: needsRelease,
  out: isOut,
  all: () => true,
};

export function OrderProcessing() {
  const t = useT();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const { center, centers, error: centerError, reload: reloadCenters, select } = useMyCenter();
  const list = useLoad(() => aggApi.orders({ centerId: center?.id }), [center?.id], !!center?.id);
  const [chosen, setChosen] = useState<Filter | null>(null);
  const [search, setSearch] = useState("");

  const counts = useMemo(() => {
    const all = list.data ?? [];
    return Object.fromEntries((Object.keys(match) as Filter[]).map((k) => [k, all.filter(match[k]).length])) as Record<Filter, number>;
  }, [list.data]);
  // First list with work in it, unless the manager picked one.
  const filter: Filter = chosen ?? (counts.receive ? "receive" : counts.release ? "release" : counts.prepare ? "prepare" : "all");

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (list.data ?? [])
      .filter(match[filter])
      .filter(
        (o) =>
          !q ||
          o.orderNumber.toLowerCase().includes(q) ||
          personName(o.buyer).toLowerCase().includes(q) ||
          personName(o.farmer).toLowerCase().includes(q) ||
          variety(o.variety).toLowerCase().includes(q),
      );
  }, [list.data, filter, search, variety]);

  const filters: { id: Filter; label: string }[] = [
    { id: "receive", label: t("ops.aggregation.orders.filters.receive") },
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
        {filters
          .filter((fl) => fl.id !== "receive" || counts.receive > 0)
          .map((fl) => (
            <Button key={fl.id} variant={filter === fl.id ? "secondary" : "outline"} aria-pressed={filter === fl.id} onClick={() => setChosen(fl.id)}>
              {fl.label} <span className="tabular-nums">({counts[fl.id]})</span>
            </Button>
          ))}
      </div>
      <Input type="search" aria-label={t("ops.aggregation.orders.searchMore")} placeholder={t("ops.aggregation.orders.searchMore")} value={search} onChange={(e) => setSearch(e.target.value)} />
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
          { id: "grade", header: t("ops.aggregation.stockIn.grade"), cell: (o) => (o.listing?.qualityGrade || o.qualityGrade ? grade(o.listing?.qualityGrade ?? o.qualityGrade) : "") },
          { id: "qty", header: t("ops.common.quantity"), cell: (o) => <Quantity kg={o.quantity} size="sm" />, align: "right" },
          { id: "farmer", header: t("ops.common.farmer"), cell: (o) => personName(o.farmer, ""), priority: 2 },
          { id: "status", header: t("ops.common.status"), cell: (o) => <CentreOrderChip order={o} size="sm" /> },
        ]}
      />
    </div>
  );
}

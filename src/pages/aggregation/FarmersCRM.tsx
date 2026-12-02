/**
 * Centre farmer directory: summary facts, "Not delivered in 30 days" filter to
 * know whom to call, search, tap a farmer for their sheet (deliveries, grade-A
 * count, stock at the centre, orders, call). CSV of the list shown.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { IconChevronRight, IconDownload } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { downloadCsv } from "@/lib/csv";
import { nairobiToday } from "@/lib/format";
import { aggApi, num } from "@/services/opsApi";
import { aggParityApi, type FarmerRow, type FarmersSummary } from "@/services/aggParityApi";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonText } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Fact, Facts, OpsCard, OpsDialog, TelLink, displayPhone, useGradeLabel, useLoad, useVarietyLabel } from "@/components/ops/kit";
import { CenterPicker, StockTxChip, useMyCenter } from "@/components/ops/aggregation";
import { ChoiceChips } from "@/components/ops/agg-grading";
import { AgeBandChip } from "@/components/ops/agg-batch";
import { CentreOrderChip } from "@/components/ops/agg-status";
import "@/i18n/ns/ops";

function groupName(g: FarmerRow["farmerGroup"]): string {
  if (!g) return "";
  return typeof g === "string" ? g : g.name ?? "";
}

type Show = "all" | "inactive";

export function FarmersCRM() {
  const t = useT();
  const f = useFormat();
  const { center, centers, error: centerError, reload: reloadCenters, select } = useMyCenter();
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [show, setShow] = useState<Show>("all");
  const [open, setOpen] = useState<FarmerRow | null>(null);
  useEffect(() => {
    const h = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(h);
  }, [search]);
  const list = useLoad(
    async () => {
      const r = await aggParityApi.farmers({ centerId: center?.id, search: q || undefined, inactiveDays: show === "inactive" ? 30 : undefined });
      if (r) return { farmers: r.farmers, summary: r.summary, directory: true, parity: true };
      const old = await aggApi.farmers({ centerId: center?.id, search: q || undefined });
      return { farmers: old.farmers as FarmerRow[], summary: null as FarmersSummary | null, directory: old.directory, parity: false };
    },
    [center?.id, q, show],
    !!center?.id,
  );
  const farmers = list.data?.farmers ?? [];
  const summary = list.data?.summary;
  const needsTyping = list.data && !list.data.directory && q.length < 2;

  const delivered = (fa: FarmerRow) => {
    const main = num(fa.deliveries) > 0 ? t("ops.aggregation.farmers.delivered", { count: num(fa.deliveries), kg: f.kg(fa.totalDeliveredKg) }) : t("ops.aggregation.farmers.notYet");
    return num(fa.pendingDeliveries) > 0 ? `${main} · ${t("ops.aggregation.farmer.pendingLine", { count: num(fa.pendingDeliveries), kg: f.kg(num(fa.pendingKg)) })}` : main;
  };

  const exportCsv = () =>
    downloadCsv(
      `farmers-${center?.code ?? "centre"}-${nairobiToday()}`,
      [t("ops.common.name"), t("ops.common.phone"), t("ops.common.ward"), t("ops.common.group"), t("ops.aggregation.farmers.deliveries"), t("ops.aggregation.farmer.deliveredKg"), t("ops.aggregation.farmers.lastHeader"), t("ops.aggregation.farmer.stockNow")],
      farmers.map((fa) => [fa.name, fa.phone ? displayPhone(fa.phone) : "", fa.ward || fa.village || "", groupName(fa.farmerGroup), num(fa.deliveries), num(fa.totalDeliveredKg), fa.lastDeliveryAt ? f.date(fa.lastDeliveryAt) : "", fa.currentStockKg ?? ""]),
    );

  const openButton = (fa: FarmerRow) => (
    <Button variant="outline" className="w-full sm:w-auto" onClick={() => setOpen(fa)}>
      {t("ops.aggregation.farmer.open")}
      <IconChevronRight aria-hidden="true" />
    </Button>
  );

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("ops.aggregation.farmers.title")} description={center?.name} />
      <CenterPicker centers={centers} value={center?.id} onChange={select} />
      {centerError ? <ErrorState error={centerError} onRetry={reloadCenters} /> : null}

      {summary && (
        <OpsCard>
          <Facts className="sm:grid-cols-3 lg:grid-cols-5">
            <Fact label={t("ops.aggregation.farmer.total")}>{num(summary.total)}</Fact>
            <Fact label={t("ops.aggregation.farmer.active30")}>{num(summary.active30d)}</Fact>
            <Fact label={t("ops.aggregation.farmer.inactive30")}>{num(summary.inactive30d)}</Fact>
            <Fact label={t("ops.aggregation.farmer.delivered30")}>{f.kg(num(summary.deliveredKg30d))}</Fact>
            <Fact label={t("ops.aggregation.farmer.stockNow")}>{f.kg(num(summary.currentStockKg))}</Fact>
          </Facts>
        </OpsCard>
      )}

      {list.data?.parity && (
        <ChoiceChips
          label={t("ops.common.show")}
          value={show}
          onChange={(v) => setShow(v ?? "all")}
          options={[
            { value: "all", label: t("ops.aggregation.farmer.showAll") },
            { value: "inactive", label: t("ops.aggregation.farmer.showInactive") },
          ]}
        />
      )}
      <Field>
        <FieldLabel>{t("ops.aggregation.farmers.search")}</FieldLabel>
        <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("ops.aggregation.farmers.searchPlaceholder")} />
        {needsTyping && <FieldDescription>{t("ops.aggregation.farmers.typeToSearch")}</FieldDescription>}
      </Field>
      {farmers.length > 0 && (
        <Button variant="outline" className="w-full sm:w-auto sm:self-start" onClick={exportCsv}>
          <IconDownload aria-hidden="true" />
          {t("ops.common.downloadCsv")}
        </Button>
      )}
      <DataList<FarmerRow>
        label={t("ops.aggregation.farmers.title")}
        items={farmers}
        getKey={(fa) => fa.id}
        loading={list.loading}
        error={list.error || undefined}
        onRetry={list.reload}
        empty={
          needsTyping ? (
            <EmptyState title={t("ops.aggregation.farmers.typeToSearch")} offlineAware={false} />
          ) : show === "inactive" ? (
            <EmptyState title={t("ops.aggregation.farmer.noneInactive")} offlineAware={false} />
          ) : (
            <EmptyState title={q ? t("common.states.noResults") : t("ops.aggregation.farmers.empty")} />
          )
        }
        renderCard={(fa) => (
          <OpsCard as="article">
            <div className="min-w-0">
              <h2 className="text-lg font-bold">{fa.name}</h2>
              <p className="text-base text-muted-foreground">{[fa.ward || fa.village, groupName(fa.farmerGroup)].filter(Boolean).join(" · ")}</p>
              <p className="text-base">{delivered(fa)}</p>
              {fa.lastDeliveryAt && <p className="text-sm text-muted-foreground">{t("ops.aggregation.farmers.last", { date: f.date(fa.lastDeliveryAt) })}</p>}
              {num(fa.currentStockKg) > 0 && <p className="text-sm text-muted-foreground">{t("ops.aggregation.farmer.stockLine", { kg: f.kg(num(fa.currentStockKg)) })}</p>}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              {list.data?.parity && openButton(fa)}
              <TelLink phone={fa.phone} className="w-full sm:w-auto" />
            </div>
          </OpsCard>
        )}
        columns={[
          { id: "name", header: t("ops.common.name"), cell: (fa) => <span className="font-semibold">{fa.name}</span> },
          { id: "phone", header: t("ops.common.phone"), cell: (fa) => (fa.phone ? <TelLink phone={fa.phone} variant="inline" label={displayPhone(fa.phone)} /> : "") },
          { id: "where", header: t("ops.common.ward"), cell: (fa) => fa.ward || fa.village || "" },
          { id: "group", header: t("ops.common.group"), cell: (fa) => groupName(fa.farmerGroup), priority: 2 },
          { id: "del", header: t("ops.aggregation.farmers.deliveries"), cell: (fa) => delivered(fa) },
          { id: "last", header: t("ops.aggregation.farmers.lastHeader"), cell: (fa) => (fa.lastDeliveryAt ? f.date(fa.lastDeliveryAt) : ""), priority: 2 },
          ...(list.data?.parity
            ? [{ id: "open", header: <span className="sr-only">{t("ops.common.actions")}</span>, cell: (fa: FarmerRow) => openButton(fa) }]
            : []),
        ]}
      />
      {open && <FarmerSheet farmer={open} centerId={center?.id} onClose={() => setOpen(null)} />}
    </div>
  );
}

function FarmerSheet({ farmer, centerId, onClose }: { farmer: FarmerRow; centerId?: string; onClose: () => void }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const detail = useLoad(() => aggParityApi.farmer(farmer.id, centerId), [farmer.id, centerId]);
  const d = detail.data;
  const phone = d?.farmer.phone ?? farmer.phone;
  // Weighed only: a newer server says so with pendingKg; an older one counts deliveries not yet weighed,
  // so the totals are worked out here from the list of deliveries.
  const serverSplits = d?.stats.pendingKg !== undefined;
  const confirmedList = (d?.deliveries ?? []).filter((x) => String(x.status ?? "CONFIRMED").toUpperCase() === "CONFIRMED");
  const pendingList = (d?.deliveries ?? []).filter((x) => String(x.status ?? "").toUpperCase() === "PENDING_CONFIRMATION");
  const weighedCount = serverSplits ? num(d?.stats.deliveries) : confirmedList.length;
  const weighedKg = serverSplits ? num(d?.stats.totalDeliveredKg) : confirmedList.reduce((s, x) => s + num(x.quantity), 0);
  const pendingCount = serverSplits ? num(d?.stats.pendingDeliveries) : pendingList.length;
  const pendingKg = serverSplits ? num(d?.stats.pendingKg) : pendingList.reduce((s, x) => s + num(x.quantity), 0);
  return (
    <OpsDialog
      open
      wide
      onOpenChange={(o) => !o && onClose()}
      title={farmer.name}
      footer={phone ? <TelLink phone={phone} className="w-full sm:w-auto" /> : undefined}
    >
      <p className="text-base text-muted-foreground">
        {[phone && displayPhone(phone), d?.farmer.ward ?? farmer.ward, d?.farmer.village ?? farmer.village, groupName(d?.farmer.farmerGroup ?? farmer.farmerGroup)].filter(Boolean).join(" · ")}
      </p>
      {detail.error ? (
        <ErrorState error={detail.error} onRetry={detail.reload} />
      ) : detail.loading && !d ? (
        <SkeletonText lines={4} />
      ) : d === null ? (
        <p className="text-base text-muted-foreground">{t("ops.common.notAvailableYet")}</p>
      ) : d ? (
        <>
          <OpsCard>
            <Facts className="sm:grid-cols-3">
              <Fact label={t("ops.aggregation.farmer.weighedDeliveries")}>{weighedCount}</Fact>
              <Fact label={t("ops.aggregation.farmer.weighedKg")}>{f.kg(weighedKg)}</Fact>
              {pendingCount > 0 && <Fact label={t("ops.aggregation.farmer.pendingTitle")}>{t("ops.aggregation.farmer.pendingValue", { count: pendingCount, kg: f.kg(pendingKg) })}</Fact>}
              <Fact label={t("ops.aggregation.farmer.gradeA")}>{num(d.stats.gradeACount)}</Fact>
              <Fact label={t("ops.aggregation.farmers.lastHeader")}>{d.stats.lastDeliveryAt ? f.date(d.stats.lastDeliveryAt) : t("ops.common.never")}</Fact>
              {d.currentStock.length === 0 && <Fact label={t("ops.aggregation.farmer.stockNow")}>{f.kg(num(d.stats.currentStockKg))}</Fact>}
            </Facts>
          </OpsCard>
          {d.currentStock.length > 0 && (
            <section aria-labelledby="fs-stock" className="flex flex-col gap-2">
              <h3 id="fs-stock" className="text-lg font-bold">
                {t("ops.aggregation.farmer.stockNowKg", { kg: f.kg(num(d.stats.currentStockKg)) })}
              </h3>
              <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
                {d.currentStock.map((b) => (
                  <li key={b.batchId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <span className="min-w-0">
                      <span className="block text-base font-semibold">
                        {variety(b.variety)} · {grade(b.qualityGrade)}
                      </span>
                      <span className="text-sm text-muted-foreground">{t("ops.aggregation.batchCodeValue", { code: b.batchId })}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <AgeBandChip band={b.ageBand} days={b.ageDays} />
                      <span className="text-base font-bold tabular-nums">{f.kg(num(b.quantity))}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section aria-labelledby="fs-del" className="flex flex-col gap-2">
            <h3 id="fs-del" className="text-lg font-bold">
              {t("ops.aggregation.farmer.history")}
            </h3>
            {d.deliveries.length === 0 ? (
              <p className="text-base text-muted-foreground">{t("ops.aggregation.farmers.notYet")}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
                {d.deliveries.map((x) => (
                  <li key={x.id} className="flex flex-col gap-1 px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-base font-semibold">
                        {variety(x.variety)} · {grade(x.qualityGrade)}
                      </span>
                      <span className="text-base font-bold tabular-nums">{f.kg(num(x.quantity))}</span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {[f.date(x.createdAt), x.batchId ? t("ops.aggregation.batchCodeValue", { code: x.batchId }) : null, x.centerName].filter(Boolean).join(" · ")}
                    </p>
                    <StockTxChip status={x.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
          {d.orders.length > 0 && (
            <section aria-labelledby="fs-orders" className="flex flex-col gap-2">
              <h3 id="fs-orders" className="text-lg font-bold">
                {t("ops.aggregation.farmer.orders")}
              </h3>
              <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
                {d.orders.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <span className="min-w-0">
                      <Link to={`/dashboard/aggregation/orders/${o.id}`} className="inline-flex min-h-12 items-center text-base font-semibold text-primary underline-offset-4 hover:underline md:min-h-0">
                        {o.orderNumber}
                      </Link>
                      <span className="block text-sm text-muted-foreground">
                        {variety(o.variety)} · {f.kg(num(o.quantity))} · {f.date(o.createdAt)}
                      </span>
                    </span>
                    <CentreOrderChip order={{ status: o.status }} size="sm" />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      ) : null}
    </OpsDialog>
  );
}

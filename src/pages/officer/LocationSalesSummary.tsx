/**
 * Officer (also staff/admin) — location summary: sales by the farmers' county,
 * sub-county or ward (GET /analytics/location-summary: orders counted as sold
 * only once delivered or collected — `countedStatuses` — next to every order
 * that is not cancelled, so both are labelled honestly), and stock by place
 * from the collection centres (stock now, received and sent out in the period).
 * Charts sit next to tables with the same numbers; CSV = what is on screen.
 */
import { useMemo, useState } from "react";
import { IconDownload } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { apiGet } from "@/lib/api-client";
import { downloadCsv } from "@/lib/csv";
import { nairobiToday } from "@/lib/format";
import { aggApi, isNotSupported, num, type AggCenter, type StockTx } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { Field, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { Fact, Facts, OpsCard, Section, useLoad } from "@/components/ops/kit";
import { LazyDeskChart } from "@/components/ops/LazyDeskChart";
import "@/i18n/ns/ops";

const quiet = { showErrorToast: false } as const;
type View = "sales" | "stock";
type Range = "week" | "month" | "quarter" | "year";
type GroupBy = "county" | "subCounty" | "ward";
const RANGES: Range[] = ["week", "month", "quarter", "year"];

interface SummaryRow {
  county: string | null;
  subCounty: string | null;
  ward: string | null;
  orders: number;
  value: number;
  kg: number;
  allOrders: number;
  allValue: number;
  allKg: number;
  farmersWithOrders?: number;
}
interface Summary {
  groupBy: GroupBy;
  countedStatuses?: string[];
  period?: { start: string; end: string };
  totals: { orders: number; value: number; kg: number; allOrders: number; allValue: number; allKg: number };
  locations: SummaryRow[];
}
type StockRow = { place: string; centres: number; stock: number; capacity: number; received: number; sentOut: number };

/** Start of the backend's period, so stock movements match the sales figures. */
function rangeStart(range: Range): string {
  const today = nairobiToday();
  const [y, m] = today.split("-").map(Number);
  if (range === "week") {
    const d = new Date(`${today}T00:00:00+03:00`);
    d.setDate(d.getDate() - 7);
    return d.toISOString();
  }
  if (range === "month") return new Date(`${y}-${String(m).padStart(2, "0")}-01T00:00:00+03:00`).toISOString();
  if (range === "quarter") return new Date(`${y}-${String(Math.floor((m - 1) / 3) * 3 + 1).padStart(2, "0")}-01T00:00:00+03:00`).toISOString();
  return new Date(`${y}-01-01T00:00:00+03:00`).toISOString();
}

export function LocationSalesSummary() {
  const t = useT();
  const f = useFormat();
  const [view, setView] = useState<View>("sales");
  const [now] = useState(() => Date.now());
  const [range, setRange] = useState<Range>("month");
  const [groupBy, setGroupBy] = useState<GroupBy>("subCounty");

  const sales = useLoad(async () => {
    try {
      return await apiGet<Summary>("/analytics/location-summary", { timeRange: range, groupBy }, quiet);
    } catch (e) {
      if (isNotSupported(e) || (e as { status?: number })?.status === 404) return null;
      throw e;
    }
  }, [range, groupBy]);
  const stock = useLoad(async () => {
    const [centres, tx] = await Promise.all([aggApi.centers(), aggApi.stockTransactions({ dateFrom: rangeStart(range), status: "CONFIRMED", limit: 1000 }).catch(() => [] as StockTx[])]);
    return { centres: centres as (AggCenter & { ward?: string | null })[], tx };
  }, [range], view === "stock");

  const placeOf = (r: SummaryRow) =>
    (groupBy === "ward" ? r.ward : groupBy === "subCounty" ? r.subCounty : r.county) ||
    t("ops.officer.location.placeNotSet");
  const placeWithin = (r: SummaryRow) => (groupBy === "county" ? "" : [groupBy === "ward" ? r.subCounty : null, r.county].filter(Boolean).join(", "));
  const salesRows = sales.data?.locations ?? [];

  const stockRows: StockRow[] = useMemo(() => {
    const d = stock.data;
    if (!d) return [];
    const by = new Map<string, StockRow>();
    for (const c of d.centres) {
      const place = c.subCounty || c.location || t("ops.officer.location.placeNotSet");
      const row = by.get(place) ?? { place, centres: 0, stock: 0, capacity: 0, received: 0, sentOut: 0 };
      row.centres += 1;
      row.stock += num(c.currentStock);
      row.capacity += num(c.totalCapacity);
      for (const x of d.tx.filter((x) => x.centerId === c.id)) {
        if (String(x.type).toUpperCase() === "STOCK_IN") row.received += num(x.quantity);
        if (String(x.type).toUpperCase() === "STOCK_OUT") row.sentOut += num(x.quantity);
      }
      by.set(place, row);
    }
    return [...by.values()].sort((a, b) => b.stock - a.stock);
  }, [stock.data, t]);

  const groupName = t(`ops.officer.location.groupBy.${groupBy}`);
  const exportCsv = () => {
    if (view === "sales") {
      downloadCsv(
        `location-sales-${groupBy}-${range}-${nairobiToday()}`,
        [groupName, t("ops.officer.location.soldOrders"), t("ops.officer.location.soldValue"), t("ops.officer.location.soldKg"), t("ops.officer.location.allOrders"), t("ops.officer.location.allValue"), t("ops.officer.location.farmers"), t("ops.officer.location.pricePerKg")],
        salesRows.map((r) => [placeOf(r), r.orders, r.value, r.kg, r.allOrders, r.allValue, r.farmersWithOrders ?? "", r.kg > 0 ? Math.round((r.value / r.kg) * 100) / 100 : ""]),
      );
    } else {
      downloadCsv(
        `location-stock-${range}-${nairobiToday()}`,
        [t("ops.officer.location.groupBy.subCounty"), t("ops.officer.location.centres"), t("ops.officer.centres.inStock"), t("ops.staff.centres.capacity"), t("ops.officer.location.received"), t("ops.officer.location.sentOut")],
        stockRows.map((r) => [r.place, r.centres, r.stock, r.capacity, r.received, r.sentOut]),
      );
    }
  };
  const canExport = view === "sales" ? salesRows.length > 0 : stockRows.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("ops.officer.location.title")}
        description={t("ops.officer.location.description")}
        actions={
          <Button variant="outline" className="w-full md:w-auto" disabled={!canExport} onClick={exportCsv}>
            <IconDownload aria-hidden="true" />
            {t("ops.common.downloadCsv")}
          </Button>
        }
      />
      <div className="grid gap-3 sm:grid-cols-3 lg:max-w-4xl">
        <Field>
          <FieldLabel>{t("ops.officer.location.show")}</FieldLabel>
          <OptionSelect value={view} onValueChange={(v) => setView(v as View)} options={(["sales", "stock"] as const).map((v) => ({ value: v, label: t(`ops.officer.location.views.${v}`) }))} />
        </Field>
        <Field>
          <FieldLabel>{t("ops.common.period")}</FieldLabel>
          <OptionSelect value={range} onValueChange={(v) => setRange(v as Range)} options={RANGES.map((r) => ({ value: r, label: t(`ops.staff.analytics.ranges.${r}`) }))} />
        </Field>
        {view === "sales" && (
          <Field>
            <FieldLabel>{t("ops.officer.location.groupByLabel")}</FieldLabel>
            <OptionSelect value={groupBy} onValueChange={(v) => setGroupBy(v as GroupBy)} options={(["county", "subCounty", "ward"] as const).map((g) => ({ value: g, label: t(`ops.officer.location.groupBy.${g}`) }))} />
          </Field>
        )}
      </div>

      {view === "sales" ? (
        sales.error ? (
          <ErrorState error={sales.error} onRetry={sales.reload} />
        ) : sales.data === undefined ? (
          <SkeletonList count={3} />
        ) : sales.data === null ? (
          <EmptyState title={t("ops.officer.location.notAvailable")} description={t("ops.officer.location.notAvailableBody")} offlineAware={false} />
        ) : (
          <>
            <OpsCard>
              {sales.data.period && (
                <p className="text-base text-muted-foreground">
                  {t("ops.staff.analytics.between", { from: f.date(sales.data.period.start), to: f.date(Math.min(Date.parse(sales.data.period.end), now)) })}
                </p>
              )}
              <Facts className="sm:grid-cols-3">
                <Fact label={t("ops.officer.location.soldOrders")}>{f.number(num(sales.data.totals.orders))}</Fact>
                <Fact label={t("ops.officer.location.soldValue")}>{f.money(num(sales.data.totals.value))}</Fact>
                <Fact label={t("ops.officer.location.soldKg")}>{f.kg(num(sales.data.totals.kg))}</Fact>
                <Fact label={t("ops.officer.location.allOrders")}>{f.number(num(sales.data.totals.allOrders))}</Fact>
                <Fact label={t("ops.officer.location.allValue")}>{f.money(num(sales.data.totals.allValue))}</Fact>
                <Fact label={t("ops.officer.location.allKg")}>{f.kg(num(sales.data.totals.allKg))}</Fact>
              </Facts>
              <p className="text-sm text-muted-foreground">{t("ops.officer.location.countedNote")}</p>
            </OpsCard>
            {salesRows.length === 0 ? (
              <EmptyState title={t("ops.officer.location.noSales")} description={t("ops.officer.location.noSalesBody")} offlineAware={false} />
            ) : (
              <>
                <Section id="chart" title={t("ops.officer.location.chartTitle", { place: groupName.toLowerCase() })}>
                  <OpsCard>
                    <LazyDeskChart
                      kind="bar"
                      label={t("ops.officer.location.chartTitle", { place: groupName.toLowerCase() })}
                      data={salesRows.slice(0, 12).map((r) => ({ place: placeOf(r), sold: r.value, all: r.allValue }))}
                      xKey="place"
                      series={[
                        { key: "sold", label: t("ops.officer.location.soldValue") },
                        { key: "all", label: t("ops.officer.location.allValue") },
                      ]}
                      format={(v) => f.money(v)}
                    />
                  </OpsCard>
                </Section>
                <Section id="table" title={t("ops.officer.location.byPlace", { place: groupName.toLowerCase() })} count={salesRows.length}>
                  <DataList<SummaryRow>
                    label={t("ops.officer.location.byPlace", { place: groupName.toLowerCase() })}
                    items={salesRows}
                    getKey={(r) => [r.county, r.subCounty, r.ward].join("|")}
                    renderCard={(r) => (
                      <OpsCard as="article">
                        <h3 className="text-lg font-bold">{placeOf(r)}</h3>
                        {placeWithin(r) && <p className="text-base text-muted-foreground">{placeWithin(r)}</p>}
                        <Facts>
                          <Fact label={t("ops.officer.location.soldValue")}>{f.money(r.value)}</Fact>
                          <Fact label={t("ops.officer.location.soldKg")}>{f.kg(r.kg)}</Fact>
                          <Fact label={t("ops.officer.location.allOrders")}>{f.number(r.allOrders)}</Fact>
                          <Fact label={t("ops.officer.location.farmers")}>{f.number(num(r.farmersWithOrders))}</Fact>
                        </Facts>
                      </OpsCard>
                    )}
                    columns={[
                      {
                        id: "place",
                        header: groupName,
                        className: "whitespace-normal",
                        cell: (r) => (
                          <span className="flex flex-col">
                            <span className="font-semibold">{placeOf(r)}</span>
                            {placeWithin(r) && <span className="text-sm text-muted-foreground">{placeWithin(r)}</span>}
                          </span>
                        ),
                      },
                      { id: "sold", header: t("ops.officer.location.soldShort"), align: "right", className: "whitespace-normal", cell: (r) => <span className="flex flex-col items-end"><span>{f.money(r.value)}</span><span className="text-sm text-muted-foreground">{t("ops.officer.location.ordersKg", { count: r.orders, kg: f.kg(r.kg) })}</span></span> },
                      { id: "all", header: t("ops.officer.location.allShort"), align: "right", className: "whitespace-normal", cell: (r) => <span className="flex flex-col items-end"><span>{f.money(r.allValue)}</span><span className="text-sm text-muted-foreground">{t("ops.officer.location.ordersKg", { count: r.allOrders, kg: f.kg(r.allKg) })}</span></span> },
                      { id: "farmers", header: t("ops.officer.location.farmers"), align: "right", priority: 2, cell: (r) => f.number(num(r.farmersWithOrders)) },
                      { id: "price", header: t("ops.officer.location.pricePerKg"), align: "right", priority: 2, cell: (r) => (r.kg > 0 ? f.pricePerKg(r.value / r.kg) : "–") },
                    ]}
                  />
                </Section>
              </>
            )}
          </>
        )
      ) : stock.error ? (
        <ErrorState error={stock.error} onRetry={stock.reload} />
      ) : !stock.data ? (
        <SkeletonList count={3} />
      ) : stockRows.length === 0 ? (
        <EmptyState title={t("ops.officer.centres.empty")} description={t("ops.officer.centres.emptyBody")} offlineAware={false} />
      ) : (
        <>
          <OpsCard>
            <Facts className="sm:grid-cols-4">
              <Fact label={t("ops.officer.location.centres")}>{f.number(stockRows.reduce((s, r) => s + r.centres, 0))}</Fact>
              <Fact label={t("ops.officer.centres.inStock")}>{f.kg(stockRows.reduce((s, r) => s + r.stock, 0))}</Fact>
              <Fact label={t("ops.officer.location.received")}>{f.kg(stockRows.reduce((s, r) => s + r.received, 0))}</Fact>
              <Fact label={t("ops.officer.location.sentOut")}>{f.kg(stockRows.reduce((s, r) => s + r.sentOut, 0))}</Fact>
            </Facts>
            <p className="text-sm text-muted-foreground">{t("ops.officer.location.stockNote")}</p>
          </OpsCard>
          <Section id="stockchart" title={t("ops.officer.location.stockChart")}>
            <OpsCard>
              <LazyDeskChart
                kind="bar"
                label={t("ops.officer.location.stockChart")}
                data={stockRows.map((r) => ({ place: r.place, stock: r.stock, received: r.received, sentOut: r.sentOut }))}
                xKey="place"
                series={[
                  { key: "stock", label: t("ops.officer.centres.inStock") },
                  { key: "received", label: t("ops.officer.location.received") },
                  { key: "sentOut", label: t("ops.officer.location.sentOut") },
                ]}
                format={(v) => f.kg(v)}
              />
            </OpsCard>
          </Section>
          <Section id="stocktable" title={t("ops.officer.location.stockByPlace")} count={stockRows.length}>
            <DataList<StockRow>
              label={t("ops.officer.location.stockByPlace")}
              items={stockRows}
              getKey={(r) => r.place}
              renderCard={(r) => (
                <OpsCard as="article">
                  <h3 className="text-lg font-bold">{r.place}</h3>
                  <Facts>
                    <Fact label={t("ops.officer.centres.inStock")}>{f.kg(r.stock)}</Fact>
                    <Fact label={t("ops.officer.centres.used")}>{r.capacity > 0 ? t("ops.officer.centres.usedValue", { pct: Math.round((r.stock / r.capacity) * 100) }) : "–"}</Fact>
                    <Fact label={t("ops.officer.location.received")}>{f.kg(r.received)}</Fact>
                    <Fact label={t("ops.officer.location.sentOut")}>{f.kg(r.sentOut)}</Fact>
                  </Facts>
                </OpsCard>
              )}
              columns={[
                { id: "place", header: t("ops.officer.location.groupBy.subCounty"), className: "whitespace-normal font-semibold", cell: (r) => r.place },
                { id: "centres", header: t("ops.officer.location.centres"), align: "right", priority: 2, cell: (r) => r.centres },
                { id: "stock", header: t("ops.officer.centres.inStock"), align: "right", cell: (r) => f.kg(r.stock) },
                { id: "used", header: t("ops.officer.centres.used"), align: "right", cell: (r) => (r.capacity > 0 ? t("ops.officer.centres.usedValue", { pct: Math.round((r.stock / r.capacity) * 100) }) : "–") },
                { id: "in", header: t("ops.officer.location.received"), align: "right", cell: (r) => f.kg(r.received) },
                { id: "out", header: t("ops.officer.location.sentOut"), align: "right", cell: (r) => f.kg(r.sentOut) },
              ]}
            />
          </Section>
        </>
      )}
    </div>
  );
}

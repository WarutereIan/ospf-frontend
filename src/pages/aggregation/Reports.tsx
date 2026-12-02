/**
 * Centre reports from GET /aggregation/reports: a period (7 / 30 / 90 days or
 * your own dates) compared with the one before, in four tabs — Stock (totals,
 * day by day), Orders (orders fulfilled, local sales), Farmers (volumes per
 * farmer, grades and quality checks), Transfers and losses. CSV of the tab,
 * PDF and print of what is on screen. No charts or numbers not in the data.
 */
import { useMemo, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import { IconDownload, IconFileText, IconPrinter } from "@tabler/icons-react";
import { useFormat, useT, type TranslationKey } from "@/i18n";
import { cn } from "@/lib/utils";
import { downloadCsv } from "@/lib/csv";
import { nairobiToday } from "@/lib/format";
import { num } from "@/services/opsApi";
import { aggParityApi, type CenterReport, type ReportSummary } from "@/services/aggParityApi";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { InlineError, OpsCard, Section, useGradeLabel, useLoad, useVarietyLabel } from "@/components/ops/kit";
import { CenterPicker, useMyCenter } from "@/components/ops/aggregation";
import { CentreOrderChip } from "@/components/ops/agg-status";
import "@/i18n/ns/ops";

const PERIODS = [7, 30, 90] as const;
type Tab = "stock" | "orders" | "farmers" | "moves";
const TABS: Tab[] = ["stock", "orders", "farmers", "moves"];
const PRINT_PAGE_STYLE = "@page { size: A4; margin: 12mm; } body * { visibility: visible !important; } body { background: #fff; }";

function isoDay(offsetDays = 0): string {
  const d = new Date(`${nairobiToday()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - offsetDays);
  return d.toISOString().slice(0, 10);
}

/** Summary facts with the change against the previous period. */
const FACTS: { key: keyof ReportSummary; label: TranslationKey; kg: boolean }[] = [
  { key: "receivedKg", label: "ops.aggregation.reports.received", kg: true },
  { key: "transfersInKg", label: "ops.aggregation.report.transfersIn", kg: true },
  { key: "releasedKg", label: "ops.aggregation.reports.released", kg: true },
  { key: "localSalesKg", label: "ops.aggregation.report.localSales", kg: true },
  { key: "transfersOutKg", label: "ops.aggregation.report.transfersOut", kg: true },
  { key: "lostKg", label: "ops.aggregation.reports.lost", kg: true },
  { key: "netKg", label: "ops.aggregation.report.net", kg: true },
  { key: "ordersFulfilled", label: "ops.aggregation.report.ordersFulfilled", kg: false },
  { key: "farmersServed", label: "ops.aggregation.report.farmersServed", kg: false },
  { key: "buyersServed", label: "ops.aggregation.report.buyersServed", kg: false },
];

function DataTable({ label, head, rows, align }: { label: string; head: string[]; rows: (string | number | React.ReactNode)[][]; align?: ("left" | "right")[] }) {
  const t = useT();
  return (
    <div className="rounded-xl border border-border bg-card">
      <Table label={`${label} – ${t("common.table.scrollHint")}`}>
        <TableHeader>
          <TableRow>
            {head.map((h, i) => (
              <TableHead key={h} scope="col" className={align?.[i] === "right" ? "text-right" : undefined}>
                {h}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={i}>
              {r.map((c, j) => (
                <TableCell key={j} className={cn("text-base", align?.[j] === "right" && "text-right tabular-nums", j === 0 && "font-semibold")}>
                  {c}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export function AggregationReports() {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const { center, centers, error: centerError, reload: reloadCenters, select } = useMyCenter();
  const [preset, setPreset] = useState<(typeof PERIODS)[number] | "custom">(7);
  const [from, setFrom] = useState(() => isoDay(6));
  const [to, setTo] = useState(() => isoDay(0));
  const [customFrom, setCustomFrom] = useState(() => isoDay(29));
  const [customTo, setCustomTo] = useState(() => isoDay(0));
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("stock");
  const report = useLoad(() => aggParityApi.report({ centerId: center?.id, dateFrom: from, dateTo: to, compare: true }), [center?.id, from, to], !!center?.id);
  const r: CenterReport | null | undefined = report.data;
  const printRef = useRef<HTMLDivElement>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const fileBase = `centre-report-${center?.code ?? "centre"}-${from}-to-${to}`;
  const print = useReactToPrint({ contentRef: printRef, documentTitle: fileBase, pageStyle: PRINT_PAGE_STYLE });

  const applyCustom = () => {
    if (!customFrom || !customTo || customFrom > customTo) return setRangeError(t("ops.aggregation.report.rangeError"));
    const days = (new Date(customTo).getTime() - new Date(customFrom).getTime()) / 86_400_000;
    if (days > 366) return setRangeError(t("ops.aggregation.report.rangeTooLong"));
    setRangeError(null);
    setFrom(customFrom);
    setTo(customTo);
  };

  const sourceName = (s: CenterReport["wardTransfers"][number]["sourceCenter"]) => (typeof s === "string" ? s : s?.name ?? "");
  const tables = useMemo(() => {
    if (!r) return null;
    const lossCategory = (c: string | null | undefined) =>
      t.dynamic(`ops.aggregation.stock.lossCategories.${String(c ?? "OTHER").toUpperCase()}`, undefined, t("ops.aggregation.stock.lossCategories.OTHER"));
    return {
      daily: {
        head: [t("ops.aggregation.report.date"), t("ops.aggregation.reports.in"), t("ops.aggregation.reports.out"), t("ops.aggregation.reports.lost"), t("ops.aggregation.report.net"), t("ops.aggregation.report.farmersServed"), t("ops.aggregation.report.buyersServed")],
        rows: r.daily.map((d) => [f.date(`${d.date}T12:00:00Z`), f.kg(d.inKg), f.kg(d.outKg), f.kg(d.lostKg), f.kg(d.netKg), d.farmers, d.buyers]),
        csv: r.daily.map((d) => [d.date, d.inKg, d.outKg, d.lostKg, d.netKg, d.farmers, d.buyers]),
      },
      orders: {
        head: [t("ops.common.order"), t("ops.common.buyer"), t("ops.common.variety.label"), t("ops.common.quantity"), t("ops.aggregation.report.releasedKg"), t("ops.common.status"), t("ops.aggregation.report.releasedAt")],
        rows: r.ordersFulfilled.map((o) => [o.orderNumber, o.buyerName ?? "", variety(o.variety), f.kg(o.quantity), f.kg(o.releasedQuantity), <CentreOrderChip key="s" order={{ status: o.status, stockOutRecorded: true }} size="sm" />, o.releasedAt ? f.date(o.releasedAt) : ""]),
        csv: r.ordersFulfilled.map((o) => [o.orderNumber, o.buyerName ?? "", variety(o.variety), o.quantity, o.releasedQuantity, t.dynamic(`ops.aggregation.orderStatus.${o.status}`, undefined, o.status), o.releasedAt ? f.date(o.releasedAt) : ""]),
      },
      sales: {
        head: [t("ops.aggregation.report.date"), t("ops.common.buyer"), t("ops.common.variety.label"), t("ops.common.quantity"), t("ops.aggregation.receipt.pricePerKg"), t("ops.common.total"), t("ops.aggregation.batchCode")],
        rows: r.localSales.map((s) => [f.date(s.createdAt), s.buyerName ?? "", variety(s.variety), f.kg(s.quantity), s.pricePerKg ? f.money(s.pricePerKg) : "", s.totalAmount ? f.money(s.totalAmount) : "", s.batchId ?? ""]),
        csv: r.localSales.map((s) => [f.date(s.createdAt), s.buyerName ?? "", variety(s.variety), s.quantity, s.pricePerKg ?? "", s.totalAmount ?? "", s.batchId ?? ""]),
      },
      farmers: {
        head: [t("ops.common.farmer"), t("ops.aggregation.farmers.deliveries"), t("ops.aggregation.reports.received"), t("ops.common.grade", { grade: "A" }), t("ops.common.grade", { grade: "B" }), t("ops.common.grade", { grade: "C" }), t("common.grade.ungradedShort"), t("ops.aggregation.farmers.lastHeader")],
        rows: r.farmerVolumes.map((v) => [v.farmerName, v.deliveries, f.kg(v.kg), f.kg(v.gradeA), f.kg(v.gradeB), f.kg(v.gradeC), f.kg(v.ungraded), v.lastDeliveryAt ? f.date(v.lastDeliveryAt) : ""]),
        csv: r.farmerVolumes.map((v) => [v.farmerName, v.deliveries, v.kg, v.gradeA, v.gradeB, v.gradeC, v.ungraded, v.lastDeliveryAt ? f.date(v.lastDeliveryAt) : ""]),
      },
      transfers: {
        head: [t("ops.aggregation.report.receivedAt"), t("ops.aggregation.receipt.from"), t("ops.common.variety.label"), t("ops.common.quantity"), t("ops.aggregation.batchCode")],
        rows: r.wardTransfers.map((w) => [f.date(w.receivedAt), sourceName(w.sourceCenter), variety(w.variety), f.kg(w.quantity), w.batchId ?? ""]),
        csv: r.wardTransfers.map((w) => [f.date(w.receivedAt), sourceName(w.sourceCenter), variety(w.variety), w.quantity, w.batchId ?? ""]),
      },
      losses: {
        head: [t("ops.aggregation.report.date"), t("ops.common.variety.label"), t("ops.common.quantity"), t("ops.aggregation.stock.lossWhy"), t("ops.aggregation.batchCode")],
        rows: r.losses.map((l) => [f.date(l.recordedAt), variety(l.variety), f.kg(l.quantity), [lossCategory(l.category), l.reason && l.reason !== lossCategory(l.category) ? l.reason : null].filter(Boolean).join(" · "), l.batchId ?? ""]),
        csv: r.losses.map((l) => [f.date(l.recordedAt), variety(l.variety), l.quantity, [lossCategory(l.category), l.reason].filter(Boolean).join(" · "), l.batchId ?? ""]),
      },
    };
  }, [r, t, f, variety]);

  /** One CSV per tab; several tables go one under the other, each with its title and header row. */
  const exportCsv = () => {
    if (!r || !tables) return;
    type Block = { title: string; head: string[]; rows: (string | number)[][] };
    const blocks: Block[] =
      tab === "stock"
        ? [
            {
              title: t("ops.aggregation.report.tabs.stock"),
              head: [t("ops.aggregation.report.measure"), t("ops.aggregation.report.thisPeriod"), t("ops.aggregation.report.previousPeriod"), t("ops.aggregation.report.changePct")],
              rows: FACTS.map((fa) => [t(fa.label), num(r.summary[fa.key]), r.previous ? num(r.previous[fa.key]) : "", r.change?.[fa.key] ?? ""]),
            },
            { title: t("ops.aggregation.report.daily"), head: tables.daily.head, rows: tables.daily.csv },
          ]
        : tab === "orders"
          ? [
              { title: t("ops.aggregation.report.ordersFulfilled"), head: tables.orders.head, rows: tables.orders.csv },
              { title: t("ops.aggregation.report.localSales"), head: tables.sales.head, rows: tables.sales.csv },
            ]
          : tab === "farmers"
            ? [
                {
                  title: t("ops.aggregation.report.quality"),
                  head: [t("ops.aggregation.stockIn.grade"), t("ops.aggregation.reports.received")],
                  rows: (["A", "B", "C", "UNGRADED"] as const).map((g) => [g === "UNGRADED" ? t("common.grade.ungradedShort") : grade(g), num(r.quality?.gradeDistribution?.[g])]),
                },
                { title: t("ops.aggregation.report.farmerVolumes"), head: tables.farmers.head, rows: tables.farmers.csv },
              ]
            : [
                { title: t("ops.aggregation.report.wardTransfers"), head: tables.transfers.head, rows: tables.transfers.csv },
                { title: t("ops.aggregation.report.losses"), head: tables.losses.head, rows: tables.losses.csv },
              ];
    const period = t("ops.aggregation.report.periodLine", { from, to });
    const rows: (string | number)[][] = [];
    blocks.forEach((b, i) => {
      if (i > 0) rows.push([], [b.title]);
      rows.push(b.head, ...b.rows);
    });
    downloadCsv(`${fileBase}-${tab}`, [`${center?.name ?? ""} · ${period} · ${blocks[0].title}`], rows);
  };
  const exportPdf = async () => {
    if (!printRef.current) return;
    setPdfBusy(true);
    setExportError(null);
    try {
      const { exportReportToPdf } = await import("@/lib/export-report-pdf");
      await exportReportToPdf(printRef.current, { filename: `${fileBase}-${tab}.pdf` });
    } catch {
      setExportError(t("ops.aggregation.receipt.downloadFailed"));
    } finally {
      setPdfBusy(false);
    }
  };

  const change = (key: keyof ReportSummary) => {
    const pct = r?.change?.[key];
    if (pct === null || pct === undefined || !r?.previous) return null;
    const rounded = Math.round(pct);
    if (rounded === 0) return t("ops.aggregation.report.same");
    return rounded > 0 ? t("ops.aggregation.report.up", { pct: rounded }) : t("ops.aggregation.report.down", { pct: Math.abs(rounded) });
  };
  const empty = r && r.summary.receivedCount === 0 && r.summary.releasedCount === 0 && num(r.summary.lostKg) === 0 && num(r.summary.transfersInKg) === 0;
  const q = r?.quality;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("ops.aggregation.reports.title")} description={center?.name} />
      <CenterPicker centers={centers} value={center?.id} onChange={select} />
      {centerError ? <ErrorState error={centerError} onRetry={reloadCenters} /> : null}

      <div className="flex flex-col gap-3 print:hidden">
        <div role="group" aria-label={t("ops.aggregation.reports.period")} className="flex flex-wrap gap-2">
          {PERIODS.map((p) => (
            <Button
              key={p}
              className="max-w-full whitespace-normal"
              variant={preset === p ? "secondary" : "outline"}
              aria-pressed={preset === p}
              onClick={() => {
                setPreset(p);
                setFrom(isoDay(p - 1));
                setTo(isoDay(0));
              }}
            >
              {t("ops.aggregation.reports.lastDays", { days: p })}
            </Button>
          ))}
          <Button className="max-w-full whitespace-normal" variant={preset === "custom" ? "secondary" : "outline"} aria-pressed={preset === "custom"} onClick={() => setPreset("custom")}>
            {t("ops.aggregation.report.custom")}
          </Button>
        </div>
        {preset === "custom" && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field className="sm:w-48">
              <FieldLabel>{t("ops.common.from")}</FieldLabel>
              <Input type="date" value={customFrom} max={customTo || undefined} onChange={(e) => setCustomFrom(e.target.value)} />
            </Field>
            <Field className="sm:w-48">
              <FieldLabel>{t("ops.common.to")}</FieldLabel>
              <Input type="date" value={customTo} min={customFrom || undefined} max={isoDay(0)} onChange={(e) => setCustomTo(e.target.value)} />
            </Field>
            <Button className="w-full sm:w-auto" onClick={applyCustom}>
              {t("ops.aggregation.report.apply")}
            </Button>
          </div>
        )}
        <InlineError>{rangeError}</InlineError>
      </div>

      {report.error ? (
        <ErrorState error={report.error} onRetry={report.reload} />
      ) : report.loading && r === undefined ? (
        <SkeletonList count={3} />
      ) : r === null ? (
        <EmptyState title={t("ops.common.notAvailableYet")} offlineAware={false} />
      ) : r && tables ? (
        <>
          <div role="tablist" aria-label={t("ops.aggregation.reports.title")} className="flex flex-wrap gap-x-2 border-b border-border print:hidden">
            {TABS.map((k) => (
              <button
                key={k}
                role="tab"
                type="button"
                id={`tab-${k}`}
                aria-selected={tab === k}
                aria-controls="report-panel"
                onClick={() => setTab(k)}
                className={cn("-mb-px min-h-12 border-b-2 px-3 text-base font-semibold", tab === k ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}
              >
                {t(`ops.aggregation.report.tabs.${k}`)}
              </button>
            ))}
          </div>

          <div ref={printRef} id="report-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="flex flex-col gap-5 bg-background">
            <p className="text-base text-muted-foreground">
              {t("ops.aggregation.report.periodLine", { from: f.date(`${r.period.from.slice(0, 10)}T12:00:00Z`), to: f.date(`${r.period.to.slice(0, 10)}T12:00:00Z`) })}
              {r.previousPeriod ? ` · ${t("ops.aggregation.report.comparedWith", { from: f.date(`${r.previousPeriod.from.slice(0, 10)}T12:00:00Z`), to: f.date(`${r.previousPeriod.to.slice(0, 10)}T12:00:00Z`) })}` : ""}
            </p>
            {empty && <EmptyState title={t("ops.aggregation.reports.empty")} offlineAware={false} />}

            {tab === "stock" && !empty && (
              <>
                <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-3 lg:grid-cols-5">
                  {FACTS.map((fa) => (
                    <li key={fa.key} className="flex min-w-0 flex-col gap-1 rounded-xl border border-border bg-card p-3 sm:p-4">
                      <span className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{t(fa.label)}</span>
                      <span className="text-2xl font-bold tabular-nums">{fa.kg ? f.kg(num(r.summary[fa.key])) : num(r.summary[fa.key])}</span>
                      {change(fa.key) && <span className="text-sm text-muted-foreground">{change(fa.key)}</span>}
                    </li>
                  ))}
                </ul>
                {tables.daily.rows.length > 0 && (
                  <Section id="daily" title={t("ops.aggregation.report.daily")}>
                    <DataTable label={t("ops.aggregation.report.daily")} head={tables.daily.head} rows={tables.daily.rows} align={["left", "right", "right", "right", "right", "right", "right"]} />
                  </Section>
                )}
              </>
            )}

            {tab === "orders" && (
              <>
                <OpsCard>
                  <p className="text-base">
                    {t("ops.aggregation.report.ordersLine", { count: num(r.summary.ordersFulfilled), kg: f.kg(num(r.summary.ordersFulfilledKg)) })}
                  </p>
                </OpsCard>
                <Section id="fulfilled" title={t("ops.aggregation.report.ordersFulfilled")} count={r.ordersFulfilled.length}>
                  {r.ordersFulfilled.length ? (
                    <DataTable label={t("ops.aggregation.report.ordersFulfilled")} head={tables.orders.head} rows={tables.orders.rows} align={["left", "left", "left", "right", "right", "left", "left"]} />
                  ) : (
                    <EmptyState title={t("ops.aggregation.report.noneInPeriod")} offlineAware={false} />
                  )}
                </Section>
                {r.localSales.length > 0 && (
                  <Section id="sales" title={t("ops.aggregation.report.localSales")} count={r.localSales.length}>
                    <DataTable label={t("ops.aggregation.report.localSales")} head={tables.sales.head} rows={tables.sales.rows} align={["left", "left", "left", "right", "right", "right", "left"]} />
                  </Section>
                )}
              </>
            )}

            {tab === "farmers" && (
              <>
                {q && (
                  <OpsCard>
                    <h2 className="text-lg font-bold">{t("ops.aggregation.report.quality")}</h2>
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 [overflow-wrap:anywhere] sm:grid-cols-4">
                      {(["A", "B", "C", "UNGRADED"] as const).map((g) => (
                        <div key={g} className="flex flex-col">
                          <dt className="text-sm text-muted-foreground">{g === "UNGRADED" ? t("common.grade.ungradedShort") : grade(g)}</dt>
                          <dd className="text-xl font-bold tabular-nums">{f.kg(num(q.gradeDistribution[g]))}</dd>
                        </div>
                      ))}
                    </dl>
                    {num(q.checks) > 0 && <p className="text-base">{t("ops.aggregation.report.checksLine", { count: num(q.checks), approved: num(q.approved), rejected: num(q.rejected) })}</p>}
                  </OpsCard>
                )}
                <Section id="farmer-volumes" title={t("ops.aggregation.report.farmerVolumes")} count={r.farmerVolumes.length}>
                  {r.farmerVolumes.length ? (
                    <DataTable label={t("ops.aggregation.report.farmerVolumes")} head={tables.farmers.head} rows={tables.farmers.rows} align={["left", "right", "right", "right", "right", "right", "right", "left"]} />
                  ) : (
                    <EmptyState title={t("ops.aggregation.report.noneInPeriod")} offlineAware={false} />
                  )}
                </Section>
              </>
            )}

            {tab === "moves" && (
              <>
                <Section id="transfers" title={t("ops.aggregation.report.wardTransfers")} count={r.wardTransfers.length}>
                  {r.wardTransfers.length ? (
                    <DataTable label={t("ops.aggregation.report.wardTransfers")} head={tables.transfers.head} rows={tables.transfers.rows} align={["left", "left", "left", "right", "left"]} />
                  ) : (
                    <EmptyState title={t("ops.aggregation.report.noneInPeriod")} offlineAware={false} />
                  )}
                </Section>
                <Section id="losses" title={t("ops.aggregation.report.losses")} count={r.losses.length}>
                  {r.losses.length ? (
                    <DataTable label={t("ops.aggregation.report.losses")} head={tables.losses.head} rows={tables.losses.rows} align={["left", "left", "right", "left", "left"]} />
                  ) : (
                    <EmptyState title={t("ops.aggregation.report.noneInPeriod")} offlineAware={false} />
                  )}
                </Section>
              </>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row print:hidden">
            <Button variant="outline" className="w-full sm:w-auto" onClick={exportCsv}>
              <IconDownload aria-hidden="true" />
              {t("ops.common.downloadCsv")}
            </Button>
            <Button variant="outline" className="w-full sm:w-auto" disabled={pdfBusy} onClick={exportPdf}>
              <IconFileText aria-hidden="true" />
              {pdfBusy ? t("ops.aggregation.receipt.preparing") : t("ops.aggregation.receipt.pdf")}
            </Button>
            <Button variant="outline" className="w-full sm:w-auto" onClick={() => print()}>
              <IconPrinter aria-hidden="true" />
              {t("ops.aggregation.receipt.print")}
            </Button>
          </div>
          <InlineError>{exportError}</InlineError>
        </>
      ) : null}
    </div>
  );
}

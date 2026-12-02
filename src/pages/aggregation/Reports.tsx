/**
 * Centre reports: what came in, what went out and what was lost over a period,
 * by variety, from the centre's own stock records — and a CSV of those records.
 * No charts or numbers that are not in the data.
 */
import { useMemo, useState } from "react";
import { IconDownload } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { nairobiToday } from "@/lib/format";
import { aggApi, num, personName, type StockTx } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Fact, Facts, OpsCard, Section, useLoad, useVarietyLabel } from "@/components/ops/kit";
import { CenterPicker, useMyCenter } from "@/components/ops/aggregation";
import "@/i18n/ns/ops";

const PERIODS = [7, 30, 90] as const;

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
}

function csvCell(v: unknown): string {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function AggregationReports() {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const { center, centers, error: centerError, reload: reloadCenters, select } = useMyCenter();
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);
  const [from, setFrom] = useState(() => daysAgo(30));
  const data = useLoad(
    async () => {
      const [txs, losses] = await Promise.all([
        aggApi.stockTransactions({ centerId: center?.id, limit: 500, dateFrom: from }),
        aggApi.losses({ centerId: center?.id, dateFrom: from }),
      ]);
      return { txs: txs.filter((x) => x.createdAt.slice(0, 10) >= from), losses };
    },
    [center?.id, from],
    !!center?.id,
  );

  const summary = useMemo(() => {
    const txs = data.data?.txs ?? [];
    const rows = new Map<string, { inKg: number; outKg: number; lostKg: number }>();
    const row = (v: string) => rows.get(v) ?? (rows.set(v, { inKg: 0, outKg: 0, lostKg: 0 }), rows.get(v)!);
    let turnedAway = 0;
    for (const x of txs) {
      if (x.type === "STOCK_IN" && x.status === "CONFIRMED") row(x.variety).inKg += num(x.quantity);
      if (x.type === "STOCK_IN" && x.status === "REJECTED") turnedAway += 1;
      if (x.type === "STOCK_OUT" && x.status !== "REJECTED") row(x.variety).outKg += num(x.quantity);
    }
    for (const l of data.data?.losses ?? []) row(l.variety).lostKg += num(l.quantity);
    const list = [...rows.entries()].map(([v, r]) => ({ variety: v, ...r }));
    return {
      list,
      inKg: list.reduce((s, r) => s + r.inKg, 0),
      outKg: list.reduce((s, r) => s + r.outKg, 0),
      lostKg: list.reduce((s, r) => s + r.lostKg, 0),
      turnedAway,
    };
  }, [data.data]);

  const download = () => {
    const header = [t("ops.common.when"), t("ops.aggregation.reports.movement"), t("ops.common.variety.label"), t("ops.common.quantity"), t("ops.common.status"), t("ops.common.farmer"), t("ops.common.buyer"), t("ops.common.order"), t("ops.aggregation.batchCode")];
    const lines = (data.data?.txs ?? []).map((x: StockTx) =>
      [
        f.dateTime(x.createdAt),
        x.type === "STOCK_OUT" ? t("ops.aggregation.reports.out") : t("ops.aggregation.reports.in"),
        variety(x.variety),
        num(x.quantity),
        t.dynamic(`ops.aggregation.txStatus.${String(x.status ?? "").toUpperCase()}`, undefined, ""),
        personName(x.farmer, x.farmerName ?? ""),
        x.buyerName ?? "",
        x.order?.orderNumber ?? "",
        x.batchId ?? "",
      ]
        .map(csvCell)
        .join(","),
    );
    const blob = new Blob([[header.map(csvCell).join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `stock-${center?.code ?? "centre"}-${from}-to-${nairobiToday()}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("ops.aggregation.reports.title")} description={center?.name} />
      <CenterPicker centers={centers} value={center?.id} onChange={select} />
      {centerError ? <ErrorState error={centerError} onRetry={reloadCenters} /> : null}
      <div role="group" aria-label={t("ops.aggregation.reports.period")} className="flex flex-wrap gap-2">
        {PERIODS.map((p) => (
          <Button key={p} variant={days === p ? "secondary" : "outline"} aria-pressed={days === p} onClick={() => {
            setDays(p);
            setFrom(daysAgo(p));
          }}>
            {t("ops.aggregation.reports.lastDays", { days: p })}
          </Button>
        ))}
      </div>
      {data.error ? (
        <ErrorState error={data.error} onRetry={data.reload} />
      ) : data.loading && !data.data ? (
        <SkeletonList count={2} />
      ) : summary.list.length === 0 ? (
        <EmptyState title={t("ops.aggregation.reports.empty")} />
      ) : (
        <>
          <OpsCard>
            <Facts>
              <Fact label={t("ops.aggregation.reports.received")}>{f.kg(summary.inKg)}</Fact>
              <Fact label={t("ops.aggregation.reports.released")}>{f.kg(summary.outKg)}</Fact>
              <Fact label={t("ops.aggregation.reports.lost")}>{f.kg(summary.lostKg)}</Fact>
              <Fact label={t("ops.aggregation.reports.turnedAway")}>{summary.turnedAway}</Fact>
            </Facts>
          </OpsCard>
          <Section id="by-variety" title={t("ops.aggregation.reports.byVariety")}>
            <div className="rounded-xl border border-border bg-card">
              <Table label={`${t("ops.aggregation.reports.byVariety")} – ${t("common.table.scrollHint")}`}>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">{t("ops.common.variety.label")}</TableHead>
                    <TableHead scope="col" className="text-right">{t("ops.aggregation.reports.received")}</TableHead>
                    <TableHead scope="col" className="text-right">{t("ops.aggregation.reports.released")}</TableHead>
                    <TableHead scope="col" className="text-right">{t("ops.aggregation.reports.lost")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {summary.list.map((r) => (
                    <TableRow key={r.variety}>
                      <TableCell className="text-base font-semibold">{variety(r.variety)}</TableCell>
                      <TableCell className="text-right text-base tabular-nums">{f.kg(r.inKg)}</TableCell>
                      <TableCell className="text-right text-base tabular-nums">{f.kg(r.outKg)}</TableCell>
                      <TableCell className="text-right text-base tabular-nums">{f.kg(r.lostKg)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Section>
          <Button variant="outline" className="w-full md:w-auto md:self-start" onClick={download}>
            <IconDownload aria-hidden="true" />
            {t("ops.aggregation.reports.download")}
          </Button>
        </>
      )}
    </div>
  );
}

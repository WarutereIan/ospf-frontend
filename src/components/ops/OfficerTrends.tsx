/**
 * Officer home, parity server only: 12-week trend of produce delivered to centres (one series, so
 * no legend box — the heading names it; the same numbers, with orders, are in a table below),
 * farmers by ward as labelled bars (values in text, sorted), and area-scoped CSV downloads.
 */
import { useState } from "react";
import { IconDownload } from "@tabler/icons-react";
import { useFormat, useLanguage, useT } from "@/i18n";
import { showSuccess } from "@/lib/toast";
import { nairobiToday } from "@/lib/format";
import { officerParityApi, type OfficerTrends as Trends } from "@/services/parityOpsApi";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineError, OpsCard, Section, useErrorText } from "@/components/ops/kit";
import { LazyDeskChart } from "@/components/ops/LazyDeskChart";
import "@/i18n/ns/ops";

export function OfficerTrends({ trends }: { trends: Trends }) {
  const t = useT();
  const f = useFormat();
  const weeks = trends.weeks ?? [];
  const wards = [...(trends.farmersByWard ?? [])].sort((a, b) => b.farmers - a.farmers);
  const maxWard = Math.max(1, ...wards.map((w) => w.farmers));
  const totalKg = weeks.reduce((s, w) => s + (Number(w.deliveredKg) || 0), 0);
  const rows = weeks.map((w) => ({ week: f.date(w.weekStart).replace(/\s\d{4}$/, ""), kg: Number(w.deliveredKg) || 0, orders: Number(w.orders) || 0, start: w.weekStart }));

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Section id="trend" title={t("ops.officer.trends.deliveredTitle")}>
        <OpsCard>
          {totalKg === 0 ? (
            <EmptyState title={t("ops.officer.trends.noDeliveries")} offlineAware={false} />
          ) : (
            <>
              <p className="text-base">{t("ops.officer.trends.deliveredTotal", { kg: f.kg(totalKg) })}</p>
              <LazyDeskChart
                kind="bar"
                data={rows}
                xKey="week"
                series={[{ key: "kg", label: t("ops.officer.trends.kgSeries") }]}
                label={t("ops.officer.trends.deliveredChartLabel", { kg: f.kg(totalKg) })}
                format={(v) => f.kg(v)}
                height={220}
                legend={false}
              />
            </>
          )}
          <details className="text-base">
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-primary">{t("ops.officer.trends.showTable")}</summary>
            <Table label={t("ops.officer.trends.deliveredTitle")}>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{t("ops.officer.trends.weekOf")}</TableHead>
                  <TableHead scope="col" className="text-right">
                    {t("ops.officer.trends.kgSeries")}
                  </TableHead>
                  <TableHead scope="col" className="text-right">
                    {t("ops.officer.trends.orders")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.start}>
                    <TableCell>{f.date(r.start)}</TableCell>
                    <TableCell className="text-right tabular-nums">{f.kg(r.kg)}</TableCell>
                    <TableCell className="text-right tabular-nums">{f.number(r.orders)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </details>
        </OpsCard>
      </Section>
      <Section id="wards" title={t("ops.officer.trends.wardsTitle")}>
        <OpsCard>
          {wards.length === 0 ? (
            <EmptyState title={t("ops.officer.trends.noWards")} offlineAware={false} />
          ) : (
            <ul className="flex flex-col gap-3" aria-label={t("ops.officer.trends.wardsTitle")}>
              {wards.map((w) => (
                <li key={w.ward || "-"} className="flex flex-col gap-1">
                  <span className="flex items-baseline justify-between gap-3 text-base">
                    <span className="min-w-0 break-words font-semibold">{w.ward || t("ops.officer.trends.noWardSet")}</span>
                    <span className="shrink-0 tabular-nums">{t("ops.officer.trends.farmers", { count: w.farmers })}</span>
                  </span>
                  <span aria-hidden="true" className="block h-2 w-full rounded-full bg-muted">
                    <span className="block h-2 rounded-full bg-primary" style={{ width: `${Math.max(2, (w.farmers / maxWard) * 100)}%` }} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </OpsCard>
      </Section>
    </div>
  );
}

const EXPORTS = ["farmers", "deliveries", "orders"] as const;

export function OfficerReports() {
  const t = useT();
  const { language } = useLanguage();
  const errorText = useErrorText();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const download = async (type: (typeof EXPORTS)[number]) => {
    setBusy(type);
    setError(null);
    try {
      const ok = await officerParityApi.exportCsv(type, `${type}-${nairobiToday()}.csv`, { lang: language });
      if (ok) showSuccess(t("ops.officer.reports.downloaded"));
      else setError(t("ops.common.notAvailableYet"));
    } catch (e) {
      setError(errorText(e, "ops.officer.reports.failed"));
    } finally {
      setBusy(null);
    }
  };
  return (
    <Section id="reports" title={t("ops.officer.reports.title")}>
      <OpsCard>
        <p className="text-base">{t("ops.officer.reports.body")}</p>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {EXPORTS.map((x) => (
            <Button key={x} variant="outline" className="w-full sm:w-auto" disabled={!!busy} onClick={() => download(x)}>
              <IconDownload aria-hidden="true" />
              {busy === x ? t("ops.officer.reports.preparing") : t(`ops.officer.reports.types.${x}`)}
            </Button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{t("ops.officer.reports.note")}</p>
        <InlineError>{error}</InlineError>
      </OpsCard>
    </Section>
  );
}

/**
 * Staff / admin — analytics for a period: orders, the value of orders, people
 * on the platform and stock, with the change against the previous period only
 * when there is something to compare ("–" otherwise), and a day-by-day table
 * that downloads as CSV (exactly the rows on screen).
 */
import { useState } from "react";
import { IconArrowDownRight, IconArrowUpRight, IconDownload } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { apiGet } from "@/lib/api-client";
import { downloadCsv } from "@/lib/csv";
import { nairobiToday } from "@/lib/format";
import { num } from "@/services/opsApi";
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

type Range = "week" | "month" | "quarter" | "year";
const RANGES: Range[] = ["week", "month", "quarter", "year"];
const quiet = { showErrorToast: false } as const;

interface Stats {
  totalRevenue?: number;
  totalOrders?: number;
  totalFarmers?: number;
  totalBuyers?: number;
  totalUsers?: number;
  totalStock?: number;
  averageOrderValue?: number;
  orderGrowthRate?: number;
  revenueGrowthRate?: number;
  userGrowthRate?: number;
  dateRange?: { start: string; end: string };
  /** Fix-round labels, when the server sends them (e.g. { totalRevenue: "Value of orders" }). */
  labels?: Record<string, string>;
}
interface TrendRow {
  date: string;
  revenue?: number;
  orders?: number;
  volume?: number;
  farmers?: number;
  buyers?: number;
  users?: number;
}

/** "Up 12% on the previous period" / "–" when there is nothing to compare. */
function Change({ rate }: { rate: number | undefined }) {
  const t = useT();
  const r = typeof rate === "number" && Number.isFinite(rate) ? Math.round(rate) : 0;
  if (r === 0) {
    return (
      <span className="text-sm font-normal text-muted-foreground">{t("ops.staff.analytics.noChange")}</span>
    );
  }
  const up = r > 0;
  const Icon = up ? IconArrowUpRight : IconArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-1 text-sm font-semibold ${up ? "text-success-ink" : "text-destructive-ink"}`}>
      <Icon aria-hidden="true" className="size-4" />
      {up ? t("ops.staff.analytics.up", { pct: Math.abs(r) }) : t("ops.staff.analytics.down", { pct: Math.abs(r) })}
    </span>
  );
}

export function Analytics() {
  const t = useT();
  const f = useFormat();
  const [range, setRange] = useState<Range>("month");
  const [now] = useState(() => Date.now());
  const data = useLoad(async () => {
    const [stats, trends] = await Promise.all([
      apiGet<Stats>("/analytics/dashboard-stats", { timeRange: range }, quiet),
      apiGet<TrendRow[]>("/analytics/trends", { timeRange: range }, quiet).catch(() => [] as TrendRow[]),
    ]);
    return { stats, trends: Array.isArray(trends) ? trends : [] };
  }, [range]);
  const s = data.data?.stats;
  const rows = [...(data.data?.trends ?? [])].sort((a, b) => (a.date < b.date ? 1 : -1));
  const valueLabel = s?.labels?.totalRevenue || t("ops.staff.analytics.orderValue");
  const chartRows = [...rows].reverse().map((r) => ({ day: f.date(r.date, false), orders: num(r.orders), value: num(r.revenue), farmers: num(r.farmers), buyers: num(r.buyers) }));

  const exportCsv = () =>
    downloadCsv(
      `analytics-${range}-${nairobiToday()}`,
      [t("ops.staff.analytics.day"), t("ops.staff.analytics.orders"), valueLabel, t("ops.staff.analytics.newFarmers"), t("ops.staff.analytics.newBuyers")],
      rows.map((r) => [r.date, num(r.orders), num(r.revenue), num(r.farmers), num(r.buyers)]),
    );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("ops.staff.analytics.title")}
        description={t("ops.staff.analytics.description")}
        actions={
          <Button variant="outline" className="w-full md:w-auto" disabled={rows.length === 0} onClick={exportCsv}>
            <IconDownload aria-hidden="true" />
            {t("ops.common.downloadCsv")}
          </Button>
        }
      />
      <Field className="sm:max-w-xs">
        <FieldLabel>{t("ops.common.period")}</FieldLabel>
        <OptionSelect value={range} onValueChange={(v) => setRange(v as Range)} options={RANGES.map((r) => ({ value: r, label: t(`ops.staff.analytics.ranges.${r}`) }))} />
      </Field>
      {data.error ? (
        <ErrorState error={data.error} onRetry={data.reload} />
      ) : !s ? (
        <SkeletonList count={2} />
      ) : (
        <>
          <OpsCard>
            {s.dateRange && (
              <p className="text-base text-muted-foreground">
                {t("ops.staff.analytics.between", { from: f.date(s.dateRange.start), to: f.date(Math.min(Date.parse(s.dateRange.end), now)) })}
              </p>
            )}
            <Facts className="sm:grid-cols-3">
              <Fact label={t("ops.staff.analytics.orders")}>
                <span className="flex flex-col gap-0.5">
                  <span className="text-2xl tabular-nums">{f.number(num(s.totalOrders))}</span>
                  <Change rate={s.orderGrowthRate} />
                </span>
              </Fact>
              <Fact label={valueLabel}>
                <span className="flex flex-col gap-0.5">
                  <span className="text-2xl tabular-nums">{f.money(num(s.totalRevenue))}</span>
                  <Change rate={s.revenueGrowthRate} />
                </span>
              </Fact>
              <Fact label={t("ops.staff.analytics.average")}>
                <span className="text-2xl tabular-nums">{num(s.averageOrderValue) > 0 ? f.money(num(s.averageOrderValue)) : t("ops.common.noComparison")}</span>
              </Fact>
            </Facts>
            <p className="text-sm text-muted-foreground">{s.labels?.totalRevenue ? null : t("ops.staff.analytics.valueNote")}</p>
          </OpsCard>
          <Section id="people" title={t("ops.staff.analytics.people")}>
            <OpsCard>
              <Facts className="sm:grid-cols-4">
                <Fact label={t("ops.staff.analytics.users")}>
                  <span className="flex flex-col gap-0.5">
                    <span>{f.number(num(s.totalUsers))}</span>
                    <Change rate={s.userGrowthRate} />
                  </span>
                </Fact>
                <Fact label={t("ops.staff.analytics.farmers")}>{f.number(num(s.totalFarmers))}</Fact>
                <Fact label={t("ops.staff.analytics.buyers")}>{f.number(num(s.totalBuyers))}</Fact>
                <Fact label={t("ops.staff.analytics.stock")}>{f.kg(num(s.totalStock))}</Fact>
              </Facts>
              <p className="text-sm text-muted-foreground">{t("ops.staff.analytics.peopleNote")}</p>
            </OpsCard>
          </Section>
          {rows.length > 0 && (
            <div className="grid gap-6 lg:grid-cols-2">
              <OpsCard>
                <h2 className="text-lg font-bold">{t("ops.staff.analytics.ordersChart")}</h2>
                <LazyDeskChart
                  label={t("ops.staff.analytics.ordersChart")}
                  data={chartRows}
                  xKey="day"
                  series={[
                    { key: "orders", label: t("ops.staff.analytics.orders") },
                    { key: "value", label: valueLabel, right: true },
                  ]}
                  format={(v, k) => (k === "value" ? f.money(v) : f.number(v))}
                />
              </OpsCard>
              <OpsCard>
                <h2 className="text-lg font-bold">{t("ops.staff.analytics.peopleChart")}</h2>
                <LazyDeskChart
                  kind="bar"
                  label={t("ops.staff.analytics.peopleChart")}
                  data={chartRows}
                  xKey="day"
                  series={[
                    { key: "farmers", label: t("ops.staff.analytics.newFarmers") },
                    { key: "buyers", label: t("ops.staff.analytics.newBuyers") },
                  ]}
                />
              </OpsCard>
            </div>
          )}
          <Section id="days" title={t("ops.staff.analytics.byDay")} count={rows.length}>
            <DataList<TrendRow>
              label={t("ops.staff.analytics.byDay")}
              items={rows}
              getKey={(r) => r.date}
              loading={data.loading}
              empty={<EmptyState title={t("ops.staff.analytics.noDays")} offlineAware={false} />}
              renderCard={(r) => (
                <OpsCard as="article">
                  <h3 className="text-lg font-bold">{f.date(r.date)}</h3>
                  <Facts>
                    <Fact label={t("ops.staff.analytics.orders")}>{f.number(num(r.orders))}</Fact>
                    <Fact label={valueLabel}>{f.money(num(r.revenue))}</Fact>
                    <Fact label={t("ops.staff.analytics.newFarmers")}>{f.number(num(r.farmers))}</Fact>
                    <Fact label={t("ops.staff.analytics.newBuyers")}>{f.number(num(r.buyers))}</Fact>
                  </Facts>
                </OpsCard>
              )}
              columns={[
                { id: "date", header: t("ops.staff.analytics.day"), cell: (r) => f.date(r.date) },
                { id: "orders", header: t("ops.staff.analytics.orders"), align: "right", cell: (r) => f.number(num(r.orders)) },
                { id: "value", header: valueLabel, align: "right", className: "whitespace-normal", cell: (r) => f.money(num(r.revenue)) },
                { id: "farmers", header: t("ops.staff.analytics.newFarmers"), align: "right", cell: (r) => f.number(num(r.farmers)) },
                { id: "buyers", header: t("ops.staff.analytics.newBuyers"), align: "right", cell: (r) => f.number(num(r.buyers)) },
              ]}
            />
          </Section>
        </>
      )}
    </div>
  );
}

/**
 * Officer home — "My area this week": farmers, what they sold and delivered in
 * the last 7 days, centre stock, and advice sent. Only numbers that are in the
 * data. On the parity server: 12-week trend (kg delivered, with a table of the same numbers),
 * farmers by ward, and CSV downloads scoped to the officer's area.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { IconSend, IconUsers } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { num, officerApi } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Fact, Facts, OpsCard, Section, useLoad } from "@/components/ops/kit";
import { OfficerTrends, OfficerReports } from "@/components/ops/OfficerTrends";
import type { OfficerTrends as TrendsData } from "@/services/parityOpsApi";
import "@/i18n/ns/ops";

type Activity = { type: string; id: string; farmerId: string; farmerName: string; subCounty?: string; activity?: string; value?: number; quantity?: number; date: string };
type CentreRow = { id: string; name: string; currentStock: number; totalCapacity: number };

const WEEK = 7 * 86_400_000;

type DashData = {
  dashboardMetrics?: { totalFarmers?: number; activeFarmers?: number };
  farmerActivity?: Activity[];
  farmerGrowth?: Array<{ period: string; newFarmers: number }>;
  centerPerformance?: { centerUtilization?: CentreRow[] };
  trends?: TrendsData;
};

export function OfficerDashboard() {
  const t = useT();
  const f = useFormat();
  const data = useLoad(async () => {
    const [dash, area, advisories] = await Promise.all([officerApi.dashboard(), officerApi.myArea(), officerApi.advisories(50).catch(() => [])]);
    return { dash, area, advisories };
  }, []);

  const [now] = useState(() => Date.now());
  const view = useMemo(() => {
    const d = data.data?.dash as DashData | undefined;
    if (!d) return null;
    const since = now - WEEK;
    const activity: Activity[] = Array.isArray(d.farmerActivity) ? d.farmerActivity : [];
    const week = activity.filter((a) => new Date(a.date).getTime() >= since);
    const listings = week.filter((a) => a.type === "listing");
    const orders = week.filter((a) => a.type === "order");
    const deliveries = week.filter((a) => a.type === "transaction");
    const growth: Array<{ period: string; newFarmers: number }> = Array.isArray(d.farmerGrowth) ? d.farmerGrowth : [];
    const advisoriesWeek = (data.data?.advisories ?? []).filter((a) => new Date(a.sentDate ?? a.createdAt).getTime() >= since);
    return {
      farmers: num(d.dashboardMetrics?.totalFarmers),
      active: num(d.dashboardMetrics?.activeFarmers),
      newThisMonth: num(growth[growth.length - 1]?.newFarmers),
      listings,
      listedKg: listings.reduce((s, a) => s + num(a.quantity), 0),
      orders,
      orderValue: orders.reduce((s, a) => s + num(a.value), 0),
      deliveries,
      deliveredKg: deliveries.reduce((s, a) => s + num(a.quantity), 0),
      centres: (d.centerPerformance?.centerUtilization ?? []) as CentreRow[],
      advisoriesWeek,
      week: [...week].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 10),
      trends: d.trends && Array.isArray(d.trends.weeks) ? d.trends : null,
    };
  }, [data.data, now]);

  const a = data.data?.area?.assignment;
  const areaName = a ? [a.ward, a.subCounty, a.county].filter(Boolean).join(", ") : "";
  const describe = (x: Activity) => {
    if (x.type === "listing") return t("ops.officer.home.activity.listing", { name: x.farmerName, kg: f.kg(x.quantity) });
    if (x.type === "order") return t("ops.officer.home.activity.order", { name: x.farmerName, kg: f.kg(x.quantity), amount: f.money(x.value) });
    return t("ops.officer.home.activity.delivery", { name: x.farmerName, kg: f.kg(x.quantity) });
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("ops.officer.home.title")}
        description={areaName ? t("ops.officer.home.area", { area: areaName }) : undefined}
        actions={
          <>
            <Link to="/dashboard/county-officer/advisory" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-base font-semibold text-primary-foreground hover:bg-primary-hover md:min-h-10">
              <IconSend aria-hidden="true" className="size-5" />
              {t("ops.officer.home.sendAdvice")}
            </Link>
            <Link to="/dashboard/county-officer/farmers" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-input/60 bg-card px-5 text-base font-semibold hover:bg-accent md:min-h-10">
              <IconUsers aria-hidden="true" className="size-5" />
              {t("ops.officer.home.findFarmer")}
            </Link>
          </>
        }
      />
      {data.error ? (
        <ErrorState error={data.error} onRetry={data.reload} />
      ) : !view ? (
        <SkeletonList count={3} />
      ) : (
        <>
          <OpsCard>
            <h2 className="text-xl font-bold">{t("ops.officer.home.thisWeek")}</h2>
            <Facts className="sm:grid-cols-4">
              <Fact big label={t("ops.officer.home.newListings")}>
                {view.listings.length} <span className="text-base font-normal text-muted-foreground">· {f.kg(view.listedKg)}</span>
              </Fact>
              <Fact big label={t("ops.officer.home.orders")}>
                {view.orders.length} <span className="text-base font-normal text-muted-foreground">· {f.money(view.orderValue)}</span>
              </Fact>
              <Fact big label={t("ops.officer.home.deliveries")}>
                {view.deliveries.length} <span className="text-base font-normal text-muted-foreground">· {f.kg(view.deliveredKg)}</span>
              </Fact>
              <Fact big label={t("ops.officer.home.adviceSent")}>{view.advisoriesWeek.length}</Fact>
            </Facts>
          </OpsCard>
          <div className="grid gap-6 lg:grid-cols-2">
            <Section id="farmers" title={t("ops.officer.home.farmers")}>
              <OpsCard>
                <Facts>
                  <Fact big label={t("ops.officer.home.registered")}>{f.number(view.farmers)}</Fact>
                  <Fact big label={t("ops.officer.home.activeFarmers")}>{f.number(view.active)}</Fact>
                  <Fact big label={t("ops.officer.home.newThisMonth")}>{f.number(view.newThisMonth)}</Fact>
                </Facts>
              </OpsCard>
            </Section>
            <Section id="centres" title={t("ops.officer.home.centres")}>
              {view.centres.length === 0 ? (
                <EmptyState title={t("ops.officer.home.noCentres")} offlineAware={false} />
              ) : (
                <div className="rounded-xl border border-border bg-card">
                  <Table label={t("ops.officer.home.centres")}>
                    <TableHeader>
                      <TableRow>
                        <TableHead scope="col">{t("ops.common.name")}</TableHead>
                        <TableHead scope="col" className="text-right">{t("ops.officer.home.inStock")}</TableHead>
                        <TableHead scope="col" className="text-right">{t("ops.officer.home.space")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {view.centres.map((c) => (
                        <TableRow key={c.id}>
                          <TableCell className="text-base font-semibold">{c.name}</TableCell>
                          <TableCell className="text-right text-base tabular-nums">{f.kg(c.currentStock)}</TableCell>
                          <TableCell className="text-right text-base tabular-nums">{f.kg(Math.max(0, num(c.totalCapacity) - num(c.currentStock)))}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </Section>
          </div>
          {view.trends && <OfficerTrends trends={view.trends} />}
          {view.trends && <OfficerReports />}
          <Section id="activity" title={t("ops.officer.home.recent")}>
            {view.week.length === 0 ? (
              <EmptyState title={t("ops.officer.home.quietWeek")} description={t("ops.officer.home.quietWeekBody")} offlineAware={false} />
            ) : (
              <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card">
                {view.week.map((x) => (
                  <li key={`${x.type}-${x.id}`} className="flex min-h-12 flex-wrap items-center justify-between gap-2 px-4 py-2">
                    <Link to={`/dashboard/county-officer/farmers/${x.farmerId}`} className="inline-flex min-h-11 items-center text-base text-foreground underline-offset-4 hover:underline">
                      {describe(x)}
                    </Link>
                    <span className="text-sm text-muted-foreground">{f.relativeDateTime(x.date)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </>
      )}
    </div>
  );
}

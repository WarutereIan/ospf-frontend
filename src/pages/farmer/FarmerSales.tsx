/**
 * My sales (farmer, under "More"): this month vs last, the last 6 months and
 * sales by variety, from GET /analytics/farmer `summary` (one request).
 */
import { IconChartBar } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonCard } from "@/components/ui/skeleton";
import { useT } from "@/i18n";
import { getSalesSummary } from "@/services/salesSummaryService";
import { SalesSummaryView } from "@/components/sales/SalesSummaryView";
import { useLoad, useVarietyLabel } from "@/components/farmer/farmer-utils";
import "@/i18n/ns/farmer";

export function FarmerSales() {
  const t = useT();
  const variety = useVarietyLabel();
  const { data, error, loading, reload } = useLoad((signal) => getSalesSummary("farmer", signal), []);
  const empty = data && data.months.every((m) => m.amount === 0 && m.kg === 0) && data.thisMonth.amount === 0;
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col">
      <PageHeader title={t("farmer.sales.title")} description={t("farmer.sales.description")} />
      {error && data === undefined ? (
        <ErrorState error={error} message={t("farmer.common.loadFailed")} onRetry={reload} />
      ) : data === undefined || (loading && !data) ? (
        <div className="flex flex-col gap-3" aria-busy="true">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : data === null ? (
        <EmptyState icon={IconChartBar} title={t("farmer.sales.notAvailable")} offlineAware={false} />
      ) : empty ? (
        <EmptyState icon={IconChartBar} title={t("farmer.sales.empty")} description={t("farmer.sales.emptyBody")} />
      ) : (
        <SalesSummaryView
          summary={data}
          labels={{
            thisMonth: t("farmer.sales.thisMonth"),
            lastMonth: t("farmer.sales.lastMonth"),
            amountLabel: t("farmer.sales.amount"),
            kgLabel: t("farmer.sales.kg"),
            ordersLabel: (n) => t("farmer.sales.orders", { count: n }),
            vsLastMonth: (d) => t("farmer.sales.vsLast", { delta: d }),
            sameAsLast: t("farmer.sales.same"),
            noLastMonth: t("farmer.sales.noLast"),
            monthsTitle: t("farmer.sales.monthsTitle"),
            monthsCaption: t("farmer.sales.monthsCaption"),
            showTable: t("farmer.sales.showTable"),
            monthCol: t("farmer.sales.month"),
            byVarietyTitle: t("farmer.sales.byVariety"),
            byVarietyEmpty: t("farmer.sales.byVarietyEmpty"),
            measureLabel: t("farmer.sales.measure"),
            measureMoney: t("farmer.sales.measureMoney"),
            measureKg: t("farmer.sales.measureKg"),
            variety: (code) => variety(code),
            upIsGood: true,
          }}
        />
      )}
    </div>
  );
}

export default FarmerSales;

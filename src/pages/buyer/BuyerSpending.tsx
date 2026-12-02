/**
 * Spending (buyer, under "More"): this month vs last, the last 6 months and
 * spending by variety, from GET /analytics/buyer `summary` (one request).
 */
import { IconChartBar } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonCard } from "@/components/ui/skeleton";
import { useLoad } from "@/hooks/useLoad";
import { useT } from "@/i18n";
import { getSalesSummary } from "@/services/salesSummaryService";
import { SalesSummaryView } from "@/components/sales/SalesSummaryView";
import { MoneyStatus } from "@/components/sales/MoneyStatus";
import { useBuyerLabels } from "./shared/ui";
import "@/i18n/ns/buyer";

export function BuyerSpending() {
  const t = useT();
  const labels = useBuyerLabels();
  const { data, error, loading, reload } = useLoad(() => getSalesSummary("buyer"), []);
  const empty = data && data.months.every((m) => m.amount === 0 && m.kg === 0) && data.thisMonth.amount === 0;
  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader title={t("buyer.spending.title")} description={t("buyer.spending.description")} />
      {error !== undefined && data === undefined ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && data === undefined ? (
        <div className="flex flex-col gap-3" aria-busy="true">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : data === null || data === undefined ? (
        <EmptyState icon={IconChartBar} title={t("buyer.spending.notAvailable")} offlineAware={false} />
      ) : empty ? (
        <EmptyState icon={IconChartBar} title={t("buyer.spending.empty")} description={t("buyer.spending.emptyBody")} />
      ) : (
        <div className="flex flex-col gap-6">
          {data.money && (
            <div className="flex flex-col gap-2">
              <MoneyStatus
                confirmed={data.money.confirmedThisMonth}
                waiting={data.money.waiting}
                confirmedLabel={t("buyer.a3.money.confirmed")}
                waitingLabel={t("buyer.a3.money.waiting")}
              />
              <p className="text-base text-muted-foreground">{t("buyer.a3.money.ordersNote")}</p>
            </div>
          )}
          <SalesSummaryView
            summary={data}
            labels={{
              thisMonth: t("buyer.spending.thisMonth"),
              lastMonth: t("buyer.spending.lastMonth"),
              amountLabel: data.money ? t("buyer.a3.money.ordersAmount") : t("buyer.spending.amount"),
              kgLabel: t("buyer.spending.kg"),
              ordersLabel: (n) => t("buyer.spending.orders", { count: n }),
              vsLastMonth: (d) => t("buyer.spending.vsLast", { delta: d }),
              sameAsLast: t("buyer.spending.same"),
              noLastMonth: t("buyer.spending.noLast"),
              monthsTitle: t("buyer.spending.monthsTitle"),
              monthsCaption: t("buyer.spending.monthsCaption"),
              showTable: t("buyer.spending.showTable"),
              monthCol: t("buyer.spending.month"),
              byVarietyTitle: t("buyer.spending.byVariety"),
              byVarietyEmpty: t("buyer.spending.byVarietyEmpty"),
              measureLabel: t("buyer.spending.measure"),
              measureMoney: t("buyer.spending.measureMoney"),
              measureKg: t("buyer.spending.measureKg"),
              variety: (code) => labels.variety(code),
              upIsGood: false,
            }}
          />
        </div>
      )}
    </div>
  );
}

export default BuyerSpending;

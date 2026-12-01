/**
 * Earnings: completed jobs with the price agreed with the customer, and totals.
 * Uses GET /transport/earnings; on an older backend the same numbers are
 * worked out from the transporter's own completed jobs.
 */
import { useAuth } from "@/contexts/AuthContext";
import { useFormat, useT } from "@/i18n";
import { num, transportApi, type EarningsJob, type TransportEarnings } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Money } from "@/components/ui/money";
import { Fact, Facts, OpsCard, useLoad } from "@/components/ops/kit";
import "@/i18n/ns/ops";

function sameMonth(d: string | null | undefined): boolean {
  if (!d) return false;
  const x = new Date(d);
  const now = new Date();
  return x.getFullYear() === now.getFullYear() && x.getMonth() === now.getMonth();
}

export function TransporterEarnings() {
  const t = useT();
  const f = useFormat();
  const { user } = useAuth();
  const data = useLoad(async (): Promise<TransportEarnings> => {
    const e = await transportApi.earnings();
    if (e) return e;
    const done = (await transportApi.requests()).filter((r) => r.providerId === user?.id && r.status === "COMPLETED");
    const jobs: EarningsJob[] = done.map((r) => ({
      id: r.id,
      requestNumber: r.requestNumber,
      orderNumber: r.order?.orderNumber,
      agreedCost: r.agreedCost,
      completedAt: r.actualDelivery,
      pickupLocation: r.pickupLocation,
      deliveryLocation: r.deliveryLocation,
    }));
    const month = jobs.filter((j) => sameMonth(j.completedAt));
    return {
      totals: {
        completedJobs: jobs.length,
        jobsWithPrice: jobs.filter((j) => num(j.agreedCost) > 0).length,
        totalAgreedCost: jobs.reduce((s, j) => s + num(j.agreedCost), 0),
        thisMonth: { completedJobs: month.length, totalAgreedCost: month.reduce((s, j) => s + num(j.agreedCost), 0) },
      },
      jobs,
    };
  }, [user?.id]);
  const totals = data.data?.totals;
  const jobs = data.data?.jobs ?? [];
  const when = (j: EarningsJob) => j.completedAt ?? j.actualDelivery ?? j.updatedAt;
  const noPrice = totals ? totals.completedJobs - totals.jobsWithPrice : 0;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("ops.transport.earnings.title")} description={t("ops.transport.earnings.description")} />
      {totals && (
        <OpsCard>
          <Facts>
            <Fact label={t("ops.common.thisMonth")}>
              <Money amount={totals.thisMonth?.totalAgreedCost ?? 0} size="xl" />
              <span className="block text-sm font-normal text-muted-foreground">
                {t("ops.transport.earnings.jobs", { count: totals.thisMonth?.completedJobs ?? 0 })}
              </span>
            </Fact>
            <Fact label={t("ops.transport.earnings.allTime")}>
              <Money amount={totals.totalAgreedCost} size="lg" />
              <span className="block text-sm font-normal text-muted-foreground">{t("ops.transport.earnings.jobs", { count: totals.completedJobs })}</span>
            </Fact>
          </Facts>
          {noPrice > 0 && <p className="text-sm text-muted-foreground">{t("ops.transport.earnings.noPriceNote", { count: noPrice })}</p>}
          <p className="text-sm text-muted-foreground">{t("ops.transport.earnings.honest")}</p>
        </OpsCard>
      )}
      <DataList<EarningsJob>
        label={t("ops.transport.earnings.list")}
        items={jobs}
        getKey={(j) => j.id}
        loading={data.loading}
        error={data.error || undefined}
        onRetry={data.reload}
        empty={<EmptyState title={t("ops.transport.earnings.empty")} description={t("ops.transport.earnings.emptyBody")} />}
        renderCard={(j) => (
          <OpsCard as="article">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-lg font-bold tabular-nums">{j.orderNumber ?? j.requestNumber}</p>
                <p className="text-base text-muted-foreground">{[j.pickupLocation, j.deliveryLocation].filter(Boolean).join(" → ")}</p>
                {when(j) && <p className="text-sm text-muted-foreground">{f.date(when(j))}</p>}
              </div>
              {num(j.agreedCost) > 0 ? <Money amount={j.agreedCost} /> : <span className="text-base text-muted-foreground">{t("ops.transport.earnings.noPrice")}</span>}
            </div>
          </OpsCard>
        )}
        columns={[
          { id: "ref", header: t("ops.transport.earnings.job"), cell: (j) => j.orderNumber ?? j.requestNumber ?? "" },
          { id: "route", header: t("ops.transport.earnings.route"), cell: (j) => [j.pickupLocation, j.deliveryLocation].filter(Boolean).join(" → ") },
          { id: "date", header: t("ops.transport.earnings.finished"), cell: (j) => (when(j) ? f.date(when(j)) : "") },
          {
            id: "amount",
            header: t("ops.transport.jobs.agreedPrice"),
            align: "right",
            cell: (j) => (num(j.agreedCost) > 0 ? <Money amount={j.agreedCost} size="sm" /> : t("ops.transport.earnings.noPrice")),
          },
        ]}
      />
    </div>
  );
}

/**
 * Farmer payments (More → Payments): money buyers say they sent and what the
 * farmer confirmed. Cards on phones, a table from md up. The platform never
 * holds money, so the words are "says they paid" / "you confirmed".
 */
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/ui/page-header";
import { DataList, type DataColumn } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusChip } from "@/components/ui/status-chip";
import { Money } from "@/components/ui/money";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useFormat, useT } from "@/i18n";
import { PATHS } from "@/lib/navigation";
import { USSD_CODE } from "@/lib/config";
import { normalizeStatus } from "@/lib/status";
import { cn } from "@/lib/utils";
import { getMyPayments, type FarmerPayment } from "@/services/farmerService";
import { useLoad } from "@/components/farmer/farmer-utils";
import { HowDoI } from "@/help/HowDoI";
import "@/i18n/ns/farmer";

const orderLink = (p: FarmerPayment) => (p.order ? `${PATHS.farmerOrders}/${encodeURIComponent(p.order.id)}` : null);
const needsCheck = (p: FarmerPayment) => normalizeStatus(p.status) === "SECURED";

function PaymentCard({ payment }: { payment: FarmerPayment }) {
  const t = useT();
  const f = useFormat();
  const link = orderLink(payment);
  const check = needsCheck(payment);
  return (
    <div className={cn("flex flex-col gap-2 rounded-xl bg-card p-4", check ? "border-2 border-warning" : "border border-border")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-muted-foreground tabular-nums">{payment.order?.orderNumber}</span>
        <StatusChip kind="payment" status={payment.status} />
      </div>
      <Money amount={payment.amount} size="xl" />
      {payment.payerName && <p className="text-base font-semibold">{t("farmer.payments.from", { name: payment.payerName })}</p>}
      <p className="text-base">
        {payment.transactionReference ? (
          <>
            {t("farmer.common.mpesaCode")}: <span className="font-semibold tracking-wide tabular-nums wrap-anywhere">{payment.transactionReference}</span>
          </>
        ) : (
          <span className="text-muted-foreground">{t("farmer.payments.noCode")}</span>
        )}
      </p>
      <p className="text-sm text-muted-foreground">
        {payment.farmerConfirmedAt
          ? t("farmer.payments.confirmedOn", { date: f.date(payment.farmerConfirmedAt) })
          : t("farmer.payments.declared", { date: f.date(payment.confirmedAt ?? payment.createdAt) })}
      </p>
      {link && (
        <Button variant={check ? "default" : "outline"} className="mt-1 w-full sm:w-auto sm:self-start" nativeButton={false} render={<Link to={link} />}>
          {check ? t("farmer.payments.checkAction") : t("farmer.common.seeOrder")}
        </Button>
      )}
    </div>
  );
}

export function FarmerPayments() {
  const t = useT();
  const f = useFormat();
  const { user } = useAuth();
  const { data, error, loading, reload } = useLoad((signal) => getMyPayments(signal), []);

  // Money to this farmer for marketplace orders (newest first; "check" first).
  const payments = (data ?? [])
    .filter((p) => (!p.payeeId || p.payeeId === user?.id) && (p.order || p.orderType === "marketplace"))
    .sort((a, b) => Number(needsCheck(b)) - Number(needsCheck(a)) || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const columns: DataColumn<FarmerPayment>[] = [
    {
      id: "order",
      header: t("farmer.payments.columns.order"),
      cell: (p) => {
        const link = orderLink(p);
        return link ? (
          <Link to={link} className="font-semibold text-primary underline-offset-4 hover:underline">
            {p.order?.orderNumber}
          </Link>
        ) : null;
      },
    },
    { id: "from", header: t("farmer.payments.columns.from"), cell: (p) => p.payerName ?? "" },
    { id: "amount", header: t("farmer.payments.columns.amount"), cell: (p) => <Money amount={p.amount} size="sm" />, align: "right" },
    { id: "code", header: t("farmer.payments.columns.code"), cell: (p) => p.transactionReference ?? t("farmer.payments.noCode"), priority: 2 },
    { id: "status", header: t("farmer.payments.columns.status"), cell: (p) => <StatusChip kind="payment" status={p.status} size="sm" /> },
    { id: "date", header: t("farmer.payments.columns.date"), cell: (p) => f.date(p.farmerConfirmedAt ?? p.confirmedAt ?? p.createdAt), priority: 2 },
  ];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col">
      <PageHeader title={t("farmer.payments.title")} description={t("farmer.payments.description")} />
      <HowDoI guides={["confirm-payment", "farmer-payments"]} />
      <DataList
        label={t("farmer.payments.listLabel")}
        items={payments}
        getKey={(p) => p.id}
        columns={columns}
        renderCard={(p) => <PaymentCard payment={p} />}
        loading={loading && !data}
        error={error && !data ? error : undefined}
        errorMessage={t("farmer.common.loadFailed")}
        onRetry={reload}
        empty={<EmptyState title={t("farmer.payments.emptyTitle")} description={t("farmer.payments.emptyBody", { code: USSD_CODE })} />}
      />
    </div>
  );
}

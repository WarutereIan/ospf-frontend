import { useMemo } from "react";
import { useLoad } from "@/hooks/useLoad";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusChip } from "@/components/ui/status-chip";
import { Money } from "@/components/ui/money";
import { useFormat, useT } from "@/i18n";
import type { StatusTone } from "@/lib/status";
import { normalizeStatus } from "@/lib/status";
import { getPayments, type Payment } from "@/services/buyerService";
import { orderPath } from "./shared/stage";
import { HowDoI } from "@/help/HowDoI";
import "@/i18n/ns/buyer";

const TONE: Record<string, StatusTone> = {
  PENDING: "warning",
  SECURED: "info",
  CONFIRMED_BY_FARMER: "success",
  RELEASED: "success",
  COMPLETED: "success",
  REFUNDED: "neutral",
  DISPUTED: "danger",
  FAILED: "danger",
};

/** Payments (under More): one row per payment with its M-Pesa code. One request. */
export function BuyerPayments() {
  const t = useT();
  const f = useFormat();
  const { data, error, loading, reload: load } = useLoad(getPayments, []);
  const payments = useMemo(
    () =>
      (data ?? [])
        .filter((p) => p.orderId || p.order)
        .sort((a, b) => Date.parse(b.paymentDate ?? b.createdAt) - Date.parse(a.paymentDate ?? a.createdAt)),
    [data],
  );

  const totals = useMemo(() => {
    let confirmed = 0;
    let waiting = 0;
    for (const p of payments) {
      const s = normalizeStatus(p.status);
      if (s === "CONFIRMED_BY_FARMER" || s === "RELEASED" || s === "COMPLETED") confirmed += p.amount;
      else if (s === "SECURED") waiting += p.amount;
    }
    return { confirmed, waiting };
  }, [payments]);

  const statusLabel = (p: Payment) => t.dynamic(`buyer.payments.statuses.${normalizeStatus(p.status)}`, undefined, t("status.unknown"));
  const chip = (p: Payment) => <StatusChip tone={TONE[normalizeStatus(p.status)] ?? "info"} label={statusLabel(p)} />;
  const method = (p: Payment) => t.dynamic(`buyer.payments.methods.${normalizeStatus(p.method)}`, undefined, "");
  const ref = (p: Payment) => p.order?.orderNumber ?? "";
  const when = (p: Payment) => f.date(p.paymentDate ?? p.createdAt);
  const orderLink = (p: Payment) =>
    p.orderId && ref(p) ? (
      <Link to={orderPath(p.orderId)} className="font-semibold text-primary underline-offset-4 hover:underline">
        {ref(p)}
      </Link>
    ) : (
      ref(p) || "—"
    );

  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader title={t("buyer.payments.title")} description={t("buyer.payments.description")} />
      <HowDoI guides={["buyer-payments", "buyer-pay"]} />
      {!loading && error === undefined && payments.length > 0 && (
        <div className="mb-4 flex flex-col gap-1 text-base sm:flex-row sm:gap-6">
          <p className="font-semibold text-success-ink">{t("buyer.payments.totalConfirmed", { amount: f.money(totals.confirmed) })}</p>
          {totals.waiting > 0 && <p className="font-semibold text-foreground">{t("buyer.payments.totalWaiting", { amount: f.money(totals.waiting) })}</p>}
        </div>
      )}
      <DataList<Payment>
        label={t("buyer.payments.listLabel")}
        items={payments}
        getKey={(p) => p.id}
        loading={loading}
        error={error}
        onRetry={load}
        empty={<EmptyState title={t("buyer.payments.emptyTitle")} description={t("buyer.payments.emptyBody")} />}
        columns={[
          { id: "date", header: t("buyer.payments.columns.date"), cell: when },
          { id: "order", header: t("buyer.payments.columns.order"), cell: orderLink },
          { id: "farmer", header: t("buyer.payments.columns.farmer"), cell: (p) => p.payeeName || "—", priority: 2 },
          { id: "amount", header: t("buyer.payments.columns.amount"), cell: (p) => <Money amount={p.amount} size="sm" />, align: "right" },
          {
            id: "code",
            header: t("buyer.payments.columns.code"),
            cell: (p) => (
              <span className="font-semibold tracking-wide tabular-nums wrap-anywhere">
                {p.transactionReference || t("buyer.payments.noCode")}
                {method(p) && <span className="block text-sm font-normal tracking-normal text-muted-foreground">{method(p)}</span>}
              </span>
            ),
          },
          { id: "status", header: t("buyer.payments.columns.status"), cell: chip },
        ]}
        renderCard={(p) => (
          <article className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <Money amount={p.amount} size="lg" />
              <span className="text-sm text-muted-foreground">{t("buyer.payments.paidOn", { date: when(p) })}</span>
            </div>
            <p className="text-base">
              {p.transactionReference ? (
                <span className="font-semibold tracking-wide">{t("buyer.payments.code", { code: p.transactionReference })}</span>
              ) : (
                <span className="text-muted-foreground">{t("buyer.payments.noCode")}</span>
              )}
              {method(p) && <span className="text-muted-foreground"> · {method(p)}</span>}
            </p>
            <p className="text-base text-muted-foreground">
              {p.payeeName && <>{t("buyer.payments.toFarmer", { name: p.payeeName })} · </>}
              {ref(p) && p.orderId ? (
                <Link to={orderPath(p.orderId)} className="inline-flex min-h-12 items-center font-semibold text-primary underline-offset-4 hover:underline">
                  {t("buyer.payments.forOrder", { ref: ref(p) })}
                </Link>
              ) : null}
            </p>
            <div>{chip(p)}</div>
          </article>
        )}
      />
    </div>
  );
}

export default BuyerPayments;

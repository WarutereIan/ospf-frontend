/**
 * Sales: one definition everywhere — sales are orders you marked as paid.
 * Totals for this month and all time, money still to collect, best sellers,
 * and the paid orders themselves. One request (your orders).
 */
import { useMemo } from "react";
import { useFormat, useT } from "@/i18n";
import { inputApi, num, personName, type InputOrderRow } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Money } from "@/components/ui/money";
import { Fact, Facts, OpsCard, Section, useLoad } from "@/components/ops/kit";
import { useUnitQty } from "@/components/ops/inputs";
import "@/i18n/ns/ops";

function inMonth(d: string | null | undefined) {
  if (!d) return false;
  const x = new Date(d);
  const n = new Date();
  return x.getFullYear() === n.getFullYear() && x.getMonth() === n.getMonth();
}

export default function InputProviderDashboard() {
  const t = useT();
  const f = useFormat();
  const qty = useUnitQty();
  const list = useLoad(() => inputApi.orders(), []);
  const s = useMemo(() => {
    const all = list.data ?? [];
    const paid = all.filter((o) => o.paymentStatus === "PAID");
    const month = paid.filter((o) => inMonth(o.paidAt ?? o.createdAt));
    const toCollect = all.filter((o) => o.paymentStatus === "PENDING" && !["CANCELLED", "REJECTED", "PENDING"].includes(o.status));
    const byProduct = new Map<string, { name: string; amount: number; orders: number }>();
    for (const o of paid) {
      const key = o.input?.id ?? o.input?.name ?? "";
      const row = byProduct.get(key) ?? { name: o.input?.name ?? "", amount: 0, orders: 0 };
      row.amount += num(o.totalAmount);
      row.orders += 1;
      byProduct.set(key, row);
    }
    const sum = (xs: InputOrderRow[]) => xs.reduce((a, o) => a + num(o.totalAmount), 0);
    return {
      paid: [...paid].sort((a, b) => new Date(b.paidAt ?? b.createdAt).getTime() - new Date(a.paidAt ?? a.createdAt).getTime()),
      total: sum(paid),
      month: sum(month),
      monthCount: month.length,
      toCollect: sum(toCollect),
      toCollectCount: toCollect.length,
      best: [...byProduct.values()].sort((a, b) => b.amount - a.amount).slice(0, 5),
    };
  }, [list.data]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("ops.inputs.sales.title")} description={t("ops.inputs.sales.definition")} />
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
        list.data && (
          <OpsCard>
            <Facts>
              <Fact label={t("ops.common.thisMonth")}>
                <Money amount={s.month} size="xl" />
                <span className="block text-sm font-normal text-muted-foreground">{t("ops.inputs.sales.orders", { count: s.monthCount })}</span>
              </Fact>
              <Fact label={t("ops.inputs.sales.allTime")}>
                <Money amount={s.total} size="lg" />
                <span className="block text-sm font-normal text-muted-foreground">{t("ops.inputs.sales.orders", { count: s.paid.length })}</span>
              </Fact>
              <Fact label={t("ops.inputs.sales.toCollect")} className="col-span-2">
                <Money amount={s.toCollect} />
                <span className="block text-sm font-normal text-muted-foreground">{t("ops.inputs.sales.toCollectHint", { count: s.toCollectCount })}</span>
              </Fact>
            </Facts>
          </OpsCard>
        )
      )}
      {s.best.length > 0 && (
        <Section id="best" title={t("ops.inputs.sales.best")}>
          <ol className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card">
            {s.best.map((b) => (
              <li key={b.name} className="flex min-h-12 items-center justify-between gap-3 px-4 py-2">
                <span className="min-w-0">
                  <span className="block text-base font-semibold">{b.name}</span>
                  <span className="text-sm text-muted-foreground">{t("ops.inputs.sales.orders", { count: b.orders })}</span>
                </span>
                <Money amount={b.amount} size="sm" />
              </li>
            ))}
          </ol>
        </Section>
      )}
      <Section id="paid" title={t("ops.inputs.sales.paidOrders")}>
        <DataList<InputOrderRow>
          label={t("ops.inputs.sales.paidOrders")}
          items={s.paid}
          getKey={(o) => o.id}
          loading={list.loading}
          empty={<EmptyState title={t("ops.inputs.sales.empty")} description={t("ops.inputs.sales.emptyBody")} />}
          renderCard={(o) => (
            <OpsCard as="article">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-lg font-bold">{personName(o.farmer, t("ops.common.unknownFarmer"))}</p>
                  <p className="text-base">
                    {o.input?.name} · {qty(o.quantity, o.unit ?? o.input?.unit)}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {[o.orderNumber, o.paidAt ? f.date(o.paidAt) : null, o.paymentReference].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <Money amount={o.totalAmount} />
              </div>
            </OpsCard>
          )}
          columns={[
            { id: "ref", header: t("ops.common.order"), cell: (o) => o.orderNumber },
            { id: "farmer", header: t("ops.common.farmer"), cell: (o) => personName(o.farmer, t("ops.common.unknownFarmer")) },
            { id: "item", header: t("ops.inputs.orders.item"), cell: (o) => `${o.input?.name ?? ""} · ${qty(o.quantity, o.unit ?? o.input?.unit)}` },
            { id: "date", header: t("ops.inputs.orders.paidOn"), cell: (o) => (o.paidAt ? f.date(o.paidAt) : "") },
            { id: "code", header: t("ops.inputs.orders.mpesaCode"), cell: (o) => o.paymentReference ?? "", priority: 2 },
            { id: "amount", header: t("ops.common.total"), cell: (o) => <Money amount={o.totalAmount} size="sm" />, align: "right" },
          ]}
        />
      </Section>
    </div>
  );
}

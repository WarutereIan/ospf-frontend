/**
 * Input provider payments: the money farmers paid you for inputs, and what is still to collect.
 * Payments are manual — farmers pay you directly (M-Pesa or cash) and you mark the order paid —
 * so the page says that plainly. "To collect" cards act directly (Mark paid, with the optional
 * M-Pesa code). One request (your input orders).
 */
import { useMemo, useState } from "react";
import { useFormat, useT } from "@/i18n";
import { inputApi, num, personName, type InputOrderRow } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { Money } from "@/components/ui/money";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { StatusChip } from "@/components/ui/status-chip";
import { Fact, Facts, OpsCard, useLoad } from "@/components/ops/kit";
import { ChoiceChips } from "@/components/ops/agg-grading";
import { InputOrderCard, InputOrderDialog, useUnitQty } from "@/components/ops/inputs";
import "@/i18n/ns/ops";

type View = "received" | "toCollect";
const NOT_OWED = ["PENDING", "CANCELLED", "REJECTED"];

function inThisMonth(d: string | null | undefined): boolean {
  if (!d) return false;
  const x = new Date(new Date(d).getTime() + 3 * 3_600_000).toISOString().slice(0, 7);
  return x === new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 7);
}

export default function InputPayments() {
  const t = useT();
  const f = useFormat();
  const qty = useUnitQty();
  const list = useLoad(() => inputApi.orders(), []);
  const [view, setView] = useState<View | null>(null);
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const s = useMemo(() => {
    const all = list.data ?? [];
    const received = all
      .filter((o) => String(o.paymentStatus ?? "").toUpperCase() === "PAID")
      .sort((a, b) => new Date(b.paidAt ?? b.updatedAt ?? b.createdAt).getTime() - new Date(a.paidAt ?? a.updatedAt ?? a.createdAt).getTime());
    // Owed once accepted; the farmer pays when collecting or on delivery.
    const toCollect = all
      .filter((o) => String(o.paymentStatus ?? "").toUpperCase() !== "PAID" && !NOT_OWED.includes(String(o.status).toUpperCase()))
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    const sum = (xs: InputOrderRow[]) => xs.reduce((n, o) => n + num(o.totalAmount), 0);
    const month = received.filter((o) => inThisMonth(o.paidAt ?? o.updatedAt));
    return { received, toCollect, receivedTotal: sum(received), monthTotal: sum(month), monthCount: month.length, toCollectTotal: sum(toCollect) };
  }, [list.data]);

  // Default: what still needs collecting, when there is any.
  const shown: View = view ?? (s.toCollect.length > 0 ? "toCollect" : "received");
  const q = search.trim().toLowerCase();
  const match = (o: InputOrderRow) =>
    !q ||
    personName(o.farmer, "").toLowerCase().includes(q) ||
    String(o.orderNumber ?? "").toLowerCase().includes(q) ||
    String(o.paymentReference ?? "").toLowerCase().includes(q) ||
    String(o.input?.name ?? "").toLowerCase().includes(q);
  const rows = (shown === "received" ? s.received : s.toCollect).filter(match);
  const selected = (list.data ?? []).find((o) => o.id === openId) ?? null;
  const replace = (o: InputOrderRow) => list.setData((prev) => prev?.map((x) => (x.id === o.id ? o : x)));

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("ops.inputs.payments.title")} description={t("ops.inputs.payments.description")} />
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : list.loading && !list.data ? (
        <SkeletonList count={3} />
      ) : (
        <>
          <OpsCard>
            <Facts>
              <Fact label={t("ops.inputs.payments.receivedMonth")}>
                <Money amount={s.monthTotal} size="xl" />
                <span className="block text-sm font-normal text-muted-foreground">{t("ops.inputs.sales.orders", { count: s.monthCount })}</span>
              </Fact>
              <Fact label={t("ops.inputs.payments.toCollect")}>
                <Money amount={s.toCollectTotal} size="lg" />
                <span className="block text-sm font-normal text-muted-foreground">{t("ops.inputs.payments.ordersOwed", { count: s.toCollect.length })}</span>
              </Fact>
              <Fact label={t("ops.inputs.payments.receivedAll")} className="col-span-2">
                <Money amount={s.receivedTotal} />
              </Fact>
            </Facts>
            <p className="text-sm text-muted-foreground">{t("ops.inputs.payments.honest")}</p>
          </OpsCard>

          <ChoiceChips
            label={t("ops.common.show")}
            value={shown}
            onChange={(v) => setView(v ?? "received")}
            options={[
              { value: "toCollect", label: t("ops.inputs.payments.views.toCollect", { count: s.toCollect.length }) },
              { value: "received", label: t("ops.inputs.payments.views.received", { count: s.received.length }) },
            ]}
          />
          <Field>
            <FieldLabel>{t("ops.common.searchLabel")}</FieldLabel>
            <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("ops.inputs.payments.searchPlaceholder")} />
          </Field>

          {shown === "toCollect" ? (
            rows.length === 0 ? (
              <EmptyState
                title={q ? t("ops.inputs.orders.noMatch") : t("ops.inputs.payments.noneOwed")}
                description={q ? undefined : t("ops.inputs.payments.noneOwedBody")}
                offlineAware={false}
              />
            ) : (
              <ul className="flex flex-col gap-3" aria-label={t("ops.inputs.payments.toCollect")}>
                {rows.map((o) => (
                  <li key={o.id}>
                    <InputOrderCard order={o} onOpen={() => setOpenId(o.id)} onChanged={replace} />
                  </li>
                ))}
              </ul>
            )
          ) : (
            <DataList<InputOrderRow>
              label={t("ops.inputs.payments.received")}
              items={rows}
              getKey={(o) => o.id}
              empty={
                <EmptyState
                  title={q ? t("ops.inputs.orders.noMatch") : t("ops.inputs.payments.noneReceived")}
                  description={q ? undefined : t("ops.inputs.payments.noneReceivedBody")}
                  offlineAware={false}
                />
              }
              renderCard={(o) => (
                <OpsCard as="article">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-lg font-bold">{personName(o.farmer, t("ops.common.unknownFarmer"))}</h2>
                      <p className="text-base">
                        {o.input?.name} · {qty(o.quantity, o.unit ?? o.input?.unit)}
                      </p>
                      <p className="text-sm text-muted-foreground">{o.orderNumber}</p>
                    </div>
                    <Money amount={o.totalAmount} size="lg" />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusChip tone="success" label={o.paidAt ? t("ops.inputs.orders.paidOnDate", { date: f.date(o.paidAt) }) : t("ops.inputs.orders.paid")} />
                    {o.paymentReference && (
                      <span className="text-base">
                        <span className="text-muted-foreground">{t("ops.inputs.orders.mpesaCode")}:</span> <span className="font-semibold tabular-nums">{o.paymentReference}</span>
                      </span>
                    )}
                  </div>
                </OpsCard>
              )}
              columns={[
                { id: "farmer", header: t("ops.common.farmer"), cell: (o) => <span className="font-semibold">{personName(o.farmer, t("ops.common.unknownFarmer"))}</span> },
                { id: "item", header: t("ops.inputs.orders.item"), cell: (o) => `${o.input?.name ?? ""} · ${qty(o.quantity, o.unit ?? o.input?.unit)}` },
                { id: "date", header: t("ops.inputs.orders.paidOn"), cell: (o) => (o.paidAt ? f.date(o.paidAt) : "") },
                { id: "code", header: t("ops.inputs.orders.mpesaCode"), cell: (o) => o.paymentReference ?? "" },
                { id: "ref", header: t("ops.common.order"), cell: (o) => o.orderNumber, priority: 2 },
                { id: "amount", header: t("ops.common.total"), cell: (o) => <Money amount={o.totalAmount} size="sm" />, align: "right" },
              ]}
            />
          )}
        </>
      )}
      {selected && <InputOrderDialog key={selected.id} order={selected} onClose={() => setOpenId(null)} onChanged={replace} />}
    </div>
  );
}

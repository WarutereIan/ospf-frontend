/** Customers: farmers who ordered from you, search first, tap to call. */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useFormat, useT } from "@/i18n";
import { inputApi, num, type InputCustomer } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { OpsCard, TelLink, displayPhone, useLoad } from "@/components/ops/kit";
import "@/i18n/ns/ops";

type Row = InputCustomer & { farmerPhone?: string | null; location?: string | null };
const idOf = (c: Row) => c.farmerId ?? c.id ?? c.userId ?? "";
const nameOf = (c: Row, fallback: string) => c.farmerName ?? c.name ?? fallback;
const phoneOf = (c: Row) => c.farmerPhone ?? c.phone ?? c.farmer?.phone ?? null;

export default function InputCustomers() {
  const t = useT();
  const f = useFormat();
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const h = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(h);
  }, [search]);
  const list = useLoad(() => inputApi.customers(q || undefined), [q]);
  const rows = (list.data ?? []) as Row[];
  const summary = (c: Row) =>
    t("ops.inputs.customers.ordersSummary", { count: num(c.totalOrders), date: c.lastOrderDate ? f.date(c.lastOrderDate) : "" });

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("ops.inputs.customers.title")} />
      <Field>
        <FieldLabel>{t("ops.inputs.customers.search")}</FieldLabel>
        <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("ops.aggregation.farmers.searchPlaceholder")} />
      </Field>
      <DataList<Row>
        label={t("ops.inputs.customers.title")}
        items={rows}
        getKey={(c) => idOf(c)}
        loading={list.loading}
        error={list.error || undefined}
        onRetry={list.reload}
        empty={<EmptyState title={q ? t("common.states.noResults") : t("ops.inputs.customers.empty")} />}
        renderCard={(c) => (
          <OpsCard as="article">
            <div className="min-w-0">
              <h3 className="text-lg font-bold">
                <Link to={`/dashboard/customers/${idOf(c)}`} className="inline-flex min-h-12 items-center underline-offset-4 hover:underline md:min-h-10">
                  {nameOf(c, t("ops.common.unknownFarmer"))}
                </Link>
              </h3>
              <p className="text-base text-muted-foreground">{c.location ?? c.county ?? ""}</p>
              <p className="text-base">{summary(c)}</p>
            </div>
            <TelLink phone={phoneOf(c)} className="w-full sm:w-auto sm:self-start" />
          </OpsCard>
        )}
        columns={[
          {
            id: "name",
            header: t("ops.common.name"),
            cell: (c) => (
              <Link to={`/dashboard/customers/${idOf(c)}`} className="font-semibold text-primary underline-offset-4 hover:underline">
                {nameOf(c, t("ops.common.unknownFarmer"))}
              </Link>
            ),
          },
          { id: "phone", header: t("ops.common.phone"), cell: (c) => (phoneOf(c) ? <TelLink phone={phoneOf(c)} variant="inline" label={displayPhone(phoneOf(c)!)} /> : "") },
          { id: "where", header: t("ops.inputs.customers.where"), cell: (c) => c.location ?? c.county ?? "", priority: 2 },
          { id: "orders", header: t("ops.inputs.customers.orders"), cell: (c) => summary(c) },
        ]}
      />
    </div>
  );
}

/* eslint-disable react-refresh/only-export-components -- page plus its small place helper */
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

type Place = { county?: string | null; subCounty?: string | null; ward?: string | null; village?: string | null };
type Row = InputCustomer & { farmerPhone?: string | null; location?: string | Place | null; place?: Place | null };
/** "Kivaani, Kangundo North, Kangundo, Machakos" from the parity `place`, or the older text. */
export function customerPlace(c: { place?: Place | null; location?: string | Place | null; county?: string | null; subCounty?: string | null; ward?: string | null }): string {
  // Parity server: `place` object; older: `location` text (county).
  const l = c.place && [c.place.village, c.place.ward, c.place.subCounty, c.place.county].some(Boolean) ? c.place : c.location;
  if (l && typeof l === "object") return [l.village, l.ward, l.subCounty, l.county].filter(Boolean).join(", ");
  return (typeof l === "string" && l) || [c.ward, c.subCounty, c.county].filter(Boolean).join(", ");
}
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
              <h2 className="text-lg font-bold">
                <Link to={`/dashboard/customers/${idOf(c)}`} className="inline-flex min-h-12 items-center underline-offset-4 hover:underline md:min-h-10">
                  {nameOf(c, t("ops.common.unknownFarmer"))}
                </Link>
              </h2>
              <p className="text-base text-muted-foreground">{customerPlace(c)}</p>
              <p className="text-base">{summary(c)}</p>
              {c.totalSpent !== undefined && c.totalSpent !== null && (
                <p className="text-base">
                  {t("ops.inputs.customers.spent")} <span className="font-semibold">{f.money(num(c.totalSpent))}</span>
                </p>
              )}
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
          { id: "where", header: t("ops.inputs.customers.where"), cell: (c) => customerPlace(c), priority: 2 },
          { id: "orders", header: t("ops.inputs.customers.orders"), cell: (c) => summary(c) },
          { id: "spent", header: t("ops.inputs.customers.spentHeader"), align: "right", cell: (c) => (c.totalSpent !== undefined && c.totalSpent !== null ? f.money(num(c.totalSpent)) : "") },
        ]}
      />
    </div>
  );
}

/** One customer: phone, and the orders they placed with you. */
import { useState } from "react";
import { useParams } from "react-router-dom";
import { useFormat, useT } from "@/i18n";
import { inputApi, num, personName, type InputCustomer, type InputOrderRow, type PersonRef } from "@/services/opsApi";
import { customerPlace } from "@/pages/inputs/InputCustomers";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { PageSkeleton } from "@/components/ui/skeleton";
import { PATHS } from "@/lib/navigation";
import { Fact, Facts, OpsCard, Section, TelLink, useLoad } from "@/components/ops/kit";
import { InputOrderCard, InputOrderDialog } from "@/components/ops/inputs";
import "@/i18n/ns/ops";

export default function InputCustomerDetails() {
  const { id = "" } = useParams();
  const t = useT();
  const f = useFormat();
  const data = useLoad(async () => {
    const [customer, orders] = await Promise.all([inputApi.customer(id), inputApi.orders()]);
    return { customer, orders: orders.filter((o) => o.farmer?.id === id) };
  }, [id]);
  const [openId, setOpenId] = useState<string | null>(null);
  const back = { to: PATHS.inputCustomers, label: t("ops.inputs.customers.title") };
  if (data.error) {
    return (
      <>
        <PageHeader title={t("ops.inputs.customers.detailTitle")} back={back} />
        <ErrorState error={data.error} onRetry={data.reload} />
      </>
    );
  }
  if (!data.data) return <PageSkeleton />;
  const c = data.data.customer as InputCustomer & PersonRef & { farmerPhone?: string; location?: string | null; place?: { county?: string | null; subCounty?: string | null; ward?: string | null; village?: string | null } | null };
  const orders = data.data.orders;
  const selected = orders.find((o) => o.id === openId) ?? null;
  const replace = (o: InputOrderRow) => data.setData((d) => (d ? { ...d, orders: d.orders.map((x) => (x.id === o.id ? o : x)) } : d));
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={c.farmerName ?? c.name ?? personName(c, t("ops.common.unknownFarmer"))} back={back} />
      <OpsCard>
        <Facts>
          <Fact label={t("ops.inputs.customers.where")}>
            {customerPlace(c) || [c.profile?.village, c.profile?.ward, c.profile?.subCounty, c.profile?.county].filter(Boolean).join(", ") || t("ops.inputs.customers.noPlace")}
          </Fact>
          <Fact label={t("ops.inputs.customers.spentHeader")}>
            {/* Server total (non-cancelled orders); older servers: worked out from the orders below. */}
            {f.money(
              c.totalSpent !== undefined && c.totalSpent !== null
                ? num(c.totalSpent)
                : orders.filter((o) => !["CANCELLED", "REJECTED"].includes(o.status)).reduce((s, o) => s + num(o.totalAmount), 0),
            )}
          </Fact>
          <Fact label={t("ops.inputs.customers.orders")}>{orders.length}</Fact>
          {orders[0] && <Fact label={t("ops.inputs.customers.lastOrder")}>{f.date(orders[0].createdAt)}</Fact>}
        </Facts>
        <TelLink phone={c.farmerPhone ?? c.phone} className="w-full sm:w-auto sm:self-start" />
      </OpsCard>
      <Section id="orders" title={t("ops.inputs.customers.orders")} count={orders.length}>
        {orders.length === 0 ? (
          <EmptyState title={t("ops.inputs.customers.noOrders")} />
        ) : (
          <ul className="flex flex-col gap-3">
            {orders.map((o) => (
              <li key={o.id}>
                <InputOrderCard order={o} onOpen={() => setOpenId(o.id)} onChanged={replace} />
              </li>
            ))}
          </ul>
        )}
      </Section>
      {selected && <InputOrderDialog key={selected.id} order={selected} onClose={() => setOpenId(null)} onChanged={replace} />}
    </div>
  );
}

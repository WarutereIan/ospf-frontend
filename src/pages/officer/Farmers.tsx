/**
 * Officer: find a farmer in your area (name or phone, 07… works) and open the
 * farmer's page — produce for sale, recent orders, contact, and "Send advice
 * to this farmer".
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { IconSend } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { num, officerApi, personName, type FarmerProfileRow, type MarketOrder } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { PageSkeleton } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { Fact, Facts, OpsCard, Section, TelLink, displayPhone, useLoad, useVarietyLabel } from "@/components/ops/kit";
import "@/i18n/ns/ops";

const fullName = (p: FarmerProfileRow, fallback: string) => [p.firstName, p.lastName].filter(Boolean).join(" ") || p.businessName || fallback;
const BASE = "/dashboard/county-officer/farmers";

export function Farmers() {
  const { id } = useParams();
  return id ? <FarmerPage userId={id} /> : <FarmerList />;
}

function FarmerList() {
  const t = useT();
  const f = useFormat();
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const h = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(h);
  }, [search]);
  const list = useLoad(() => officerApi.farmers(q || undefined), [q]);
  const rows = list.data ?? [];
  const where = (p: FarmerProfileRow) => [p.village, p.ward, p.subCounty].filter(Boolean).join(", ");

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("ops.officer.farmers.title")} description={t("ops.officer.farmers.description")} />
      <Field className="max-w-xl">
        <FieldLabel>{t("ops.officer.farmers.search")}</FieldLabel>
        <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("ops.aggregation.farmers.searchPlaceholder")} />
      </Field>
      <DataList<FarmerProfileRow>
        label={t("ops.officer.farmers.title")}
        items={rows}
        getKey={(p) => p.userId}
        loading={list.loading}
        error={list.error || undefined}
        onRetry={list.reload}
        empty={<EmptyState title={q ? t("common.states.noResults") : t("ops.officer.farmers.empty")} />}
        renderCard={(p) => (
          <OpsCard as="article">
            <h3 className="text-lg font-bold">
              <Link to={`${BASE}/${p.userId}`} className="inline-flex min-h-12 items-center underline-offset-4 hover:underline md:min-h-10">
                {fullName(p, t("ops.common.unknownFarmer"))}
              </Link>
            </h3>
            <p className="text-base text-muted-foreground">{where(p)}</p>
            <TelLink phone={p.user?.phone} variant="inline" />
          </OpsCard>
        )}
        columns={[
          {
            id: "name",
            header: t("ops.common.name"),
            cell: (p) => (
              <Link to={`${BASE}/${p.userId}`} className="inline-flex min-h-10 items-center font-semibold text-primary underline-offset-4 hover:underline">
                {fullName(p, t("ops.common.unknownFarmer"))}
              </Link>
            ),
          },
          { id: "phone", header: t("ops.common.phone"), cell: (p) => (p.user?.phone ? displayPhone(p.user.phone) : "") },
          { id: "where", header: t("ops.officer.farmers.where"), cell: where },
          { id: "joined", header: t("ops.officer.farmers.joined"), cell: (p) => (p.createdAt ? f.date(p.createdAt) : ""), priority: 2 },
        ]}
      />
    </div>
  );
}

function FarmerPage({ userId }: { userId: string }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const data = useLoad(async () => {
    const [profile, listings, orders] = await Promise.all([
      officerApi.farmerProfile(userId),
      officerApi.farmerListings(userId).catch(() => []),
      // GET /marketplace/orders?farmerId= (officers: farmers in their area). A failure only
      // affects this section, never the whole page.
      officerApi.farmerOrders(userId).then(
        (rows) => ({ rows, error: null as unknown }),
        (error: unknown) => ({ rows: [] as MarketOrder[], error }),
      ),
    ]);
    return {
      profile,
      listings: listings.filter((l) => !l.farmerId || l.farmerId === userId),
      orders: orders.rows.filter((o) => !o.farmerId || o.farmerId === userId),
      ordersError: orders.error,
    };
  }, [userId]);
  const back = { to: BASE, label: t("ops.officer.farmers.title") };
  const name = useMemo(() => (data.data ? fullName(data.data.profile, t("ops.common.unknownFarmer")) : ""), [data.data, t]);

  if (data.error) {
    return (
      <>
        <PageHeader title={t("ops.officer.farmers.detailTitle")} back={back} />
        <ErrorState error={data.error} onRetry={data.reload} />
      </>
    );
  }
  if (!data.data) return <PageSkeleton />;
  const p = data.data.profile;
  const adviceLink = `/dashboard/county-officer/advisory?farmer=${encodeURIComponent(userId)}&name=${encodeURIComponent(name)}`;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={name}
        back={back}
        description={[p.village, p.ward, p.subCounty, p.county].filter(Boolean).join(", ")}
        actions={
          <Link
            to={adviceLink}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-base font-semibold text-primary-foreground hover:bg-primary-hover md:min-h-10"
          >
            <IconSend aria-hidden="true" className="size-5" />
            {t("ops.officer.farmers.sendAdvice")}
          </Link>
        }
      />
      <OpsCard>
        <Facts className="sm:grid-cols-4">
          <Fact label={t("ops.common.phone")}>{p.user?.phone ? <TelLink phone={p.user.phone} variant="inline" label={displayPhone(p.user.phone)} /> : t("ops.officer.farmers.noPhone")}</Fact>
          <Fact label={t("ops.officer.farmers.joined")}>{p.createdAt ? f.date(p.createdAt) : ""}</Fact>
          <Fact label={t("ops.officer.farmers.lastActive")}>{p.user?.lastLogin ? f.date(p.user.lastLogin) : t("ops.officer.farmers.notKnown")}</Fact>
          <Fact label={t("ops.officer.farmers.farmSize")}>{num(p.farmSize) > 0 ? t("ops.officer.farmers.acres", { n: f.number(p.farmSize) }) : t("ops.officer.farmers.notKnown")}</Fact>
        </Facts>
      </OpsCard>
      <div className="grid gap-5 lg:grid-cols-2">
        <Section id="listings" title={t("ops.officer.farmers.forSale")} count={data.data.listings.length}>
          {data.data.listings.length === 0 ? (
            <EmptyState title={t("ops.officer.farmers.noListings")} offlineAware={false} />
          ) : (
            <ul className="flex flex-col gap-2">
              {data.data.listings.map((l) => (
                <li key={String(l.id)} className="flex min-h-12 flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-4 py-2">
                  <span className="text-base font-semibold">
                    {variety(String(l.variety ?? ""))} · {f.kg((l.availableQuantity ?? l.quantity) as number)} · {f.pricePerKg(l.pricePerKg as number)}
                  </span>
                  <StatusChip kind="listing" status={String(l.status ?? "")} size="sm" />
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section id="orders" title={t("ops.officer.farmers.recentOrders")} count={data.data.orders.length}>
          {data.data.ordersError ? (
            <ErrorState error={data.data.ordersError} onRetry={data.reload} />
          ) : data.data.orders.length === 0 ? (
            <EmptyState title={t("ops.officer.farmers.noOrders")} offlineAware={false} />
          ) : (
            <ul className="flex flex-col gap-2">
              {data.data.orders.map((o) => {
                const buyer = personName(o.buyer, "");
                return (
                  <li key={o.id} className="flex flex-col gap-1 rounded-lg border border-border bg-card px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-muted-foreground tabular-nums">{o.orderNumber}</span>
                      <StatusChip kind="order" status={o.status} size="sm" />
                    </div>
                    <span className="text-base font-semibold">
                      {variety(o.variety)} · {f.kg(num(o.quantity))}
                      {num(o.totalAmount) > 0 ? <> · {f.money(num(o.totalAmount))}</> : null}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {buyer ? t("ops.officer.farmers.orderBuyer", { buyer, date: f.date(o.createdAt) }) : f.date(o.createdAt)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
      </div>
    </div>
  );
}

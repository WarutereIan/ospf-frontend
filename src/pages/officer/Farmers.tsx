/**
 * Officer: find a farmer in your area (name or phone, 07… works) and open the
 * farmer's page — produce for sale, recent orders, contact, and "Send advice
 * to this farmer".
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { IconSend } from "@tabler/icons-react";
import { useFormat, useLanguage, useT } from "@/i18n";
import { num, officerApi, personName, type FarmerProfileRow, type MarketOrder } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { PageSkeleton } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { IconDownload, IconFilter } from "@tabler/icons-react";
import { officerParityApi } from "@/services/parityOpsApi";
import { InlineError, useErrorText } from "@/components/ops/kit";
import { showSuccess } from "@/lib/toast";
import { nairobiToday } from "@/lib/format";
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
  const area = useLoad(() => officerApi.myArea(), []);
  const [showFilters, setShowFilters] = useState(false);
  const [subCounty, setSubCounty] = useState("all");
  const [ward, setWard] = useState("all");
  const [group, setGroup] = useState("all");
  // The list can include farmers outside the officer's area (public fields only), so it starts on the
  // officer's own area: their county always, and their sub-county / ward when they are assigned one.
  const scope = area.data && !area.data.unrestricted && !area.data.assignment.hasAllAccess ? area.data.assignment : null;
  const areaReady = !area.loading || area.data !== undefined || !!area.error;
  // Ward options carry the ward id ("id:<uuid>") when the place list has it, else the stored name:
  // the server matches a ward id or a name (AUDIT3_CONTRACT §9), so old "Kangundo" profiles match too.
  const wardPick = ward !== "all" ? ward : null;
  const wardId = wardPick?.startsWith("id:") ? wardPick.slice(3) : undefined;
  const wardName = wardPick
    ? wardId
      ? (area.data?.wards ?? []).find((w) => w.id === wardId)?.name
      : wardPick
    : (scope?.ward ?? undefined);
  const filters = {
    search: q || undefined,
    county: scope?.county ?? undefined,
    subCounty: subCounty !== "all" ? subCounty : (scope?.subCounty ?? undefined),
    ward: wardId ? undefined : wardName,
    wardId,
    farmerGroupId: group === "all" ? undefined : group,
  };
  const list = useLoad(
    () =>
      filters.county || filters.subCounty || filters.ward || filters.wardId || filters.farmerGroupId
        ? officerParityApi.farmers(filters).then((r) => (Array.isArray(r) ? r : ((r as { data?: unknown[]; profiles?: unknown[] })?.data ?? (r as { profiles?: unknown[] })?.profiles ?? [])) as FarmerProfileRow[])
        : officerApi.farmers(q || undefined),
    [q, subCounty, ward, group, filters.county, filters.subCounty, filters.ward, filters.wardId],
    areaReady,
  );
  const same = (a?: string | null, b?: string) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
  // Applied here too, so a server that ignores a parameter never widens the list.
  const rows = (list.data ?? []).filter(
    (p) =>
      (!filters.county || same(p.county, filters.county)) &&
      (!filters.subCounty || same(p.subCounty, filters.subCounty)) &&
      (!(filters.ward || filters.wardId) || (!!filters.wardId && p.wardId === filters.wardId) || same(p.ward, wardName)) &&
      (!filters.farmerGroupId || p.farmerGroupId === filters.farmerGroupId),
  );
  const scopeName = scope ? [scope.ward, scope.subCounty, scope.county].filter(Boolean).join(", ") : "";
  const where = (p: FarmerProfileRow) => [p.village, p.ward, p.subCounty].filter(Boolean).join(", ");
  const a = area.data;
  const subOptions = a?.subCounties ?? [];
  const wardOptions = (a?.wards ?? [])
    .filter((w) => !filters.subCounty || !w.subCounty || same(w.subCounty, filters.subCounty))
    .map((w) => ({
      value: w.id ? `id:${w.id}` : w.name,
      label: w.farmerCount != null ? t("ops.desk3.farmers.wardWithCount", { name: w.name, count: w.farmerCount }) : w.name,
    }));
  const groupOptions = a?.farmerGroups ?? [];
  const active = [subCounty, ward, group].filter((v) => v !== "all").length;
  const errorText = useErrorText();
  const { language } = useLanguage();
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const exportCsv = async () => {
    setExporting(true);
    setExportError(null);
    try {
      // Same filters as the list on screen, labels in the screen's language.
      const ok = await officerParityApi.exportCsv("farmers", `farmers-${nairobiToday()}.csv`, {
        search: filters.search,
        subCounty: filters.subCounty,
        ward: filters.ward,
        wardId: filters.wardId,
        farmerGroupId: filters.farmerGroupId,
        lang: language,
      });
      if (ok) showSuccess(t("ops.officer.reports.downloaded"));
      else setExportError(t("ops.common.notAvailableYet"));
    } catch (e) {
      setExportError(errorText(e, "ops.officer.reports.failed"));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("ops.officer.farmers.title")} description={t("ops.officer.farmers.description")} />
      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
        <Field className="max-w-xl">
          <FieldLabel>{t("ops.officer.farmers.search")}</FieldLabel>
          <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("ops.aggregation.farmers.searchPlaceholder")} />
        </Field>
        {a && (subOptions.length > 0 || groupOptions.length > 0) && (
          <Button variant="outline" className="w-full md:w-auto" aria-expanded={showFilters} aria-controls="farmer-filters" onClick={() => setShowFilters((v) => !v)}>
            <IconFilter aria-hidden="true" />
            {active ? t("ops.officer.farmers.filtersOn", { count: active }) : t("ops.officer.farmers.filters")}
          </Button>
        )}
        <Button variant="outline" className="w-full md:w-auto" disabled={exporting} onClick={exportCsv}>
          <IconDownload aria-hidden="true" />
          {exporting ? t("ops.officer.reports.preparing") : t("ops.officer.farmers.download")}
        </Button>
      </div>
      <InlineError>{exportError}</InlineError>
      {scopeName && <p className="text-base text-muted-foreground">{t("ops.officer.farmers.inYourArea", { area: scopeName })}</p>}
      {showFilters && a && (
        <div id="farmer-filters" className="grid gap-3 sm:grid-cols-3">
          <Field>
            <FieldLabel>{t("ops.officer.farmers.subCounty")}</FieldLabel>
            <OptionSelect
              value={subCounty !== "all" ? subCounty : (scope?.subCounty ?? "all")}
              disabled={!!scope?.subCounty}
              onValueChange={(v) => {
                setSubCounty(v);
                setWard("all");
              }}
              options={[{ value: "all", label: t("ops.officer.farmers.allSubCounties") }, ...subOptions.map((x) => ({ value: x.name, label: x.name }))]}
            />
          </Field>
          <Field>
            <FieldLabel>{t("ops.officer.farmers.ward")}</FieldLabel>
            <OptionSelect value={ward !== "all" ? ward : (scope?.ward ?? "all")} disabled={!!scope?.ward} onValueChange={setWard} options={[{ value: "all", label: t("ops.officer.farmers.allWards") }, ...wardOptions]} />
          </Field>
          <Field>
            <FieldLabel>{t("ops.officer.farmers.group")}</FieldLabel>
            <OptionSelect value={group} onValueChange={setGroup} options={[{ value: "all", label: t("ops.officer.farmers.allGroups") }, ...groupOptions.map((x) => ({ value: x.id, label: x.name }))]} />
          </Field>
          {active > 0 && (
            <Button
              variant="ghost"
              className="w-full sm:w-auto sm:col-span-3 sm:justify-self-start"
              onClick={() => {
                setSubCounty("all");
                setWard("all");
                setGroup("all");
              }}
            >
              {t("ops.officer.farmers.clearFilters")}
            </Button>
          )}
        </div>
      )}
      {!list.loading && !list.error && rows.length > 0 && (
        <p className="text-base font-semibold" aria-live="polite">
          {t("ops.desk3.farmers.count", { count: rows.length })}
        </p>
      )}
      <DataList<FarmerProfileRow>
        label={t("ops.officer.farmers.title")}
        items={rows}
        getKey={(p) => p.userId}
        loading={list.loading}
        error={list.error || undefined}
        onRetry={list.reload}
        empty={
          // Only blame the search when one was typed; otherwise say which filter found nobody.
          q ? (
            <EmptyState title={t("common.states.noResults")} />
          ) : active ? (
            <EmptyState
              title={t("ops.desk3.farmers.noneFiltered")}
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setSubCounty("all");
                    setWard("all");
                    setGroup("all");
                  }}
                >
                  {t("ops.officer.farmers.clearFilters")}
                </Button>
              }
            />
          ) : (
            <EmptyState title={t("ops.officer.farmers.empty")} />
          )
        }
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
    const [profile, listings, orders, area] = await Promise.all([
      officerApi.farmerProfile(userId),
      officerApi.farmerListings(userId).catch(() => []),
      // GET /marketplace/orders?farmerId= (officers: farmers in their area). A failure only
      // affects this section, never the whole page.
      officerApi.farmerOrders(userId).then(
        (rows) => ({ rows, error: null as unknown }),
        (error: unknown) => ({ rows: [] as MarketOrder[], error }),
      ),
      officerApi.myArea().catch(() => null),
    ]);
    const groupName = profile.farmerGroupId ? area?.farmerGroups.find((g) => g.id === profile.farmerGroupId)?.name ?? null : null;
    return {
      groupName,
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
          {/* Same rule as the CSV's "Last active": a date, or never signed in; hidden when the server does not send it. */}
          {p.user && "lastLogin" in p.user && (
            <Fact label={t("ops.officer.farmers.lastActive")}>{p.user.lastLogin ? f.date(p.user.lastLogin) : t("ops.desk3.farmers.neverUsed")}</Fact>
          )}
          <Fact label={t("ops.officer.farmers.farmSize")}>{num(p.farmSize) > 0 ? t("ops.officer.farmers.acres", { n: f.number(p.farmSize) }) : t("ops.officer.farmers.notKnown")}</Fact>
          <Fact label={t("ops.officer.farmers.group")}>{data.data.groupName ?? (p.farmerGroupId ? t("ops.officer.farmers.notKnown") : t("ops.officer.farmers.noGroup"))}</Fact>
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

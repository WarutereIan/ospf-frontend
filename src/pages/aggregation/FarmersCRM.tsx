/** Centre farmer directory: search first, tap to call. */
import { useEffect, useState } from "react";
import { useFormat, useT } from "@/i18n";
import { aggApi, num, type CenterFarmer } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { OpsCard, TelLink, displayPhone, useLoad } from "@/components/ops/kit";
import { useMyCenter } from "@/components/ops/aggregation";
import "@/i18n/ns/ops";

function groupName(g: CenterFarmer["farmerGroup"]): string {
  if (!g) return "";
  return typeof g === "string" ? g : g.name ?? "";
}

export function FarmersCRM() {
  const t = useT();
  const f = useFormat();
  const { center, error: centerError, reload: reloadCenters } = useMyCenter();
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const h = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(h);
  }, [search]);
  const list = useLoad(() => aggApi.farmers({ centerId: center?.id, search: q || undefined }), [center?.id, q], !!center?.id);
  const farmers = list.data?.farmers ?? [];
  const needsTyping = list.data && !list.data.directory && q.length < 2;

  const delivered = (fa: CenterFarmer) =>
    num(fa.deliveries) > 0
      ? t("ops.aggregation.farmers.delivered", { count: num(fa.deliveries), kg: f.kg(fa.totalDeliveredKg) })
      : t("ops.aggregation.farmers.notYet");

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("ops.aggregation.farmers.title")} description={center?.name} />
      {centerError ? <ErrorState error={centerError} onRetry={reloadCenters} /> : null}
      <Field>
        <FieldLabel>{t("ops.aggregation.farmers.search")}</FieldLabel>
        <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("ops.aggregation.farmers.searchPlaceholder")} />
        {needsTyping && <FieldDescription>{t("ops.aggregation.farmers.typeToSearch")}</FieldDescription>}
      </Field>
      <DataList<CenterFarmer>
        label={t("ops.aggregation.farmers.title")}
        items={farmers}
        getKey={(fa) => fa.id}
        loading={list.loading}
        error={list.error || undefined}
        onRetry={list.reload}
        empty={
          needsTyping ? (
            <EmptyState title={t("ops.aggregation.farmers.typeToSearch")} offlineAware={false} />
          ) : (
            <EmptyState title={q ? t("common.states.noResults") : t("ops.aggregation.farmers.empty")} />
          )
        }
        renderCard={(fa) => (
          <OpsCard as="article">
            <div className="min-w-0">
              <h3 className="text-lg font-bold">{fa.name}</h3>
              <p className="text-base text-muted-foreground">{[fa.ward || fa.village, groupName(fa.farmerGroup)].filter(Boolean).join(" · ")}</p>
              <p className="text-base">{delivered(fa)}</p>
              {fa.lastDeliveryAt && <p className="text-sm text-muted-foreground">{t("ops.aggregation.farmers.last", { date: f.date(fa.lastDeliveryAt) })}</p>}
            </div>
            <TelLink phone={fa.phone} className="w-full sm:w-auto sm:self-start" />
          </OpsCard>
        )}
        columns={[
          { id: "name", header: t("ops.common.name"), cell: (fa) => <span className="font-semibold">{fa.name}</span> },
          { id: "phone", header: t("ops.common.phone"), cell: (fa) => (fa.phone ? <TelLink phone={fa.phone} variant="inline" label={displayPhone(fa.phone)} /> : "") },
          { id: "where", header: t("ops.common.ward"), cell: (fa) => fa.ward || fa.village || "" },
          { id: "group", header: t("ops.common.group"), cell: (fa) => groupName(fa.farmerGroup), priority: 2 },
          { id: "del", header: t("ops.aggregation.farmers.deliveries"), cell: (fa) => delivered(fa) },
          { id: "last", header: t("ops.aggregation.farmers.lastHeader"), cell: (fa) => (fa.lastDeliveryAt ? f.date(fa.lastDeliveryAt) : ""), priority: 2 },
        ]}
      />
    </div>
  );
}

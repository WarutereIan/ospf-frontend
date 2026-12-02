/**
 * Officer — collection centres in the officer's area: stock, space left, what
 * was received and sent out today (from today's confirmed stock records), the
 * manager to call, and a map. Two requests: centres + today's stock records.
 */
import { useMemo, useState } from "react";
import { useFormat, useT } from "@/i18n";
import { nairobiToday } from "@/lib/format";
import { aggApi, num, type AggCenter, type StockTx } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { Field, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { StatusChip } from "@/components/ui/status-chip";
import { Fact, Facts, OpsCard, Section, TelLink, useLoad } from "@/components/ops/kit";
import { centreStatusTone, parseCoordinates, type CentrePin } from "@/components/ops/coordinates";
import { LazyCentresMap } from "@/components/ops/LazyCentresMap";
import "@/i18n/ns/ops";

type Centre = AggCenter & { ward?: string | null; centerType?: string | null; coordinates?: unknown };
type Row = Centre & { stock: number; capacity: number; space: number; inToday: number; outToday: number };

export function Centers() {
  const t = useT();
  const f = useFormat();
  const data = useLoad(async () => {
    const today = nairobiToday();
    const [centres, tx] = await Promise.all([
      aggApi.centers(),
      aggApi.stockTransactions({ dateFrom: `${today}T00:00:00+03:00`, status: "CONFIRMED", limit: 500 }).catch(() => null),
    ]);
    return { centres: centres as Centre[], tx };
  }, []);
  const [type, setType] = useState("all");

  const rows: Row[] = useMemo(() => {
    const centres = data.data?.centres ?? [];
    const tx: StockTx[] = data.data?.tx ?? [];
    return centres.map((c) => {
      const mine = tx.filter((x) => x.centerId === c.id);
      const sum = (kind: string) => mine.filter((x) => String(x.type).toUpperCase() === kind).reduce((s, x) => s + num(x.quantity), 0);
      const stock = num(c.currentStock);
      const capacity = num(c.totalCapacity);
      return { ...c, stock, capacity, space: Math.max(0, capacity - stock), inToday: sum("STOCK_IN"), outToday: sum("STOCK_OUT") };
    });
  }, [data.data]);

  const types = ["MAIN", "SATELLITE"];
  const countOf = (x: string) => rows.filter((r) => String(r.centerType ?? "").toUpperCase() === x).length;
  const shown = type === "all" ? rows : rows.filter((r) => String(r.centerType ?? "").toUpperCase() === type);
  const todayKnown = data.data?.tx !== null;
  const totals = {
    stock: shown.reduce((s, r) => s + r.stock, 0),
    space: shown.reduce((s, r) => s + r.space, 0),
    capacity: shown.reduce((s, r) => s + r.capacity, 0),
    inToday: shown.reduce((s, r) => s + r.inToday, 0),
    outToday: shown.reduce((s, r) => s + r.outToday, 0),
  };
  const statusLabel = (s?: string | null) => t.dynamic(`ops.common.centreStatus.${String(s ?? "").toUpperCase()}`, undefined, t("ops.common.centreStatus.unknown"));
  const typeLabel = (s?: string | null) => t.dynamic(`ops.common.centreType.${String(s ?? "").toUpperCase()}`, undefined, "");
  const where = (r: Row) => [r.ward, r.subCounty ?? r.location, r.county].filter(Boolean).join(", ");
  const today = (kg: number) => (todayKnown ? f.kg(kg) : t("ops.officer.centres.notKnown"));

  const pins: CentrePin[] = shown.flatMap((r) => {
    const c = parseCoordinates(r.coordinates);
    return c
      ? [{ id: r.id, name: r.name, lat: c[0], lng: c[1], lines: [t("ops.officer.centres.pinStock", { kg: f.kg(r.stock) }), t("ops.officer.centres.pinSpace", { kg: f.kg(r.space) })] }]
      : [];
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.officer.centres.title")} description={t("ops.officer.centres.description")} />
      {data.error ? (
        <ErrorState error={data.error} onRetry={data.reload} />
      ) : !data.data ? (
        <SkeletonList count={3} />
      ) : rows.length === 0 ? (
        <EmptyState title={t("ops.officer.centres.empty")} description={t("ops.officer.centres.emptyBody")} offlineAware={false} />
      ) : (
        <>
          <OpsCard>
            <Facts className="sm:grid-cols-3 lg:grid-cols-4">
              <Fact label={t("ops.officer.centres.count")}>
                {shown.length}{" "}
                <span className="font-normal text-muted-foreground">
                  · {t("ops.officer.centres.mainAndWard", { main: countOf("MAIN"), ward: countOf("SATELLITE") })}
                </span>
              </Fact>
              <Fact label={t("ops.officer.centres.used")}>
                {totals.capacity > 0 ? t("ops.officer.centres.usedValue", { pct: Math.round((totals.stock / totals.capacity) * 100) }) : t("ops.officer.centres.notKnown")}
              </Fact>
              <Fact label={t("ops.officer.centres.inStock")}>{f.kg(totals.stock)}</Fact>
              <Fact label={t("ops.officer.centres.space")}>{f.kg(totals.space)}</Fact>
              <Fact label={t("ops.officer.centres.inToday")}>{today(totals.inToday)}</Fact>
              <Fact label={t("ops.officer.centres.outToday")}>{today(totals.outToday)}</Fact>
            </Facts>
            {!todayKnown && <p className="text-sm text-muted-foreground">{t("ops.officer.centres.todayUnavailable")}</p>}
          </OpsCard>
          {(
            <Field className="sm:max-w-xs">
              <FieldLabel>{t("ops.officer.centres.typeFilter")}</FieldLabel>
              <OptionSelect
                value={type}
                onValueChange={setType}
                options={[{ value: "all", label: t("ops.officer.centres.allTypes") }, ...types.map((x) => ({ value: x, label: typeLabel(x) || x }))]}
              />
            </Field>
          )}
          <Section id="list" title={t("ops.officer.centres.listTitle")} count={shown.length}>
            <DataList<Row>
              label={t("ops.officer.centres.listTitle")}
              items={shown}
              getKey={(r) => r.id}
              renderCard={(r) => (
                <OpsCard as="article">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-lg font-bold">{r.name}</h3>
                      <p className="text-base text-muted-foreground">{where(r)}</p>
                    </div>
                    <StatusChip size="sm" tone={centreStatusTone(r.status)} label={statusLabel(r.status)} />
                  </div>
                  <Facts>
                    <Fact label={t("ops.officer.centres.inStock")}>{f.kg(r.stock)}</Fact>
                    <Fact label={t("ops.officer.centres.space")}>{f.kg(r.space)}</Fact>
                    <Fact label={t("ops.officer.centres.inToday")}>{today(r.inToday)}</Fact>
                    <Fact label={t("ops.officer.centres.outToday")}>{today(r.outToday)}</Fact>
                  </Facts>
                  {r.managerName && <p className="text-base">{t("ops.officer.centres.managerIs", { name: r.managerName })}</p>}
                  <TelLink phone={r.managerPhone} />
                </OpsCard>
              )}
              columns={[
                {
                  id: "name",
                  header: t("ops.common.name"),
                  className: "whitespace-normal",
                  cell: (r) => (
                    <span className="flex flex-col">
                      <span className="font-semibold">{r.name}</span>
                      <span className="text-sm text-muted-foreground">{where(r)}</span>
                    </span>
                  ),
                },
                {
                  id: "manager",
                  header: t("ops.officer.centres.manager"),
                  priority: 2,
                  className: "whitespace-normal",
                  cell: (r) =>
                    r.managerName || r.managerPhone ? (
                      <span className="flex flex-col">
                        <span>{r.managerName ?? ""}</span>
                        {r.managerPhone && <TelLink phone={r.managerPhone} variant="inline" className="min-h-10 text-sm" />}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">{t("ops.officer.centres.noManager")}</span>
                    ),
                },
                { id: "stock", header: t("ops.officer.centres.inStock"), align: "right", cell: (r) => <span className="tabular-nums">{f.kg(r.stock)}</span> },
                {
                  id: "space",
                  header: t("ops.officer.centres.space"),
                  align: "right",
                  cell: (r) => (
                    <span className="flex flex-col items-end">
                      <span className="tabular-nums">{f.kg(r.space)}</span>
                      <span className="text-sm text-muted-foreground">{t("ops.officer.centres.ofCapacity", { kg: f.kg(r.capacity) })}</span>
                    </span>
                  ),
                },
                {
                  id: "today",
                  header: t("ops.officer.centres.today"),
                  align: "right",
                  cell: (r) => (
                    <span className="flex flex-col items-end text-sm">
                      <span>{t("ops.officer.centres.inShort", { kg: today(r.inToday) })}</span>
                      <span>{t("ops.officer.centres.outShort", { kg: today(r.outToday) })}</span>
                    </span>
                  ),
                },
                { id: "status", header: t("ops.common.status"), priority: 3, cell: (r) => <StatusChip size="sm" tone={centreStatusTone(r.status)} label={statusLabel(r.status)} /> },
              ]}
            />
          </Section>
          <Section id="map" title={t("ops.officer.centres.mapTitle")}>
            {pins.length === 0 ? (
              <EmptyState title={t("ops.officer.centres.noMap")} description={t("ops.officer.centres.noMapBody")} offlineAware={false} />
            ) : (
              <>
                <LazyCentresMap pins={pins} label={t("ops.officer.centres.mapTitle")} />
                {pins.length < shown.length && <p className="text-sm text-muted-foreground">{t("ops.officer.centres.someNotOnMap", { count: shown.length - pins.length })}</p>}
              </>
            )}
          </Section>
        </>
      )}
    </div>
  );
}

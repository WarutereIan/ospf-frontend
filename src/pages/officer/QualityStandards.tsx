/**
 * Officer — quality at the collection centres in the officer's area, from the
 * deliveries the centres weighed and graded (confirmed stock-in records):
 * grades, the four checks a centre can record (size, colour, condition,
 * freshness) and a per-centre table. A check with no records says "No checks
 * yet" — never 0 % or "below standard". CSV = exactly what is on screen.
 */
import { useMemo, useState } from "react";
import { IconDownload } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { nairobiToday } from "@/lib/format";
import { downloadCsv } from "@/lib/csv";
import { aggApi, num, type StockTx } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { Field, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { StatusChip } from "@/components/ui/status-chip";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Fact, Facts, OpsCard, Section, useLoad } from "@/components/ops/kit";
import { LazyDeskChart } from "@/components/ops/LazyDeskChart";
import "@/i18n/ns/ops";

type Delivery = StockTx & { weightRange?: string | null; colorIntensity?: number | null; physicalCondition?: string | null; freshness?: string | null };
type Period = "week" | "month" | "quarter" | "year";
const PERIOD_DAYS: Record<Period, number> = { week: 7, month: 30, quarter: 91, year: 365 };
const GRADES = ["A", "B", "C"] as const;

type CheckId = "size" | "colour" | "condition" | "freshness";
const CHECKS: { id: CheckId; has: (d: Delivery) => boolean; ok: (d: Delivery) => boolean }[] = [
  { id: "size", has: (d) => !!d.weightRange, ok: (d) => ["large", "extra_large"].includes(String(d.weightRange).toLowerCase()) },
  { id: "colour", has: (d) => typeof d.colorIntensity === "number", ok: (d) => num(d.colorIntensity) >= 7 },
  { id: "condition", has: (d) => !!d.physicalCondition, ok: (d) => ["excellent", "good"].includes(String(d.physicalCondition).toLowerCase()) },
  { id: "freshness", has: (d) => !!d.freshness, ok: (d) => ["very_fresh", "fresh"].includes(String(d.freshness).toLowerCase()) },
];

function sinceIso(days: number): string {
  const d = new Date(`${nairobiToday()}T00:00:00+03:00`);
  d.setDate(d.getDate() - (days - 1));
  return d.toISOString();
}
const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
const gradeOf = (d: Delivery) => {
  const g = String(d.qualityGrade ?? "").toUpperCase();
  return (GRADES as readonly string[]).includes(g) ? g : "other";
};

export function QualityStandards() {
  const t = useT();
  const f = useFormat();
  const [period, setPeriod] = useState<Period>("month");
  const [centreId, setCentreId] = useState("all");
  const [subCounty, setSubCounty] = useState("all");
  const [centreType, setCentreType] = useState("all");
  const centres = useLoad(() => aggApi.centers(), []);
  const deliveries = useLoad(
    () => aggApi.stockTransactions({ type: "STOCK_IN", dateFrom: sinceIso(PERIOD_DAYS[period]), limit: 1000 }) as Promise<Delivery[]>,
    [period],
  );

  const view = useMemo(() => {
    const inScope = (centres.data ?? []).filter(
      (c) =>
        (centreId === "all" || c.id === centreId) &&
        (subCounty === "all" || String(c.subCounty ?? "") === subCounty) &&
        (centreType === "all" || String((c as { centerType?: string }).centerType ?? "").toUpperCase() === centreType),
    );
    const ids = new Set(inScope.map((c) => c.id));
    const mine = (deliveries.data ?? []).filter((d) => ids.has(d.centerId));
    const all = mine.filter((d) => String(d.status ?? "").toUpperCase() === "CONFIRMED");
    const rejected = mine.filter((d) => String(d.status ?? "").toUpperCase() === "REJECTED").length;
    const kg = all.reduce((s, d) => s + num(d.quantity), 0);
    const grades = [...GRADES, "other" as const].map((g) => {
      const list = all.filter((d) => gradeOf(d) === g);
      return { grade: g, count: list.length, kg: list.reduce((s, d) => s + num(d.quantity), 0) };
    });
    const checks = CHECKS.map((c) => {
      const checked = all.filter(c.has);
      const met = checked.filter(c.ok).length;
      return { id: c.id, checked: checked.length, met, rate: pct(met, checked.length) };
    });
    const withAnyCheck = all.filter((d) => CHECKS.some((c) => c.has(d))).length;
    // Grades per week (oldest first) for the trend chart and table.
    const weeks = Math.max(1, Math.ceil(PERIOD_DAYS[period] / 7));
    const weekly = period === "week" ? [] : Array.from({ length: Math.min(weeks, 13) }, (_, i) => {
      const end = new Date(`${nairobiToday()}T23:59:59+03:00`);
      end.setDate(end.getDate() - 7 * i);
      const start = new Date(end);
      start.setDate(start.getDate() - 7);
      const list = all.filter((d) => new Date(d.createdAt) > start && new Date(d.createdAt) <= end);
      return { start: start.toISOString(), ...Object.fromEntries(GRADES.map((g) => [g, list.filter((d) => gradeOf(d) === g).length])), total: list.length } as Record<string, number | string>;
    }).reverse();
    const checked = CHECKS.reduce((n, c) => n + all.filter(c.has).length, 0);
    const met = CHECKS.reduce((n, c) => n + all.filter((d) => c.has(d) && c.ok(d)).length, 0);
    const byCentre = inScope
      .map((c) => {
        const list = all.filter((d) => d.centerId === c.id);
        const last = list.reduce<string | null>((m, d) => (!m || d.createdAt > m ? d.createdAt : m), null);
        return {
          id: c.id,
          name: c.name,
          count: list.length,
          kg: list.reduce((s, d) => s + num(d.quantity), 0),
          grades: Object.fromEntries(GRADES.map((g) => [g, list.filter((d) => gradeOf(d) === g).length])) as Record<string, number>,
          last,
        };
      });
    return { all, kg, grades, checks, withAnyCheck, byCentre, rejected, weekly, checked, met };
  }, [centres.data, deliveries.data, centreId, subCounty, centreType, period]);

  const checkStatus = (c: { checked: number; rate: number }) =>
    c.checked === 0
      ? { tone: "neutral" as const, label: t("ops.officer.quality.status.none") }
      : c.rate >= 95
        ? { tone: "success" as const, label: t("ops.officer.quality.status.meets") }
        : c.rate >= 85
          ? { tone: "warning" as const, label: t("ops.officer.quality.status.watch") }
          : { tone: "danger" as const, label: t("ops.officer.quality.status.below") };
  const gradeName = (g: string) => (g === "other" ? t("ops.officer.quality.otherGrade") : t("ops.common.grade", { grade: g }));
  const shownGrades = view.grades.filter((g) => g.grade !== "other" || g.count > 0);
  const total = view.all.length;

  const exportCsv = () => {
    const H = [t("ops.officer.quality.csv.section"), t("ops.officer.quality.csv.item"), t("ops.officer.quality.csv.deliveries"), t("ops.officer.quality.csv.kg"), t("ops.officer.quality.csv.result")];
    const rows: unknown[][] = [
      [t("ops.officer.quality.summary"), t("ops.officer.quality.deliveries"), total, view.kg, ""],
      [t("ops.officer.quality.summary"), t("ops.officer.quality.rejected"), view.rejected, "", ""],
      [t("ops.officer.quality.summary"), t("ops.officer.quality.overall"), view.checked, "", view.checked ? `${view.met} / ${view.checked} (${pct(view.met, view.checked)}%)` : t("ops.officer.quality.status.none")],
      ...view.weekly.map((w) => [t("ops.officer.quality.byWeek"), f.date(String(w.start)), w.total, "", GRADES.map((g) => `${g}: ${w[g]}`).join(" · ")]),
      ...shownGrades.map((g) => [t("ops.officer.quality.gradesTitle"), gradeName(g.grade), g.count, g.kg, `${pct(g.count, total)}%`]),
      ...view.checks.map((c) => [
        t("ops.officer.quality.checksTitle"),
        t(`ops.officer.quality.checks.${c.id}.name`),
        c.checked,
        "",
        c.checked ? `${c.met} / ${c.checked} (${c.rate}%)` : t("ops.officer.quality.status.none"),
      ]),
      ...view.byCentre.map((c) => [
        t("ops.officer.quality.centresTitle"),
        c.name,
        c.count,
        c.kg,
        GRADES.map((g) => `${g}: ${c.grades[g]}`).join(" · "),
      ]),
    ];
    downloadCsv(`quality-${period}-${nairobiToday()}`, H, rows);
  };

  const error = centres.error || deliveries.error;
  const loading = !centres.data || (deliveries.loading && !deliveries.data);
  const subCountyNames = [...new Set((centres.data ?? []).map((c) => c.subCounty).filter((x): x is string => !!x))].sort();
  const centreOptions = [{ value: "all", label: t("ops.officer.quality.allCentres") }, ...(centres.data ?? []).map((c) => ({ value: c.id, label: c.name }))];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("ops.officer.quality.title")}
        description={t("ops.officer.quality.description")}
        actions={
          <Button variant="outline" className="w-full md:w-auto" disabled={loading || !!error || total === 0} onClick={exportCsv}>
            <IconDownload aria-hidden="true" />
            {t("ops.common.downloadCsv")}
          </Button>
        }
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field>
          <FieldLabel>{t("ops.common.period")}</FieldLabel>
          <OptionSelect
            value={period}
            onValueChange={(v) => setPeriod(v as Period)}
            options={(Object.keys(PERIOD_DAYS) as Period[]).map((p) => ({ value: p, label: t(`ops.common.periods.${p}`) }))}
          />
        </Field>
        <Field>
          <FieldLabel>{t("ops.officer.quality.subCounty")}</FieldLabel>
          <OptionSelect
            value={subCounty}
            onValueChange={setSubCounty}
            options={[{ value: "all", label: t("ops.officer.quality.allSubCounties") }, ...subCountyNames.map((n) => ({ value: n, label: n }))]}
          />
        </Field>
        <Field>
          <FieldLabel>{t("ops.officer.centres.typeFilter")}</FieldLabel>
          <OptionSelect
            value={centreType}
            onValueChange={setCentreType}
            options={[{ value: "all", label: t("ops.officer.centres.allTypes") }, ...(["MAIN", "SATELLITE"] as const).map((x) => ({ value: x, label: t(`ops.common.centreType.${x}`) }))]}
          />
        </Field>
        <Field>
          <FieldLabel>{t("ops.officer.quality.centre")}</FieldLabel>
          <OptionSelect value={centreId} onValueChange={setCentreId} options={centreOptions} />
        </Field>
      </div>
      {error ? (
        <ErrorState error={error} onRetry={() => void Promise.all([centres.reload(), deliveries.reload()])} />
      ) : loading ? (
        <SkeletonList count={3} />
      ) : total === 0 ? (
        <EmptyState title={t("ops.officer.quality.empty")} description={t("ops.officer.quality.emptyBody")} offlineAware={false} />
      ) : (
        <>
          <OpsCard>
            <Facts className="sm:grid-cols-3 lg:grid-cols-5">
              <Fact label={t("ops.officer.quality.deliveries")}>{f.number(total)}</Fact>
              <Fact label={t("ops.officer.quality.weight")}>{f.kg(view.kg)}</Fact>
              <Fact label={t("ops.officer.quality.withChecks")}>
                {t("ops.common.percentOf", { pct: pct(view.withAnyCheck, total), count: view.withAnyCheck, total })}
              </Fact>
              <Fact label={t("ops.officer.quality.overall")}>
                {view.checked ? t("ops.common.percentOf", { pct: pct(view.met, view.checked), count: view.met, total: view.checked }) : t("ops.officer.quality.status.none")}
              </Fact>
              <Fact label={t("ops.officer.quality.rejected")}>
                {t("ops.common.percentOf", { pct: pct(view.rejected, total + view.rejected), count: view.rejected, total: total + view.rejected })}
              </Fact>
            </Facts>
          </OpsCard>
          <div className="grid gap-6 lg:grid-cols-2">
            <Section id="grades" title={t("ops.officer.quality.gradesTitle")}>
              <OpsCard>
                <p className="text-base text-muted-foreground">{t("ops.officer.quality.gradesBody")}</p>
                <ul className="flex flex-col gap-4">
                  {shownGrades.map((g) => (
                    <li key={g.grade} className="flex flex-col gap-1.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-base font-semibold">{gradeName(g.grade)}</span>
                        <span className="text-base tabular-nums">
                          {t("ops.officer.quality.gradeLine", { count: g.count, kg: f.kg(g.kg), pct: pct(g.count, total) })}
                        </span>
                      </div>
                      <div aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${pct(g.count, total)}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </OpsCard>
            </Section>
            <Section id="checks" title={t("ops.officer.quality.checksTitle")}>
              <div className="rounded-xl border border-border bg-card">
                <Table label={t("ops.officer.quality.checksTitle")}>
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col">{t("ops.officer.quality.check")}</TableHead>
                      <TableHead scope="col" className="text-right">{t("ops.officer.quality.metIt")}</TableHead>
                      <TableHead scope="col">{t("ops.common.status")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {view.checks.map((c) => {
                      const s = checkStatus(c);
                      return (
                        <TableRow key={c.id}>
                          <TableCell className="whitespace-normal">
                            <span className="flex flex-col">
                              <span className="text-base font-semibold">{t(`ops.officer.quality.checks.${c.id}.name`)}</span>
                              <span className="text-sm text-muted-foreground">{t(`ops.officer.quality.checks.${c.id}.rule`)}</span>
                            </span>
                          </TableCell>
                          <TableCell className="text-right text-base tabular-nums">
                            {c.checked ? t("ops.common.percentOf", { pct: c.rate, count: c.met, total: c.checked }) : "–"}
                          </TableCell>
                          <TableCell>
                            <StatusChip size="sm" tone={s.tone} label={s.label} icon={c.checked === 0 ? null : undefined} />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <p className="text-sm text-muted-foreground">{t("ops.officer.quality.checksNote")}</p>
            </Section>
          </div>
          {view.weekly.length > 1 && (
            <Section id="weeks" title={t("ops.officer.quality.byWeek")}>
              <OpsCard>
                <LazyDeskChart
                  kind="bar"
                  label={t("ops.officer.quality.byWeek")}
                  data={view.weekly.map((w) => ({ ...w, week: f.date(String(w.start), false) }))}
                  xKey="week"
                  series={GRADES.map((g) => ({ key: g, label: t("ops.common.grade", { grade: g }) }))}
                />
                <div className="rounded-xl border border-border">
                  <Table label={t("ops.officer.quality.byWeek")}>
                    <TableHeader>
                      <TableRow>
                        <TableHead scope="col">{t("ops.officer.quality.weekFrom")}</TableHead>
                        {GRADES.map((g) => (
                          <TableHead key={g} scope="col" className="text-right">
                            {t("ops.common.grade", { grade: g })}
                          </TableHead>
                        ))}
                        <TableHead scope="col" className="text-right">
                          {t("ops.common.total")}
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {view.weekly.map((w) => (
                        <TableRow key={String(w.start)}>
                          <TableCell className="text-base">{f.date(String(w.start))}</TableCell>
                          {GRADES.map((g) => (
                            <TableCell key={g} className="text-right text-base tabular-nums">
                              {w[g]}
                            </TableCell>
                          ))}
                          <TableCell className="text-right text-base tabular-nums">{w.total}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </OpsCard>
            </Section>
          )}
          <Section id="centres" title={t("ops.officer.quality.centresTitle")} count={view.byCentre.length}>
            <DataList
              label={t("ops.officer.quality.centresTitle")}
              items={view.byCentre}
              getKey={(c) => c.id}
              renderCard={(c) => (
                <OpsCard as="article">
                  <h3 className="text-lg font-bold">{c.name}</h3>
                  <Facts>
                    <Fact label={t("ops.officer.quality.deliveries")}>{f.number(c.count)}</Fact>
                    <Fact label={t("ops.officer.quality.weight")}>{f.kg(c.kg)}</Fact>
                    {GRADES.map((g) => (
                      <Fact key={g} label={t("ops.common.grade", { grade: g })}>
                        {c.grades[g]}
                      </Fact>
                    ))}
                  </Facts>
                  <p className="text-sm text-muted-foreground">{t("ops.officer.quality.lastDelivery", { when: c.last ? f.date(c.last) : t("ops.common.never") })}</p>
                </OpsCard>
              )}
              columns={[
                { id: "name", header: t("ops.common.name"), className: "whitespace-normal font-semibold", cell: (c) => c.name },
                { id: "count", header: t("ops.officer.quality.deliveries"), align: "right", cell: (c) => f.number(c.count) },
                { id: "kg", header: t("ops.officer.quality.weight"), align: "right", cell: (c) => f.kg(c.kg) },
                ...GRADES.map((g) => ({
                  id: g,
                  header: t("ops.common.grade", { grade: g }),
                  align: "right" as const,
                  cell: (c: (typeof view.byCentre)[number]) => (c.count ? `${c.grades[g]} (${pct(c.grades[g], c.count)}%)` : "–"),
                })),
                { id: "last", header: t("ops.officer.quality.last"), priority: 2, cell: (c) => (c.last ? f.date(c.last) : t("ops.common.never")) },
              ]}
            />
          </Section>
        </>
      )}
    </div>
  );
}

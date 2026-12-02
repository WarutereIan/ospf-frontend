/**
 * Staff / admin — reports. Five clear reports in three groups (the server's
 * other templates repeat their sections, so they are not offered; older saved
 * ones still open), made for a period or chosen dates; the server builds and
 * saves it; the figures show here in plain words, grouped by section, and can
 * be downloaded as CSV or a branded PDF, or printed. Earlier reports can be
 * reopened (the latest of each report and period, no repeats).
 */
import { useRef, useState, type ReactNode } from "react";
import { IconDownload, IconFileText, IconPrinter } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { apiGet, apiPost } from "@/lib/api-client";
import { downloadCsv } from "@/lib/csv";
import { nairobiToday } from "@/lib/format";
import { num } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Fact, Facts, InlineError, OpsCard, Section, useErrorText, useLoad } from "@/components/ops/kit";
import "@/i18n/ns/ops";

const quiet = { showErrorToast: false } as const;
/** Templates the screen has plain names for, in the order they are offered. Others still work (server name). */
const KNOWN = [
  "financial",
  "operational",
  "user-activity",
  "transaction-evidence",
  "performance",
  "compliance",
  "quality-summary",
  "geographic",
  "partner-engagement",
  "data-quality",
] as const;
/** What is offered, grouped; each covers the sections of the templates left out. */
const GROUPS: { id: string; kinds: string[] }[] = [
  { id: "money", kinds: ["financial", "transaction-evidence"] },
  { id: "centres", kinds: ["operational"] },
  { id: "people", kinds: ["user-activity", "performance"] },
];
const OFFERED = GROUPS.flatMap((g) => g.kinds);
const RANGES = ["week", "month", "quarter", "year", "custom"] as const;
type Range = (typeof RANGES)[number];
/** Kenya date "YYYY-MM-DD" → start / end of that day in Kenya time. */
const dayStart = (d: string) => `${d}T00:00:00+03:00`;
const dayEnd = (d: string) => `${d}T23:59:59+03:00`;

type Payload = Record<string, unknown> & {
  id?: string;
  templateId?: string;
  templateName?: string;
  generatedAt?: string;
  parameters?: { timeRange?: string; startDate?: string; endDate?: string };
  dateRange?: { start: string; end: string };
};
interface Template {
  id: string;
  name?: string;
  description?: string;
}
interface Saved {
  id: string;
  templateId: string;
  templateName?: string;
  parameters?: { timeRange?: string; startDate?: string; endDate?: string };
  createdAt: string;
}

/** The newest report of each kind and period (the same report made again replaces the older line). */
function latestOfEach(rows: Saved[]): Saved[] {
  const seen = new Set<string>();
  return [...rows]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .filter((r) => {
      const p = r.parameters ?? {};
      const key = [r.templateId, p.timeRange ?? "", p.timeRange === "custom" ? `${p.startDate}|${p.endDate}` : r.createdAt.slice(0, 10)].join("|");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

type Line = { label: string; value: string };
type Table2 = { title: string; rows: Line[] };
type Block = { title: string; facts: Line[]; tables: Table2[]; note?: string };

const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const list = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);

/** Turns whatever sections a report payload has into plain-language blocks. */
function useBuild() {
  const t = useT();
  const f = useFormat();
  const L = (key: string, value: string): Line => ({ label: t.dynamic(`ops.staff.reports.f.${key}`, undefined, key), value });
  const role = (r: unknown) => t.dynamic(`common.roles.${String(r).toLowerCase()}`, undefined, t("common.roles.unknown"));
  const stage = (s: unknown) => t.dynamic(`status.order.${String(s).toUpperCase()}`, undefined, t("status.unknown"));
  const status = (s: unknown) => t.dynamic(`ops.staff.userStatus.${String(s).toUpperCase()}`, undefined, t("status.unknown"));
  const grade = (g: unknown) => (g ? t("ops.common.grade", { grade: String(g).toUpperCase() }) : t("ops.common.gradeUnknown"));
  const S = (key: string) => t.dynamic(`ops.staff.reports.s.${key}`, undefined, key);
  const pct = (v: unknown) => `${Math.round(num(v))}%`;

  return (p: Payload): Block[] => {
    const blocks: Block[] = [];
    const s = obj(p.summary);
    if (s) {
      blocks.push({
        title: S("summary"),
        facts: [
          L("orders", f.number(num(s.totalOrders))),
          L("orderValue", f.money(num(s.totalRevenue))),
          L("average", f.money(num(s.averageOrderValue))),
          L("accounts", f.number(num(s.totalUsers))),
          L("farmers", f.number(num(s.totalFarmers))),
          L("buyers", f.number(num(s.totalBuyers))),
          L("stockNow", f.kg(num(s.totalStock))),
        ],
        tables: [],
        note: t("ops.staff.analytics.valueNote"),
      });
    }
    const fin = obj(p.financial);
    if (fin) {
      blocks.push({
        title: S("financial"),
        facts: [
          L("orderValue", f.money(num(fin.total_revenue))),
          // One definition of the average everywhere (paid orders, AUDIT3 §15): the summary's when it has one.
          L("average", f.money(s && s.averageOrderValue != null ? num(s.averageOrderValue) : num(fin.average_order_value))),
          L("kgSold", f.kg(num(fin.total_volume_kg))),
          L("pricePerKg", f.pricePerKg(num(fin.average_price_per_kg))),
          L("paymentsDeclared", f.number(num(fin.payments_secured_count))),
          L("paymentsWaiting", f.number(num(fin.payments_pending_count))),
          L("paymentsFailed", f.number(num(fin.payments_failed_count))),
        ],
        tables: [
          { title: t("ops.staff.reports.f.byStage"), rows: list(fin.order_status_distribution).map((r) => ({ label: stage(r.status), value: f.number(num(r.count)) })) },
          {
            title: t("ops.staff.reports.f.valueByPlace"),
            rows: list(fin.revenue_by_location).map((r) => ({
              label: String(r.location ?? r.subCounty ?? r.county ?? t("ops.staff.reports.f.notSet")),
              value: f.money(num(r.revenue ?? r.total ?? r.value)),
            })),
          },
        ],
      });
    }
    const op = obj(p.operational);
    if (op) {
      blocks.push({
        title: S("operational"),
        facts: [
          L("received", f.kg(num(op.stock_in_quantity_kg))),
          L("sentOut", f.kg(num(op.stock_out_quantity_kg))),
          L("freshNow", f.kg(num(op.inventory_fresh_kg))),
          L("centres", f.number(num(op.centers_count))),
          L("activeCentres", f.number(num(op.centers_with_activity_count))),
          L("actions", f.number(num(op.activity_log_count))),
        ],
        tables: [],
      });
    }
    const q = obj(p.quality);
    if (q) {
      blocks.push({
        title: S("quality"),
        facts: [
          L("gradeA", pct(q.quality_grade_a_pct)),
          L("passed", f.number(num(q.quality_approved_count))),
          L("rejected", f.number(num(q.quality_rejected_count))),
          L("lost", f.kg(num(q.wastage_quantity_kg))),
        ],
        tables: [{ title: t("ops.staff.reports.f.byGrade"), rows: list(q.grade_distribution).map((r) => ({ label: grade(r.grade ?? r.qualityGrade), value: f.number(num(r.count)) })) }],
      });
    }
    const u = obj(p.users);
    if (u) {
      blocks.push({
        title: S("users"),
        facts: [
          L("accounts", f.number(num(u.total_users))),
          L("farmers", f.number(num(u.total_farmers))),
          L("buyers", f.number(num(u.total_buyers))),
          L("newFarmers", f.number(num(u.new_farmers_in_period))),
          L("newBuyers", f.number(num(u.new_buyers_in_period))),
          L("activeAccounts", f.number(num(u.active_users_count))),
          L("signedIn", f.number(num(u.last_login_count))),
        ],
        tables: [
          { title: t("ops.staff.reports.f.byRole"), rows: list(u.user_role_distribution).map((r) => ({ label: role(r.role), value: f.number(num(r.count)) })) },
          { title: t("ops.staff.reports.f.byStatus"), rows: list(u.user_status_distribution).map((r) => ({ label: status(r.status), value: f.number(num(r.count)) })) },
        ],
      });
    }
    const g = obj(p.geographic);
    if (g) {
      blocks.push({
        title: S("geographic"),
        facts: [],
        tables: [
          { title: t("ops.staff.reports.f.byCounty"), rows: list(g.farmers_by_county).map((r) => ({ label: String(r.county || t("ops.staff.reports.f.notSet")), value: f.number(num(r.count)) })) },
          { title: t("ops.staff.reports.f.bySubCounty"), rows: list(g.farmers_by_subcounty).map((r) => ({ label: String(r.subCounty || t("ops.staff.reports.f.notSet")), value: f.number(num(r.count)) })) },
          {
            title: t("ops.staff.reports.f.centresByPlace"),
            rows: list(g.centers_by_location).map((r) => ({ label: [r.subCounty, r.county].filter(Boolean).join(", ") || t("ops.staff.reports.f.notSet"), value: f.number(num(r.count)) })),
          },
        ],
      });
    }
    const fg = obj(p.farmerGroups);
    if (fg) {
      blocks.push({
        title: S("groups"),
        facts: [L("groups", f.number(num(fg.farmer_groups_count))), L("groupMembers", f.number(num(fg.farmer_group_members_total))), L("noGroup", f.number(num(fg.farmers_unassigned_count)))],
        tables: [],
      });
    }
    const e = obj(p.transactionEvidence);
    if (e) {
      blocks.push({
        title: S("evidence"),
        facts: [
          L("ordersInPeriod", f.number(num(e.total_orders_in_period))),
          L("withProof", f.number(num(e.orders_with_payment_evidence))),
          L("withoutProof", f.number(num(e.orders_without_evidence))),
          L("delivered", f.number(num(e.orders_delivered_count))),
          L("disputed", f.number(num(e.disputed_orders_count))),
          L("proofShare", pct(e.evidence_coverage_pct)),
          L("deliveredShare", pct(e.delivery_rate_pct)),
          L("disputedShare", pct(e.dispute_rate_pct)),
        ],
        tables: [],
      });
    }
    const trends = list(p.trends);
    if (trends.length) {
      blocks.push({
        title: S("trends"),
        facts: [],
        tables: [
          {
            title: t("ops.staff.reports.f.ordersByDay"),
            rows: trends.map((r) => ({ label: f.date(String(r.date)), value: t("ops.staff.reports.f.dayLine", { orders: f.number(num(r.orders)), value: f.money(num(r.revenue)) }) })),
          },
        ],
      });
    }
    return blocks.map((b) => ({ ...b, tables: b.tables.filter((x) => x.rows.length > 0) })).filter((b) => b.facts.length || b.tables.length);
  };
}

export function StaffReports() {
  const t = useT();
  const f = useFormat();
  const errorText = useErrorText();
  const build = useBuild();
  const templates = useLoad(
    () =>
      apiGet<Template[]>("/analytics/report-templates", undefined, quiet)
        .then((r) => (Array.isArray(r) ? r : []))
        .catch(() => [] as Template[]),
    [],
  );
  const fromServer = templates.data ?? [];
  // Offered: the five grouped reports the server has (all five on an older server that lists none),
  // plus any new template the screen does not know yet (under "Other").
  const offered: Template[] = fromServer.length
    ? fromServer.filter((x) => OFFERED.includes(x.id) || !(KNOWN as readonly string[]).includes(x.id))
    : OFFERED.map((id) => ({ id }));
  const groups = [
    ...GROUPS.map((g) => ({ id: g.id, items: g.kinds.map((k) => offered.find((x) => x.id === k)).filter((x): x is Template => !!x) })),
    { id: "other", items: offered.filter((x) => !OFFERED.includes(x.id)) },
  ].filter((g) => g.items.length > 0);
  const [kind, setKind] = useState<string>("financial");
  const [range, setRange] = useState<Range>("month");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [dateError, setDateError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<Payload | null>(null);
  const reportRef = useRef<HTMLDivElement>(null);
  const saved = useLoad(() => apiGet<Saved[]>("/analytics/reports", { limit: 60 }, quiet).then((r) => (Array.isArray(r) ? latestOfEach(r).slice(0, 20) : [])), []);
  const kindName = (id?: string, fallback?: string) =>
    t.dynamic(`ops.staff.reports.kinds.${id}.name`, undefined, fallback || offered.find((x) => x.id === id)?.name || t("ops.staff.reports.otherReport"));
  const kindAbout = (id: string) =>
    t.dynamic(`ops.desk3.reports.about.${id}`, undefined, t.dynamic(`ops.staff.reports.kinds.${id}.about`, undefined, offered.find((x) => x.id === id)?.description ?? ""));
  const rangeName = (r?: string, p?: { startDate?: string; endDate?: string }) =>
    r === "custom"
      ? p?.startDate && p?.endDate
        ? t("ops.staff.analytics.between", { from: f.date(p.startDate), to: f.date(p.endDate) })
        : t("ops.desk3.reports.custom")
      : t.dynamic(`ops.staff.analytics.ranges.${r}`, undefined, "");

  const generate = async () => {
    setDateError(null);
    if (range === "custom") {
      const today = nairobiToday();
      if (!from || !to) return setDateError(t("ops.desk3.reports.datesRequired"));
      if (from > to) return setDateError(t("ops.desk3.reports.datesOrder"));
      if (from > today) return setDateError(t("ops.desk3.reports.datesFuture"));
    }
    setBusy(true);
    setError(null);
    try {
      const parameters = range === "custom" ? { timeRange: "custom", startDate: dayStart(from), endDate: dayEnd(to) } : { timeRange: range };
      const r = await apiPost<Payload>("/analytics/reports/generate", { templateId: kind, parameters }, quiet);
      setReport(r);
      void saved.reload();
    } catch (e) {
      setError(errorText(e, "ops.staff.reports.failed"));
    } finally {
      setBusy(false);
    }
  };
  const open = async (s: Saved) => {
    setBusy(true);
    setError(null);
    try {
      const r = await apiGet<Payload>(`/analytics/reports/${encodeURIComponent(s.id)}`, undefined, quiet);
      setReport({ ...r, id: s.id, templateId: s.templateId, templateName: s.templateName, parameters: s.parameters ?? r.parameters, generatedAt: s.createdAt });
      requestAnimationFrame(() => document.getElementById("report-h")?.scrollIntoView({ block: "start" }));
    } catch (e) {
      setError(errorText(e, "ops.staff.reports.failed"));
    } finally {
      setBusy(false);
    }
  };

  const blocks = report ? build(report) : [];
  const periodLine = report
    ? [
        report.parameters?.timeRange === "custom" ? "" : rangeName(report.parameters?.timeRange),
        report.dateRange?.start
          ? t("ops.staff.analytics.between", {
              from: f.date(report.dateRange.start),
              to: f.date(Math.min(Date.parse(report.dateRange.end), Date.parse(report.generatedAt ?? "") || Date.now())),
            })
          : rangeName(report.parameters?.timeRange, report.parameters),
        report.generatedAt ? t("ops.staff.reports.madeOn", { when: f.dateTime(report.generatedAt) }) : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  const fileBase = report ? `${report.templateId ?? "report"}-${report.parameters?.timeRange ?? ""}-${nairobiToday()}` : "report";
  const exportCsv = () => {
    const rows: unknown[][] = blocks.flatMap((b) => [
      ...b.facts.map((l) => [b.title, l.label, l.value]),
      ...b.tables.flatMap((x) => x.rows.map((l) => [`${b.title} — ${x.title}`, l.label, l.value])),
    ]);
    downloadCsv(fileBase, [t("ops.staff.reports.csv.section"), t("ops.staff.reports.csv.item"), t("ops.staff.reports.csv.value")], rows);
  };
  const exportPdf = async () => {
    if (!reportRef.current) return;
    setPdfBusy(true);
    setError(null);
    try {
      const { exportReportToPdf } = await import("@/lib/export-report-pdf");
      await exportReportToPdf(reportRef.current, {
        filename: `${fileBase}.pdf`,
        brand: t("common.brand.name"),
        title: report ? kindName(report.templateId, report.templateName) : undefined,
        subtitle: periodLine,
        pageLabel: t("ops.desk3.reports.page"),
      });
    } catch {
      setError(t("ops.staff.reports.pdfFailed"));
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.staff.reports.title")} description={t("ops.staff.reports.description")} />
      <OpsCard className="print:hidden">
        <h2 className="text-xl font-bold">{t("ops.staff.reports.makeTitle")}</h2>
        <fieldset className="flex min-w-0 flex-col gap-3">
          <legend className="mb-1 text-base font-semibold">{t("ops.staff.reports.which")}</legend>
          <div className="grid gap-4 lg:grid-cols-3">
            {groups.map((g) => (
              <div key={g.id} className="flex min-w-0 flex-col gap-2">
                <p className="text-sm font-semibold text-muted-foreground">{t.dynamic(`ops.desk3.reports.groups.${g.id}`, undefined, g.id)}</p>
                {g.items.map((x) => (
                  <label
                    key={x.id}
                    className={`flex min-h-14 cursor-pointer items-start gap-3 rounded-lg border p-3 ${kind === x.id ? "border-primary bg-primary/5" : "border-border"}`}
                  >
                    <input type="radio" name="report-kind" className="mt-1 size-5 shrink-0" checked={kind === x.id} onChange={() => setKind(x.id)} />
                    <span className="flex min-w-0 flex-col">
                      <span className="text-base font-semibold">{kindName(x.id, x.name)}</span>
                      {kindAbout(x.id) && <span className="text-sm text-muted-foreground">{kindAbout(x.id)}</span>}
                    </span>
                  </label>
                ))}
              </div>
            ))}
          </div>
        </fieldset>
        <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] md:items-end [&>*]:min-w-0">
          <Field>
            <FieldLabel>{t("ops.common.period")}</FieldLabel>
            <OptionSelect value={range} onValueChange={(v) => setRange(v as Range)} options={RANGES.map((r) => ({ value: r, label: rangeName(r) }))} />
          </Field>
          {range === "custom" ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field data-invalid={!!dateError || undefined}>
                <FieldLabel>{t("ops.common.from")}</FieldLabel>
                <Input type="date" value={from} max={nairobiToday()} onChange={(e) => setFrom(e.target.value)} aria-invalid={!!dateError} />
              </Field>
              <Field data-invalid={!!dateError || undefined}>
                <FieldLabel>{t("ops.common.to")}</FieldLabel>
                <Input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} aria-invalid={!!dateError} />
              </Field>
              {dateError && <FieldError className="sm:col-span-2">{dateError}</FieldError>}
            </div>
          ) : (
            <span className="hidden md:block" />
          )}
          <Button className="w-full max-w-full whitespace-normal md:w-auto" disabled={busy} onClick={generate}>
            <IconFileText aria-hidden="true" />
            {busy ? t("common.states.loading") : t("ops.staff.reports.make")}
          </Button>
        </div>
        <InlineError>{error}</InlineError>
      </OpsCard>

      {report && (
        <Section
          id="report"
          title={kindName(report.templateId, report.templateName)}
          action={
            blocks.length > 0 ? (
              <div className="flex flex-wrap gap-2 print:hidden">
                <Button variant="outline" onClick={exportCsv}>
                  <IconDownload aria-hidden="true" />
                  {t("ops.common.downloadCsv")}
                </Button>
                <Button variant="outline" disabled={pdfBusy} onClick={() => void exportPdf()}>
                  <IconDownload aria-hidden="true" />
                  {pdfBusy ? t("common.states.loading") : t("ops.staff.reports.downloadPdf")}
                </Button>
                <Button variant="outline" onClick={() => window.print()}>
                  <IconPrinter aria-hidden="true" />
                  {t("ops.staff.reports.print")}
                </Button>
              </div>
            ) : undefined
          }
        >
          <div ref={reportRef} className="flex flex-col gap-4 bg-background">
            {/* The PDF prints this line in its header. */}
            <p data-pdf-skip className="text-base text-muted-foreground">{periodLine}</p>
            {blocks.length === 0 ? (
              <EmptyState title={t("ops.staff.reports.cannotShow")} offlineAware={false} />
            ) : (
              blocks.map((b) => (
                <OpsCard key={b.title}>
                  <h3 className="text-lg font-bold">{b.title}</h3>
                  {b.facts.length > 0 && (
                    <Facts className="sm:grid-cols-3 lg:grid-cols-4">
                      {b.facts.map((l) => (
                        <Fact key={l.label} label={l.label}>
                          {l.value}
                        </Fact>
                      ))}
                    </Facts>
                  )}
                  {b.note && <p className="text-sm text-muted-foreground">{b.note}</p>}
                  {b.tables.length > 0 && (
                    <div className="grid gap-4 lg:grid-cols-2">
                      {b.tables.map((x) => (
                        <Breakdown key={x.title} title={x.title}>
                          <Table label={x.title}>
                            <TableHeader>
                              <TableRow>
                                <TableHead scope="col">{t("ops.staff.reports.csv.item")}</TableHead>
                                <TableHead scope="col" className="text-right">
                                  {t("ops.staff.reports.csv.value")}
                                </TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {x.rows.map((l, i) => (
                                <TableRow key={`${l.label}-${i}`}>
                                  <TableCell className="whitespace-normal text-base">{l.label}</TableCell>
                                  <TableCell className="text-right text-base tabular-nums">{l.value}</TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </Breakdown>
                      ))}
                    </div>
                  )}
                </OpsCard>
              ))
            )}
          </div>
        </Section>
      )}

      <Section id="saved" title={t("ops.staff.reports.savedTitle")} className="print:hidden">
        {saved.error ? (
          <ErrorState error={saved.error} onRetry={saved.reload} />
        ) : !saved.data ? (
          <SkeletonList count={2} />
        ) : saved.data.length === 0 ? (
          <EmptyState title={t("ops.staff.reports.noSaved")} description={t("ops.staff.reports.noSavedBody")} offlineAware={false} />
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card">
            {saved.data.map((s) => (
              <li key={s.id} className="flex min-h-14 flex-wrap items-center justify-between gap-2 px-4 py-2">
                <span className="flex min-w-0 flex-col">
                  <span className="text-base font-semibold">{kindName(s.templateId, s.templateName)}</span>
                  <span className="text-sm text-muted-foreground">
                    {[rangeName(s.parameters?.timeRange, s.parameters), t("ops.staff.reports.madeOn", { when: f.dateTime(s.createdAt) })].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => void open(s)}
                  aria-label={t("ops.staff.reports.openNamed", { name: kindName(s.templateId, s.templateName), when: f.dateTime(s.createdAt) })}
                >
                  {t("ops.staff.reports.open")}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

function Breakdown({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h4 className="text-base font-bold">{title}</h4>
      <div className="rounded-xl border border-border bg-card">{children}</div>
    </section>
  );
}

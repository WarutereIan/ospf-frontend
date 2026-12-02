/**
 * Staff / admin — reports. Pick one of four plain reports and a period; the
 * server builds and saves it; the figures show here in plain words and
 * download as CSV (exactly what is shown). Earlier reports can be reopened.
 */
import { useState, type ReactNode } from "react";
import { IconDownload, IconFileText } from "@tabler/icons-react";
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
import { Field, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Fact, Facts, InlineError, OpsCard, Section, useErrorText, useLoad } from "@/components/ops/kit";
import "@/i18n/ns/ops";

const quiet = { showErrorToast: false } as const;
const KINDS = ["financial", "operational", "user-activity", "transaction-evidence"] as const;
type Kind = (typeof KINDS)[number];
const RANGES = ["week", "month", "quarter", "year"] as const;
type Range = (typeof RANGES)[number];

type Payload = Record<string, unknown> & {
  id?: string;
  templateId?: string;
  generatedAt?: string;
  parameters?: { timeRange?: string };
  dateRange?: { start: string; end: string };
};
interface Saved {
  id: string;
  templateId: string;
  templateName?: string;
  parameters?: { timeRange?: string };
  createdAt: string;
}

/** One figure: a label and an already formatted value. */
type Line = { label: string; value: string };
/** A breakdown table: label → count. */
type Breakdown = { title: string; rows: Line[] };
type Built = { facts: Line[]; breakdowns: Breakdown[] };

const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const list = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);

function useBuild() {
  const t = useT();
  const f = useFormat();
  const role = (r: unknown) => t.dynamic(`common.roles.${String(r).toLowerCase()}`, undefined, t("common.roles.unknown"));
  const stage = (s: unknown) => t.dynamic(`status.order.${String(s).toUpperCase()}`, undefined, t("status.unknown"));
  const L = (key: string, value: string): Line => ({ label: t.dynamic(`ops.staff.reports.f.${key}`, undefined, key), value });
  return (kind: string, p: Payload): Built => {
    const s = obj(p.summary);
    if (kind === "financial") {
      const fin = obj(p.financial);
      return {
        facts: [
          L("orders", f.number(num(s.totalOrders))),
          L("orderValue", f.money(num(fin.total_revenue ?? s.totalRevenue))),
          L("average", f.money(num(fin.average_order_value ?? s.averageOrderValue))),
          L("kgSold", f.kg(num(fin.total_volume_kg))),
          L("pricePerKg", f.pricePerKg(num(fin.average_price_per_kg))),
          L("paymentsDeclared", f.number(num(fin.payments_secured_count))),
          L("paymentsWaiting", f.number(num(fin.payments_pending_count))),
        ],
        breakdowns: [{ title: t("ops.staff.reports.f.byStage"), rows: list(fin.order_status_distribution).map((r) => ({ label: stage(r.status), value: f.number(num(r.count)) })) }],
      };
    }
    if (kind === "operational") {
      const op = obj(p.operational);
      const q = obj(p.quality);
      return {
        facts: [
          L("received", f.kg(num(op.stock_in_quantity_kg))),
          L("sentOut", f.kg(num(op.stock_out_quantity_kg))),
          L("freshNow", f.kg(num(op.inventory_fresh_kg))),
          L("centres", f.number(num(op.centers_count))),
          L("activeCentres", f.number(num(op.centers_with_activity_count))),
          L("lost", f.kg(num(q.wastage_quantity_kg))),
        ],
        breakdowns: [],
      };
    }
    if (kind === "user-activity") {
      const u = obj(p.users);
      const g = obj(p.geographic);
      const fg = obj(p.farmerGroups);
      return {
        facts: [
          L("accounts", f.number(num(u.total_users))),
          L("farmers", f.number(num(u.total_farmers))),
          L("buyers", f.number(num(u.total_buyers))),
          L("newFarmers", f.number(num(u.new_farmers_in_period))),
          L("newBuyers", f.number(num(u.new_buyers_in_period))),
          L("signedIn", f.number(num(u.last_login_count))),
          L("groups", f.number(num(fg.farmer_groups_count))),
          L("noGroup", f.number(num(fg.farmers_unassigned_count))),
        ],
        breakdowns: [
          { title: t("ops.staff.reports.f.byRole"), rows: list(u.user_role_distribution).map((r) => ({ label: role(r.role), value: f.number(num(r.count)) })) },
          {
            title: t("ops.staff.reports.f.bySubCounty"),
            rows: list(g.farmers_by_subcounty).map((r) => ({ label: String(r.subCounty || t("ops.staff.reports.f.notSet")), value: f.number(num(r.count)) })),
          },
        ],
      };
    }
    const e = obj(p.transactionEvidence);
    return {
      facts: [
        L("ordersInPeriod", f.number(num(e.total_orders_in_period ?? s.totalOrders))),
        L("withProof", f.number(num(e.orders_with_payment_evidence))),
        L("withoutProof", f.number(num(e.orders_without_evidence))),
        L("delivered", f.number(num(e.orders_delivered_count))),
        L("disputed", f.number(num(e.disputed_orders_count))),
      ],
      breakdowns: [],
    };
  };
}

export function StaffReports() {
  const t = useT();
  const f = useFormat();
  const errorText = useErrorText();
  const build = useBuild();
  const [kind, setKind] = useState<Kind>("financial");
  const [range, setRange] = useState<Range>("month");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<Payload | null>(null);
  const known = (id?: string) => (KINDS as readonly string[]).includes(String(id));
  // Reports of other kinds (made by older screens) cannot be shown in plain words, so they are not listed.
  const saved = useLoad(() => apiGet<Saved[]>("/analytics/reports", { limit: 50 }, quiet).then((r) => (Array.isArray(r) ? r.filter((x) => known(x.templateId)).slice(0, 20) : [])), []);
  const kindName = (id?: string) => (known(id) ? t(`ops.staff.reports.kinds.${id as Kind}.name`) : t("ops.staff.reports.otherReport"));
  const rangeName = (r?: string) => t.dynamic(`ops.staff.analytics.ranges.${r}`, undefined, "");

  const generate = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await apiPost<Payload>("/analytics/reports/generate", { templateId: kind, parameters: { timeRange: range } }, quiet);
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
      setReport({ ...r, id: s.id, templateId: s.templateId, parameters: s.parameters, generatedAt: s.createdAt });
    } catch (e) {
      setError(errorText(e, "ops.staff.reports.failed"));
    } finally {
      setBusy(false);
    }
  };

  const built = report && known(report.templateId) ? build(String(report.templateId), report) : null;
  const exportCsv = () => {
    if (!report || !built) return;
    const name = kindName(report.templateId);
    const rows: unknown[][] = [
      ...built.facts.map((l) => [name, l.label, l.value]),
      ...built.breakdowns.flatMap((b) => b.rows.map((l) => [b.title, l.label, l.value])),
    ];
    downloadCsv(`${report.templateId}-${report.parameters?.timeRange ?? ""}-${nairobiToday()}`, [t("ops.staff.reports.csv.section"), t("ops.staff.reports.csv.item"), t("ops.staff.reports.csv.value")], rows);
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.staff.reports.title")} description={t("ops.staff.reports.description")} />
      <OpsCard>
        <h2 className="text-xl font-bold">{t("ops.staff.reports.makeTitle")}</h2>
        <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] md:items-end">
          <Field>
            <FieldLabel>{t("ops.staff.reports.which")}</FieldLabel>
            <OptionSelect value={kind} onValueChange={(v) => setKind(v as Kind)} options={KINDS.map((k) => ({ value: k, label: t(`ops.staff.reports.kinds.${k}.name`) }))} />
          </Field>
          <Field>
            <FieldLabel>{t("ops.common.period")}</FieldLabel>
            <OptionSelect value={range} onValueChange={(v) => setRange(v as Range)} options={RANGES.map((r) => ({ value: r, label: rangeName(r) }))} />
          </Field>
          <Button className="w-full md:w-auto" disabled={busy} onClick={generate}>
            <IconFileText aria-hidden="true" />
            {busy ? t("common.states.loading") : t("ops.staff.reports.make")}
          </Button>
        </div>
        <p className="text-base text-muted-foreground">{t(`ops.staff.reports.kinds.${kind}.about`)}</p>
        <InlineError>{error}</InlineError>
      </OpsCard>

      {report && (
        <Section
          id="report"
          title={kindName(report.templateId)}
          action={
            built ? (
              <Button variant="outline" onClick={exportCsv}>
                <IconDownload aria-hidden="true" />
                {t("ops.common.downloadCsv")}
              </Button>
            ) : undefined
          }
        >
          <p className="text-base text-muted-foreground">
            {[
              rangeName(report.parameters?.timeRange),
              report.dateRange ? t("ops.staff.analytics.between", { from: f.date(report.dateRange.start), to: f.date(Math.min(Date.parse(report.dateRange.end), Date.parse(report.generatedAt ?? "") || Date.now())) }) : "",
              report.generatedAt ? t("ops.staff.reports.madeOn", { when: f.dateTime(report.generatedAt) }) : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {!built ? (
            <EmptyState title={t("ops.staff.reports.cannotShow")} offlineAware={false} />
          ) : (
            <>
              <OpsCard>
                <Facts className="sm:grid-cols-3 lg:grid-cols-4">
                  {built.facts.map((l) => (
                    <Fact key={l.label} label={l.label}>
                      {l.value}
                    </Fact>
                  ))}
                </Facts>
                {report.templateId === "financial" && <p className="text-sm text-muted-foreground">{t("ops.staff.analytics.valueNote")}</p>}
              </OpsCard>
              {built.breakdowns.length > 0 && (
                <div className="grid gap-6 lg:grid-cols-2">
                  {built.breakdowns.map((b) => (
                    <Breakdown key={b.title} title={b.title}>
                      {b.rows.length === 0 ? (
                        <p className="px-4 py-3 text-base text-muted-foreground">{t("ops.staff.reports.nothing")}</p>
                      ) : (
                        <Table label={b.title}>
                          <TableHeader>
                            <TableRow>
                              <TableHead scope="col">{t("ops.staff.reports.csv.item")}</TableHead>
                              <TableHead scope="col" className="text-right">
                                {t("ops.staff.reports.count")}
                              </TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {b.rows.map((l) => (
                              <TableRow key={l.label}>
                                <TableCell className="whitespace-normal text-base">{l.label}</TableCell>
                                <TableCell className="text-right text-base tabular-nums">{l.value}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </Breakdown>
                  ))}
                </div>
              )}
            </>
          )}
        </Section>
      )}

      <Section id="saved" title={t("ops.staff.reports.savedTitle")}>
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
                  <span className="text-base font-semibold">{kindName(s.templateId)}</span>
                  <span className="text-sm text-muted-foreground">
                    {[rangeName(s.parameters?.timeRange), t("ops.staff.reports.madeOn", { when: f.dateTime(s.createdAt) })].filter(Boolean).join(" · ")}
                  </span>
                </span>
                {known(s.templateId) && (
                  <Button variant="outline" size="sm" disabled={busy} onClick={() => void open(s)} aria-label={t("ops.staff.reports.openNamed", { name: kindName(s.templateId), when: f.dateTime(s.createdAt) })}>
                    {t("ops.staff.reports.open")}
                  </Button>
                )}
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
      <h3 className="text-lg font-bold">{title}</h3>
      <div className="rounded-xl border border-border bg-card">{children}</div>
    </section>
  );
}

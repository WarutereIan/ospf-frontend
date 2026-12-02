/**
 * Earnings: finished jobs with the price agreed with the customer, filtered by period (this month,
 * last month, all, or chosen dates) and — on the parity server — by paid / not paid yet, with
 * "Mark as paid" (customers pay the transporter directly) and a delivery receipt per job.
 * On an older backend the same numbers are worked out from the transporter's completed jobs.
 */
import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useFormat, useT } from "@/i18n";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { nairobiToday } from "@/lib/format";
import { num, personName, transportApi } from "@/services/opsApi";
import { transportParityApi, type ParityEarnings, type ParityEarningsJob } from "@/services/parityOpsApi";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusChip } from "@/components/ui/status-chip";
import { Money } from "@/components/ui/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { Fact, Facts, InlineError, OpsCard, OpsDialog, useErrorText, useLoad } from "@/components/ops/kit";
import { DeliveryReceiptDialog } from "@/components/ops/TransportReceipts";
import "@/i18n/ns/ops";

type Period = "month" | "lastMonth" | "all" | "custom";
type Pay = "all" | "paid" | "pending";

/** First and last day (YYYY-MM-DD, Nairobi) of this or last month. */
function monthRange(offset: 0 | -1): { from: string; to: string } {
  const [y, m] = nairobiToday().split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + offset, 1));
  const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
  return { from: d.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) };
}

const finishedOn = (j: ParityEarningsJob) => j.completedAt ?? (j as { actualDelivery?: string | null }).actualDelivery ?? (j as { updatedAt?: string | null }).updatedAt ?? null;
/** Nairobi calendar day of a timestamp. */
const dayOf = (iso: string) => new Date(new Date(iso).getTime() + 3 * 3_600_000).toISOString().slice(0, 10);

export function TransporterEarnings() {
  const t = useT();
  const f = useFormat();
  const { user } = useAuth();
  const [period, setPeriod] = useState<Period>("month");
  const [pay, setPay] = useState<Pay>("all");
  const [from, setFrom] = useState(monthRange(0).from);
  const [to, setTo] = useState(nairobiToday());
  const [paying, setPaying] = useState<ParityEarningsJob | null>(null);
  const [receiptFor, setReceiptFor] = useState<string | null>(null);
  const range = period === "month" ? monthRange(0) : period === "lastMonth" ? monthRange(-1) : period === "custom" ? { from, to } : null;

  const data = useLoad(async (): Promise<ParityEarnings> => {
    const e = await transportParityApi.earnings({ from: range?.from, to: range?.to, status: pay === "all" ? undefined : pay });
    if (e) return e;
    // Oldest servers: no earnings endpoint; use the transporter's completed jobs.
    const done = (await transportApi.requests()).filter((r) => r.providerId === user?.id && r.status === "COMPLETED");
    const jobs: ParityEarningsJob[] = done.map((r) => ({
      id: r.id,
      requestNumber: r.requestNumber,
      orderNumber: r.order?.orderNumber,
      agreedCost: r.agreedCost,
      completedAt: r.actualDelivery,
      pickupLocation: r.pickupLocation,
      deliveryLocation: r.deliveryLocation,
    }));
    return { totals: { completedJobs: jobs.length, jobsWithPrice: jobs.filter((j) => num(j.agreedCost) > 0).length, totalAgreedCost: jobs.reduce((s, j) => s + num(j.agreedCost), 0) }, jobs };
  }, [user?.id, range?.from, range?.to, pay]);

  const allJobs = data.data?.jobs ?? [];
  const payKnown = allJobs.some((j) => j.paymentStatus === "PAID" || j.paymentStatus === "PENDING") || data.data?.totals.paidTotal !== undefined;
  // The period is also applied here: an older server ignores from/to.
  const jobs = allJobs.filter((j) => {
    const d = finishedOn(j);
    if (range && (!d || dayOf(d) < range.from || dayOf(d) > range.to)) return false;
    if (payKnown && pay !== "all" && (j.paymentStatus ?? "PENDING").toLowerCase() !== pay) return false;
    return true;
  });
  // Server totals cover every job of the period (the list shows the latest 100).
  const serverTotals = data.data?.totals.periodTotal !== undefined ? data.data.totals : null;
  const total = serverTotals ? num(serverTotals.periodTotal) : jobs.reduce((s, j) => s + num(j.agreedCost), 0);
  const paidTotal = serverTotals && pay !== "pending" ? num(serverTotals.paidTotal) : jobs.filter((j) => j.paymentStatus === "PAID").reduce((s, j) => s + num(j.agreedCost), 0);
  const jobCount = serverTotals ? num(serverTotals.completedJobs) : jobs.length;
  const noPrice = jobs.filter((j) => num(j.agreedCost) <= 0).length;
  const periodLabel = range ? t("ops.transport.earnings.range", { from: f.date(`${range.from}T12:00:00+03:00`), to: f.date(`${range.to}T12:00:00+03:00`) }) : t("ops.transport.earnings.allTime");

  // Rows are named by who or where (people remember "Sarah, Machakos", not "TR-…"); the number is small print.
  const customer = (j: ParityEarningsJob) => {
    const x = j as ParityEarningsJob & { requesterName?: string | null; requester?: { name?: string | null; firstName?: string | null; lastName?: string | null } | null };
    return x.requesterName || personName((x.requester ?? null) as Parameters<typeof personName>[0], "") || "";
  };
  const jobTitle = (j: ParityEarningsJob) => {
    const who = customer(j);
    const place = j.deliveryLocation || j.pickupLocation || "";
    return who && place ? `${who} · ${place}` : who || place || (j.orderNumber ?? j.requestNumber ?? "");
  };
  const ref = (j: ParityEarningsJob) => j.orderNumber ?? j.requestNumber ?? "";
  const payChip = (j: ParityEarningsJob) =>
    !payKnown ? null : j.paymentStatus === "PAID" ? (
      <StatusChip tone="success" size="sm" label={t("ops.transport.earnings.paid")} />
    ) : (
      <StatusChip tone="warning" size="sm" label={t("ops.transport.earnings.pending")} />
    );
  const actions = (j: ParityEarningsJob) => (
    <div className="flex flex-col gap-2 sm:flex-row">
      {payKnown && j.paymentStatus !== "PAID" && (
        <Button variant="outline" className="w-full sm:w-auto" onClick={() => setPaying(j)}>
          {t("ops.transport.earnings.markPaid")}
        </Button>
      )}
      {/* Delivery receipts come with the same server version as payment status. */}
      {payKnown && (
        <Button variant="ghost" className="w-full sm:w-auto" onClick={() => setReceiptFor(j.id)}>
          {t("ops.transport.receipts.open")}
        </Button>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("ops.transport.earnings.title")} description={t("ops.transport.earnings.description")} />
      <div className="flex flex-col gap-3">
        <div role="group" aria-label={t("ops.transport.earnings.period")} className="flex flex-wrap gap-2">
          {(["month", "lastMonth", "all", "custom"] as Period[]).map((p) => (
            <Button key={p} className="max-w-full whitespace-normal" variant={period === p ? "secondary" : "outline"} aria-pressed={period === p} onClick={() => setPeriod(p)}>
              {t(`ops.transport.earnings.periods.${p}`)}
            </Button>
          ))}
        </div>
        {period === "custom" && (
          <div className="grid gap-3 sm:max-w-md sm:grid-cols-2 [&>*]:min-w-0">
            <Field>
              <FieldLabel>{t("ops.transport.earnings.from")}</FieldLabel>
              <Input type="date" className="min-w-0" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
            </Field>
            <Field>
              <FieldLabel>{t("ops.transport.earnings.to")}</FieldLabel>
              <Input type="date" className="min-w-0" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
            </Field>
          </div>
        )}
        {payKnown && (
          <div role="group" aria-label={t("ops.transport.earnings.payment")} className="flex flex-wrap gap-2">
            {(["all", "paid", "pending"] as Pay[]).map((p) => (
              <Button key={p} className="max-w-full whitespace-normal" variant={pay === p ? "secondary" : "outline"} aria-pressed={pay === p} onClick={() => setPay(p)}>
                {t(`ops.transport.earnings.pays.${p}`)}
              </Button>
            ))}
          </div>
        )}
      </div>
      {data.data && (
        <OpsCard>
          <p className="text-sm text-muted-foreground">{periodLabel}</p>
          <Facts>
            <Fact label={t("ops.transport.earnings.agreedTotal")}>
              <Money amount={total} size="xl" />
              <span className="block text-sm font-normal text-muted-foreground">{t("ops.transport.earnings.jobs", { count: jobCount })}</span>
            </Fact>
            {payKnown && (
              <Fact label={t("ops.transport.earnings.paidSoFar")}>
                <Money amount={paidTotal} size="lg" />
                <span className="block text-sm font-normal text-muted-foreground">
                  {t("ops.transport.earnings.stillToCollect", { amount: f.money(Math.max(0, total - paidTotal)) })}
                </span>
              </Fact>
            )}
          </Facts>
          {noPrice > 0 && <p className="text-sm text-muted-foreground">{t("ops.transport.earnings.noPriceNote", { count: noPrice })}</p>}
          <p className="text-sm text-muted-foreground">{t("ops.transport.earnings.honest")}</p>
        </OpsCard>
      )}
      <DataList<ParityEarningsJob>
        label={t("ops.transport.earnings.list")}
        items={jobs}
        getKey={(j) => j.id}
        loading={data.loading}
        error={data.error || undefined}
        onRetry={data.reload}
        empty={
          allJobs.length > 0 ? (
            <EmptyState title={t("ops.transport.earnings.noneInFilter")} offlineAware={false} />
          ) : (
            <EmptyState title={t("ops.transport.earnings.empty")} description={t("ops.transport.earnings.emptyBody")} />
          )
        }
        renderCard={(j) => (
          <OpsCard as="article">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-lg font-bold">{jobTitle(j)}</h2>
                <p className="text-base text-muted-foreground">
                  {customer(j) ? [j.pickupLocation, j.deliveryLocation].filter(Boolean).join(" → ") : j.pickupLocation ? `${t("ops.transport.jobs.from")} ${j.pickupLocation}` : ""}
                </p>
                <p className="text-sm text-muted-foreground">{[finishedOn(j) ? f.date(finishedOn(j)!) : "", ref(j)].filter(Boolean).join(" · ")}</p>
              </div>
              <div className="flex flex-col items-end gap-1">
                {num(j.agreedCost) > 0 ? <Money amount={j.agreedCost} className="whitespace-nowrap" /> : <span className="text-base text-muted-foreground">{t("ops.transport.earnings.noPrice")}</span>}
                {payChip(j)}
              </div>
            </div>
            {j.paymentStatus === "PAID" && (j.paidAt || j.paymentReference) && (
              <p className="text-sm text-muted-foreground">{[j.paidAt ? t("ops.transport.earnings.paidOn", { date: f.date(j.paidAt) }) : "", j.paymentReference ?? ""].filter(Boolean).join(" · ")}</p>
            )}
            {actions(j)}
          </OpsCard>
        )}
        columns={[
          {
            id: "ref",
            header: t("ops.transport.earnings.job"),
            className: "whitespace-normal",
            cell: (j) => (
              <span>
                <span className="block font-semibold">{jobTitle(j)}</span>
                <span className="text-sm text-muted-foreground">{ref(j)}</span>
              </span>
            ),
          },
          { id: "route", header: t("ops.transport.earnings.route"), className: "whitespace-normal", cell: (j) => [j.pickupLocation, j.deliveryLocation].filter(Boolean).join(" → ") },
          { id: "date", header: t("ops.transport.earnings.finished"), cell: (j) => (finishedOn(j) ? f.date(finishedOn(j)!) : "") },
          {
            id: "amount",
            header: t("ops.transport.jobs.agreedPrice"),
            align: "right",
            cell: (j) => (num(j.agreedCost) > 0 ? <Money amount={j.agreedCost} size="sm" /> : t("ops.transport.earnings.noPrice")),
          },
          ...(payKnown ? [{ id: "pay", header: t("ops.transport.earnings.payment"), cell: (j: ParityEarningsJob) => payChip(j) }] : []),
          { id: "act", header: <span className="sr-only">{t("ops.common.actions")}</span>, cell: (j) => actions(j), align: "right" as const },
        ]}
      />
      {paying && (
        <MarkPaidDialog
          job={paying}
          onClose={() => setPaying(null)}
          onDone={() => {
            setPaying(null);
            void data.reload();
          }}
        />
      )}
      {receiptFor && <DeliveryReceiptDialog requestId={receiptFor} onClose={() => setReceiptFor(null)} />}
    </div>
  );
}

function MarkPaidDialog({ job, onClose, onDone }: { job: ParityEarningsJob; onClose: () => void; onDone: () => void }) {
  const t = useT();
  const f = useFormat();
  const errorText = useErrorText();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await transportParityApi.markPaid(job.id, code.trim().toUpperCase() || undefined);
      if (r === null) return setError(t("ops.common.notAvailableYet"));
      const msg = t("ops.transport.earnings.markedPaid", { ref: job.orderNumber ?? job.requestNumber ?? "" });
      showSuccess(msg);
      announce(msg);
      onDone();
    } catch (e) {
      setError(errorText(e, "ops.transport.earnings.markPaidFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.transport.earnings.markPaidTitle", { ref: job.orderNumber ?? job.requestNumber ?? "" })}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button variant="success" className="w-full sm:w-auto" disabled={busy} onClick={submit}>
            {busy ? t("common.states.saving") : t("ops.transport.earnings.markPaidConfirm")}
          </Button>
        </>
      }
    >
      <p className="text-base">
        {num(job.agreedCost) > 0 ? t("ops.transport.earnings.markPaidBody", { amount: f.money(num(job.agreedCost)) }) : t("ops.transport.earnings.markPaidBodyNoPrice")}
      </p>
      <Field>
        <FieldLabel>
          {t("ops.transport.earnings.code")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
        </FieldLabel>
        <Input value={code} maxLength={30} autoCapitalize="characters" onChange={(e) => setCode(e.target.value)} />
      </Field>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

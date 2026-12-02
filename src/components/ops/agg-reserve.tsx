/* eslint-disable react-refresh/only-export-components -- dialog plus the helpers its callers share */
/**
 * Setting stock aside for an order (real reservation, product decision 3):
 * suggested batches (same variety, the order's grade first, oldest first),
 * kg per batch, how long to hold it; "Put back" frees it again. Reserved kg
 * stay in the batch but other orders, losses and transfers cannot use them.
 */
import { useMemo, useState } from "react";
import { IconLock, IconLockOpen } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { aggParityApi, type CenterOrder, type MatchSuggestion, type OrderReservations } from "@/services/aggParityApi";
import { num } from "@/services/opsApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { InlineError, OpsCard, OpsDialog, useErrorText, useGradeLabel, useVarietyLabel } from "@/components/ops/kit";
import { ChipGroup, ChoiceChips } from "@/components/ops/agg-grading";
import { gradeLetter, useVarietyBatches, type PickBatch } from "@/components/ops/agg-batches";
import { AgeBandChip } from "@/components/ops/agg-batch";
import "@/i18n/ns/ops";

export const RESERVABLE = [
  "ORDER_ACCEPTED",
  "PAYMENT_SECURED",
  "READY_TO_PROCESS",
  "PROCESSING",
  "READY_FOR_COLLECTION",
  "AT_AGGREGATION",
  "QUALITY_CHECKED",
  "QUALITY_APPROVED",
];

const active = (r: { status?: string }) => !r.status || r.status === "ACTIVE";

/** Order page section: what is set aside, with "Set aside stock" / "Put back". */
export function ReserveSection({
  order,
  centerId,
  data,
  onChanged,
}: {
  order: CenterOrder;
  centerId: string;
  data: OrderReservations | null | undefined;
  onChanged: () => Promise<void> | void;
}) {
  const t = useT();
  const f = useFormat();
  const grade = useGradeLabel();
  const errorText = useErrorText();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!data) return null;
  const list = data.reservations.filter(active);
  const canReserve = RESERVABLE.includes(order.status) && !order.stockOutRecorded;
  if (!canReserve && list.length === 0) return null;
  const toRelease = Math.max(0, num(data.orderedQuantity) - num(data.releasedQuantity));

  const putBack = async (batchId?: string) => {
    setBusy(batchId ?? "all");
    setError(null);
    try {
      await aggParityApi.unreserve(order.id, batchId);
      const msg = t("ops.aggregation.reserve.putBackDone");
      showSuccess(msg);
      announce(msg);
      await onChanged();
    } catch (e) {
      setError(errorText(e, "ops.aggregation.reserve.failed"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <OpsCard as="article">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <IconLock aria-hidden="true" className="size-5 text-primary" />
            {t("ops.aggregation.reserve.title")}
          </h2>
          <p className="text-base text-muted-foreground">
            {t("ops.aggregation.reserve.progress", { reserved: f.kg(num(data.reservedQuantity)), needed: f.kg(toRelease) })}
          </p>
        </div>
      </div>
      {list.length > 0 && (
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
          {list.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <div className="min-w-0">
                <p className="text-base font-semibold">
                  {t("ops.aggregation.batchCodeValue", { code: r.batchId })} · {f.kg(num(r.quantity))}
                </p>
                <p className="text-sm text-muted-foreground">
                  {[r.batch?.qualityGrade ? grade(r.batch.qualityGrade) : null, r.expiresAt ? t("ops.aggregation.reserve.until", { date: f.date(r.expiresAt) }) : null]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <Button variant="outline" size="sm" disabled={!!busy} onClick={() => putBack(r.batchId)}>
                <IconLockOpen aria-hidden="true" />
                {busy === r.batchId ? t("common.states.saving") : t("ops.aggregation.reserve.putBack")}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <InlineError>{error}</InlineError>
      {canReserve && (
        <Button variant="outline" className="w-full sm:w-auto sm:self-start" onClick={() => setOpen(true)}>
          <IconLock aria-hidden="true" />
          {list.length ? t("ops.aggregation.reserve.change") : t("ops.aggregation.reserve.open")}
        </Button>
      )}
      {open && (
        <ReserveSheet
          order={{ id: order.id, orderNumber: order.orderNumber, variety: order.variety, grade: order.listing?.qualityGrade ?? order.qualityGrade ?? null }}
          centerId={centerId}
          current={data}
          onClose={() => setOpen(false)}
          onSaved={async () => {
            setOpen(false);
            await onChanged();
          }}
        />
      )}
    </OpsCard>
  );
}

const HOLD_DAYS = ["3", "7", "14"] as const;

/** Choose kg per batch to set aside (replaces the order's current set-aside). */
export function ReserveSheet({
  order,
  centerId,
  current,
  suggestions,
  onClose,
  onSaved,
}: {
  order: { id: string; orderNumber: string; variety: string; grade: string | null };
  centerId: string;
  current: OrderReservations;
  suggestions?: MatchSuggestion[];
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const errorText = useErrorText();
  const mine = current.reservations.filter(active);
  const inv = useVarietyBatches(centerId, order.variety, mine);
  const orderGrade = gradeLetter(order.grade);
  const need = Math.max(0, num(current.orderedQuantity) - num(current.releasedQuantity));
  const usable = (b: PickBatch) => b.available + b.reservedForOrder;

  const batches = useMemo(
    () =>
      inv.batches
        .filter((b) => usable(b) > 0)
        .slice()
        .sort((a, b) => {
          const ga = orderGrade && gradeLetter(a.grade) !== orderGrade ? 1 : 0;
          const gb = orderGrade && gradeLetter(b.grade) !== orderGrade ? 1 : 0;
          if (ga !== gb) return ga - gb;
          return new Date(a.stockInDate).getTime() - new Date(b.stockInDate).getTime();
        }),
    [inv.batches, orderGrade],
  );

  /** Start from what is set aside now, else the server's suggestions, else FIFO fill. */
  const initial = useMemo(() => {
    const m: Record<string, string> = {};
    if (mine.length) {
      for (const r of mine) m[r.batchId] = String(num(r.quantity));
      return m;
    }
    if (suggestions?.length) {
      for (const s of suggestions) if (s.suggestedQuantity > 0) m[s.batchId] = String(s.suggestedQuantity);
      return m;
    }
    let left = need;
    for (const b of batches) {
      if (left <= 0) break;
      if (orderGrade && gradeLetter(b.grade) && gradeLetter(b.grade) !== orderGrade) continue;
      const take = Math.min(left, usable(b));
      if (take > 0) {
        m[b.batchId] = String(Math.round(take * 100) / 100);
        left -= take;
      }
    }
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batches.length, need]);
  const [edits, setEdits] = useState<Record<string, string> | null>(null);
  const values = edits ?? initial;
  const [hold, setHold] = useState<(typeof HOLD_DAYS)[number]>("7");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rows = batches.map((b) => {
    const raw = values[b.batchId] ?? "";
    const n = raw === "" ? 0 : Number(raw);
    const bad = !Number.isFinite(n) || n < 0 || n > usable(b) + 1e-9;
    return { b, raw, n: Number.isFinite(n) ? n : 0, bad };
  });
  const total = rows.reduce((s, r) => s + (r.bad ? 0 : r.n), 0);
  const tooMuch = total > need + 1e-9;
  const anyBad = rows.some((r) => r.bad);

  const save = async () => {
    if (anyBad) return setError(t("ops.aggregation.reserve.rowError"));
    if (tooMuch) return setError(t("ops.aggregation.reserve.tooMuch", { kg: f.kg(need) }));
    const allocations = rows.filter((r) => r.n > 0).map((r) => ({ batchId: r.b.batchId, quantity: Math.round(r.n * 100) / 100 }));
    setBusy(true);
    setError(null);
    try {
      if (allocations.length === 0) {
        if (mine.length) await aggParityApi.unreserve(order.id);
      } else {
        const expiresAt = new Date(Date.now() + Number(hold) * 86_400_000).toISOString();
        await aggParityApi.reserve(order.id, allocations, expiresAt);
      }
      const msg = allocations.length ? t("ops.aggregation.reserve.saved", { kg: f.kg(total), order: order.orderNumber }) : t("ops.aggregation.reserve.putBackDone");
      showSuccess(msg);
      announce(msg);
      await onSaved();
    } catch (e) {
      setError(errorText(e, "ops.aggregation.reserve.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <OpsDialog
      open
      wide
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.aggregation.reserve.sheetTitle", { order: order.orderNumber })}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button className="w-full sm:w-auto" disabled={busy || inv.loading} onClick={save}>
            {busy ? t("common.states.saving") : total > 0 ? t("ops.aggregation.reserve.confirm", { kg: f.kg(total) }) : t("ops.aggregation.reserve.confirmNone")}
          </Button>
        </>
      }
    >
      <p className="text-base">
        {t("ops.aggregation.reserve.intro", { kg: f.kg(need), variety: variety(order.variety), grade: orderGrade ? grade(orderGrade) : t("ops.aggregation.reserve.anyGrade") })}
      </p>
      {inv.error ? (
        <ErrorState error={inv.error} onRetry={inv.reload} />
      ) : inv.loading && !inv.data ? (
        <SkeletonList count={2} />
      ) : rows.length === 0 ? (
        <p className="rounded-lg bg-warning-tint px-3 py-2 text-base text-warning-ink">{t("ops.aggregation.release.noStock", { variety: variety(order.variety) })}</p>
      ) : (
        <ul className="flex flex-col gap-2" aria-label={t("ops.aggregation.reserve.batches")}>
          {rows.map(({ b, raw, bad }) => {
            const mismatch = orderGrade && gradeLetter(b.grade) && gradeLetter(b.grade) !== orderGrade;
            const inputId = `res-${b.batchId}`;
            return (
              <li key={b.batchId} className="flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-base font-semibold">
                    {t("ops.aggregation.batchCodeValue", { code: b.batchId })} · {grade(b.grade)}
                  </p>
                  <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    <AgeBandChip band={b.ageBand} days={b.ageDays} />
                    {t("ops.aggregation.release.free", { kg: f.kg(usable(b)) })}
                    {b.farmerName ? ` · ${b.farmerName}` : ""}
                  </p>
                  {mismatch && <p className="text-sm font-semibold text-warning-ink">{t("ops.aggregation.reserve.otherGrade")}</p>}
                </div>
                <div className="flex flex-col gap-1 sm:w-36">
                  <label htmlFor={inputId} className="text-sm text-muted-foreground">
                    {t("ops.aggregation.reserve.kgLabel")}
                  </label>
                  <Input
                    id={inputId}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={usable(b)}
                    step="0.1"
                    value={raw}
                    aria-invalid={bad || undefined}
                    onChange={(e) => setEdits({ ...values, [b.batchId]: e.target.value })}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p aria-live="polite" className={tooMuch ? "text-base font-semibold text-destructive-ink" : "text-base font-semibold"}>
        {t("ops.aggregation.reserve.total", { kg: f.kg(total), needed: f.kg(need) })}
      </p>
      <ChipGroup label={t("ops.aggregation.reserve.hold")}>
        <ChoiceChips
          label={t("ops.aggregation.reserve.hold")}
          value={hold}
          onChange={(v) => v && setHold(v)}
          options={HOLD_DAYS.map((d) => ({ value: d, label: t("ops.aggregation.reserve.holdDays", { count: Number(d) }) }))}
        />
      </ChipGroup>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

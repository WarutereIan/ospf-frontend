/* eslint-disable react-refresh/only-export-components -- dialog plus the helpers its callers share */
/**
 * Releasing stock for an order: pick the batch (stock set aside for this order
 * first, then the right grade, oldest first), the quantity (at most what the
 * order still needs and what the batch has), optional dispatch details and
 * photos. An order can be released in several parts from different batches.
 * `handOver` (the buyer collects at the centre): one step — the release plus the buyer's pickup
 * code (or the named fallback) — so the order ends collected.
 */
import { useId, useMemo, useState } from "react";
import { IconAlertTriangle, IconChevronDown, IconChevronUp, IconTruck } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { aggParityApi, type CenterOrder, type Reservation, type StockTxFull } from "@/services/aggParityApi";
import { num, personName } from "@/services/opsApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { ErrorState } from "@/components/ui/error-state";
import { InlineError, OpsDialog, focusFirstInvalid, useErrorText, useGradeLabel, useVarietyLabel } from "@/components/ops/kit";
import { CollectorFields, EMPTY_COLLECTOR, collectOrder, useCollectErrorText, useCollectorCheck, type CollectorValue } from "@/components/ops/agg-order-actions";
import { PhotoPicker } from "@/components/ops/agg-photos";
import { gradeLetter, useVarietyBatches, type PickBatch } from "@/components/ops/agg-batches";
import "@/i18n/ns/ops";

export interface DispatchValue {
  vehicleReg: string;
  driverName: string;
  driverPhone: string;
  dispatchNotes: string;
}

export const EMPTY_DISPATCH: DispatchValue = { vehicleReg: "", driverName: "", driverPhone: "", dispatchNotes: "" };

/** Collapsible "Vehicle and driver" fields (all optional). */
export function DispatchFields({ value, onChange, defaultOpen = false }: { value: DispatchValue; onChange: (v: DispatchValue) => void; defaultOpen?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const filled = [value.vehicleReg, value.driverName, value.driverPhone].filter((v) => v.trim()).length;
  const set = (patch: Partial<DispatchValue>) => onChange({ ...value, ...patch });
  return (
    <div className="rounded-xl border border-border">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-4 py-2 text-left text-base font-semibold hover:bg-accent"
      >
        <span className="flex min-w-0 items-center gap-2">
          <IconTruck aria-hidden="true" className="size-5 shrink-0 text-primary" />
          <span className="min-w-0">
            {t("ops.aggregation.dispatch.toggle")}
            <span className="block text-sm font-normal text-muted-foreground">
              {filled ? [value.vehicleReg, value.driverName].filter(Boolean).join(" · ") : t("ops.aggregation.grading.optional")}
            </span>
          </span>
        </span>
        {open ? <IconChevronUp aria-hidden="true" className="size-5 shrink-0" /> : <IconChevronDown aria-hidden="true" className="size-5 shrink-0" />}
      </button>
      {open && (
        <div id={id} className="flex flex-col gap-3 border-t border-border p-4">
          <Field>
            <FieldLabel>{t("ops.aggregation.dispatch.vehicle")}</FieldLabel>
            <Input value={value.vehicleReg} maxLength={50} autoCapitalize="characters" placeholder={t("ops.aggregation.dispatch.vehiclePlaceholder")} onChange={(e) => set({ vehicleReg: e.target.value })} />
          </Field>
          <Field>
            <FieldLabel>{t("ops.aggregation.dispatch.driverName")}</FieldLabel>
            <Input value={value.driverName} maxLength={100} autoComplete="off" onChange={(e) => set({ driverName: e.target.value })} />
          </Field>
          <Field>
            <FieldLabel>{t("ops.aggregation.dispatch.driverPhone")}</FieldLabel>
            <Input type="tel" inputMode="tel" value={value.driverPhone} maxLength={20} autoComplete="off" onChange={(e) => set({ driverPhone: e.target.value })} />
          </Field>
          <Field>
            <FieldLabel>{t("ops.aggregation.dispatch.notes")}</FieldLabel>
            <Textarea value={value.dispatchNotes} maxLength={1000} rows={2} onChange={(e) => set({ dispatchNotes: e.target.value })} />
          </Field>
        </div>
      )}
    </div>
  );
}

export function dispatchBody(v: DispatchValue) {
  return {
    vehicleReg: v.vehicleReg.trim() || undefined,
    driverName: v.driverName.trim() || undefined,
    driverPhone: v.driverPhone.trim() || undefined,
    dispatchNotes: v.dispatchNotes.trim() || undefined,
  };
}

/** Batch option label: "Batch B-123 · 12 Nov · Grade A · 300 kg free (5 days)". */
export function useBatchOptionLabel() {
  const t = useT();
  const f = useFormat();
  const grade = useGradeLabel();
  return (b: PickBatch, usable: number) =>
    [
      t("ops.aggregation.batchCodeValue", { code: b.batchId }),
      f.date(b.stockInDate),
      grade(b.grade),
      t("ops.aggregation.release.free", { kg: f.kg(usable) }),
      b.reservedForOrder > 0 ? t("ops.aggregation.release.setAsideHere", { kg: f.kg(b.reservedForOrder) }) : null,
      b.farmerName ? b.farmerName.split(/\s+/)[0] : null,
      t("ops.aggregation.orders.batchDays", { count: b.ageDays }),
    ]
      .filter(Boolean)
      .join(" · ");
}

export function ReleaseDialog({
  order,
  centerId,
  releasedKg,
  reservations,
  receivedBatchIds = [],
  handOver = false,
  onClose,
  onReleased,
}: {
  order: CenterOrder;
  centerId: string;
  releasedKg: number;
  reservations: Reservation[];
  /** Batches received at the centre for this order (farm pickup): offered first. */
  receivedBatchIds?: string[];
  /** Buyer collects now: ask for the pickup code and mark the order collected after the release. */
  handOver?: boolean;
  onClose: () => void;
  /** `collected`: the hand-over finished (released and collected); `collectError`: released, but the code step failed. */
  onReleased: (tx: StockTxFull, outcome?: { collected?: boolean; collectError?: string }) => Promise<void> | void;
}) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const errorText = useErrorText();
  const optionLabel = useBatchOptionLabel();
  const ordered = num(order.quantity);
  const remaining = Math.max(0, ordered - releasedKg);
  const orderGrade = gradeLetter(order.listing?.qualityGrade ?? order.qualityGrade);
  const inv = useVarietyBatches(centerId, order.variety, reservations);
  const usable = (b: PickBatch) => b.available + b.reservedForOrder;
  const sorted = useMemo(
    () =>
      inv.batches
        .filter((b) => usable(b) > 0)
        .slice()
        .sort((a, b) => {
          const ra = a.reservedForOrder > 0 || receivedBatchIds.includes(a.batchId) ? 0 : 1;
          const rb = b.reservedForOrder > 0 || receivedBatchIds.includes(b.batchId) ? 0 : 1;
          if (ra !== rb) return ra - rb;
          const ga = orderGrade && gradeLetter(a.grade) !== orderGrade ? 1 : 0;
          const gb = orderGrade && gradeLetter(b.grade) !== orderGrade ? 1 : 0;
          if (ga !== gb) return ga - gb;
          return new Date(a.stockInDate).getTime() - new Date(b.stockInDate).getTime();
        }),
    [inv.batches, orderGrade, receivedBatchIds],
  );
  const preferred = useMemo(() => {
    const known = [order.listing?.batchId, order.batchId].filter(Boolean);
    return sorted.find((b) => receivedBatchIds.includes(b.batchId)) ?? sorted.find((b) => b.reservedForOrder > 0) ?? sorted.find((b) => known.includes(b.batchId)) ?? sorted.find((b) => usable(b) >= remaining) ?? sorted[0];
  }, [sorted, order, remaining, receivedBatchIds]);
  const [batchId, setBatchId] = useState<string | null>(null);
  const chosen = sorted.find((b) => b.batchId === (batchId ?? preferred?.batchId));
  const max = chosen ? Math.min(remaining, usable(chosen)) : remaining;
  const [qtyText, setQtyText] = useState<string | null>(null);
  const qty = qtyText === null ? max : Number(qtyText);
  const qtyOk = Number.isFinite(qty) && qty > 0 && qty <= max + 1e-9;
  const short = qtyOk && qty < remaining - 1e-9;
  const [finalDispatch, setFinalDispatch] = useState(false);
  const [dispatch, setDispatch] = useState<DispatchValue>(EMPTY_DISPATCH);
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [who, setWho] = useState<CollectorValue>(EMPTY_COLLECTOR);
  const [whoErrors, setWhoErrors] = useState<ReturnType<ReturnType<typeof useCollectorCheck>>>({});
  const checkWho = useCollectorCheck();
  const collectError = useCollectErrorText();
  const mismatch = !!(chosen && orderGrade && gradeLetter(chosen.grade) && gradeLetter(chosen.grade) !== orderGrade);
  const byTransport = order.fulfillmentType === "request_transport";

  const submit = async () => {
    if (!chosen) return setError(t("ops.aggregation.release.chooseBatch"));
    if (!qtyOk) return setError(t("ops.aggregation.release.qtyError", { kg: f.kg(max) }));
    // The whole order leaves now (or the rest is dropped): only then can the buyer take it.
    const lastPart = !short || finalDispatch;
    if (handOver && lastPart) {
      const e = checkWho(who);
      setWhoErrors(e);
      if (Object.keys(e).length) {
        setError(null);
        return focusFirstInvalid();
      }
    }
    setBusy(true);
    setError(null);
    try {
      const tx = await aggParityApi.stockOut({
        centerId,
        orderId: order.id,
        batchId: chosen.batchId,
        variety: order.variety,
        quantity: Math.round(qty * 100) / 100,
        buyerId: order.buyer?.id,
        buyerName: personName(order.buyer) || undefined,
        dispatchType: "ORDER",
        ...dispatchBody(dispatch),
        photos,
        finalDispatch: short && finalDispatch ? true : undefined,
      });
      const fully = tx.orderProgress ? tx.orderProgress.fullyReleased : lastPart;
      if (handOver && fully) {
        try {
          await collectOrder(order.id, who);
          await onReleased(tx, { collected: true });
        } catch (e) {
          await onReleased(tx, { collectError: collectError(e) });
        }
        return;
      }
      await onReleased(tx);
    } catch (e) {
      setError(errorText(e, "ops.aggregation.orders.releaseFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={handOver ? t("ops.aggregation.collect.title", { order: order.orderNumber }) : t("ops.aggregation.orders.releaseTitle", { order: order.orderNumber })}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button variant="success" className="w-full sm:w-auto" disabled={busy || inv.loading || !chosen} onClick={submit}>
            {busy
              ? t("common.states.saving")
              : handOver && (!short || finalDispatch)
                ? t("ops.aggregation.orders.handOverConfirm", { kg: qtyOk ? f.kg(qty) : "" })
                : t("ops.aggregation.orders.releaseConfirm", { kg: qtyOk ? f.kg(qty) : "" })}
          </Button>
        </>
      }
    >
      <p className="text-base">
        {releasedKg > 0
          ? t("ops.aggregation.release.introPart", { released: f.kg(releasedKg), ordered: f.kg(ordered), remaining: f.kg(remaining), variety: variety(order.variety) })
          : t("ops.aggregation.orders.releaseBody", { kg: f.kg(ordered), variety: variety(order.variety) })}
      </p>
      {inv.error ? (
        <ErrorState error={inv.error} onRetry={inv.reload} />
      ) : sorted.length === 0 && !inv.loading ? (
        <p className="rounded-lg bg-warning-tint px-3 py-2 text-base text-warning-ink">{t("ops.aggregation.release.noStock", { variety: variety(order.variety) })}</p>
      ) : (
        <Field>
          <FieldLabel>{t("ops.aggregation.orders.batch")}</FieldLabel>
          <OptionSelect
            value={chosen?.batchId}
            onValueChange={(v) => {
              setBatchId(v);
              setQtyText(null);
            }}
            options={sorted.map((b) => ({ value: b.batchId, label: optionLabel(b, usable(b)) }))}
          />
          <FieldDescription>{t("ops.aggregation.release.batchHint")}</FieldDescription>
        </Field>
      )}
      {mismatch && chosen && (
        <p role="alert" className="flex gap-2 rounded-lg bg-warning-tint px-3 py-2 text-base text-warning-ink">
          <IconAlertTriangle aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          {t("ops.aggregation.release.gradeMismatch", { batch: grade(chosen.grade), order: grade(orderGrade) })}
        </p>
      )}
      <Field data-invalid={!qtyOk || undefined}>
        <FieldLabel>{t("ops.aggregation.orders.releaseQty")}</FieldLabel>
        <Input
          type="number"
          inputMode="decimal"
          min={0}
          max={max}
          step="0.1"
          value={qtyText ?? (max > 0 ? String(max) : "")}
          aria-invalid={!qtyOk || undefined}
          onChange={(e) => setQtyText(e.target.value)}
        />
        <FieldDescription>
          {chosen
            ? t("ops.aggregation.release.qtyHint", { max: f.kg(max), remaining: f.kg(remaining), batch: f.kg(usable(chosen)) })
            : t("ops.aggregation.release.qtyHintNoBatch", { remaining: f.kg(remaining) })}
        </FieldDescription>
      </Field>
      {short && (
        <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border border-border p-3">
          <Checkbox checked={finalDispatch} onCheckedChange={(v) => setFinalDispatch(v === true)} className="mt-1" />
          <span className="text-base">
            <span className="block font-semibold">{t("ops.aggregation.release.finalLabel")}</span>
            <span className="text-muted-foreground">
              {finalDispatch
                ? t("ops.aggregation.release.finalOn", { kg: f.kg(qty) })
                : t("ops.aggregation.release.finalOff", { kg: f.kg(remaining - qty) })}
            </span>
          </span>
        </label>
      )}
      {handOver && (!short || finalDispatch) ? (
        <CollectorFields value={who} onChange={setWho} errors={whoErrors} />
      ) : handOver ? (
        <p className="rounded-lg bg-info-tint px-3 py-2 text-base text-info-ink">{t("ops.aggregation.release.handOverLater")}</p>
      ) : null}
      {!handOver && <DispatchFields value={dispatch} onChange={setDispatch} defaultOpen={byTransport} />}
      <PhotoPicker value={photos} onChange={setPhotos} label={t("ops.aggregation.photos.dispatchLabel")} />
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

/* eslint-disable react-refresh/only-export-components -- dialogs plus the small helpers their callers share */
/**
 * Order steps that only the centre does: receive a farm-pickup order's produce
 * (weigh, optional grade/checklist/photos), the quality check (approve or
 * reject, explicitly) and the hand-over to a buyer who collects (pickup code required, or the
 * named fallback: name, phone, ID number and reason; the buyer is then told).
 */
import { useState } from "react";
import { IconCircleCheck, IconCircleX } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { ApiError } from "@/lib/api-client";
import { aggParityApi, type CenterOrder, type Grade, type GradingInput, type StockTxFull } from "@/services/aggParityApi";
import { aggApi, isNotSupported, num, personName } from "@/services/opsApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { InlineError, OpsDialog, focusFirstInvalid, useErrorText, useVarietyLabel } from "@/components/ops/kit";
import { ChipGroup, ChoiceChips, GradePicker, GradingPanel, gradingFields } from "@/components/ops/agg-grading";
import { PhotoPicker } from "@/components/ops/agg-photos";
import "@/i18n/ns/ops";

function Optional() {
  const t = useT();
  return <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>;
}

/** "Receive at centre": stock-in linked to the order (IN_TRANSIT → AT_AGGREGATION). */
export function ReceiveOrderDialog({
  order,
  centerId,
  onClose,
  onDone,
}: {
  order: CenterOrder;
  centerId: string;
  onClose: () => void;
  onDone: (tx: StockTxFull) => Promise<void> | void;
}) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const errorText = useErrorText();
  // Empty on purpose: the scale's figure, not the order's.
  const [kg, setKg] = useState("");
  const [grade, setGrade] = useState<Grade | "UNGRADED" | null>(null);
  const [grading, setGrading] = useState<GradingInput>({});
  const [photos, setPhotos] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const qty = Number(kg);
  const qtyOk = Number.isFinite(qty) && qty > 0;

  const submit = async () => {
    setTried(true);
    if (!qtyOk) {
      setError(t("ops.aggregation.stockIn.weightRequired"));
      focusFirstInvalid();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const tx = await aggParityApi.stockIn({
        centerId,
        orderId: order.id,
        variety: order.variety,
        quantity: qty,
        qualityGrade: grade && grade !== "UNGRADED" ? grade : undefined,
        ...gradingFields(grading),
        photos,
        notes: notes.trim() || undefined,
      });
      await onDone(tx);
    } catch (e) {
      setError(errorText(e, "ops.aggregation.receive.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.aggregation.receive.title", { order: order.orderNumber })}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button variant="success" className="w-full sm:w-auto" disabled={busy} onClick={submit}>
            {busy ? t("common.states.saving") : t("ops.aggregation.stockIn.confirmWeight")}
          </Button>
        </>
      }
    >
      <p className="text-base">
        {t("ops.aggregation.receive.body", { kg: f.kg(order.quantity), variety: variety(order.variety), farmer: personName(order.farmer, t("ops.common.unknownFarmer")) })}
      </p>
      <Field data-invalid={(tried && !qtyOk) || undefined}>
        <FieldLabel>{t("ops.aggregation.stockIn.weighedKg")}</FieldLabel>
        <Input type="number" inputMode="decimal" min={0} step="0.1" value={kg} aria-invalid={(tried && !qtyOk) || undefined} onChange={(e) => setKg(e.target.value)} />
        {num(order.quantity) > 0 && <FieldDescription>{t("ops.aggregation.receive.orderSays", { kg: f.kg(order.quantity) })}</FieldDescription>}
      </Field>
      <ChipGroup label={t("ops.aggregation.stockIn.grade")} hint={t("ops.aggregation.receive.gradeHint")}>
        <GradePicker value={grade} onChange={setGrade} allowUngraded />
      </ChipGroup>
      <GradingPanel value={grading} onChange={setGrading} onUseGrade={setGrade} currentGrade={grade} />
      <PhotoPicker value={photos} onChange={setPhotos} />
      <Field>
        <FieldLabel>
          {t("ops.common.notes")} <Optional />
        </FieldLabel>
        <Textarea value={notes} maxLength={2000} rows={2} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

const REJECT_REASONS = ["rotten", "wrongVariety", "tooSmall", "damaged"] as const;

/** Quality check for an order at the centre: an explicit Approve or Reject. */
export function QualityCheckDialog({ order, onClose, onDone }: { order: CenterOrder; onClose: () => void; onDone: (approved: boolean) => Promise<void> | void }) {
  const t = useT();
  const errorText = useErrorText();
  const [decision, setDecision] = useState<"APPROVE" | "REJECT" | null>(null);
  const [grade, setGrade] = useState<Grade | "UNGRADED" | null>(null);
  const [grading, setGrading] = useState<GradingInput>({});
  const [reason, setReason] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const needReason = decision === "REJECT" && reason.trim().length < 3;

  const submit = async () => {
    setTried(true);
    if (!decision) return setError(t("ops.aggregation.qc.chooseDecision"));
    if (needReason) {
      setError(t("ops.aggregation.qc.reasonRequired"));
      focusFirstInvalid();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await aggParityApi.orderQualityCheck(order.id, {
        decision,
        qualityGrade: grade && grade !== "UNGRADED" ? grade : undefined,
        reason: decision === "REJECT" ? reason.trim() : undefined,
        notes: notes.trim() || undefined,
        photos,
        ...gradingFields(grading),
      });
      await onDone(decision === "APPROVE");
    } catch (e) {
      setError(errorText(e, isNotSupported(e) ? "ops.common.notAvailableYet" : "ops.aggregation.qc.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.aggregation.qc.title", { order: order.orderNumber })}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button variant={decision === "REJECT" ? "destructive" : "success"} className="w-full sm:w-auto" disabled={busy} onClick={submit}>
            {busy ? t("common.states.saving") : decision === "REJECT" ? t("ops.aggregation.qc.rejectConfirm") : t("ops.aggregation.qc.approveConfirm")}
          </Button>
        </>
      }
    >
      <p className="text-base">{t("ops.aggregation.qc.body")}</p>
      <ChipGroup label={t("ops.aggregation.qc.decision")}>
        <ChoiceChips
          label={t("ops.aggregation.qc.decision")}
          value={decision}
          invalid={tried && !decision}
          onChange={(v) => setDecision(v)}
          options={[
            {
              value: "APPROVE",
              label: (
                <>
                  <IconCircleCheck aria-hidden="true" />
                  {t("ops.aggregation.qc.approve")}
                </>
              ),
            },
            {
              value: "REJECT",
              label: (
                <>
                  <IconCircleX aria-hidden="true" />
                  {t("ops.aggregation.qc.reject")}
                </>
              ),
            },
          ]}
        />
      </ChipGroup>
      {decision === "REJECT" && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            {REJECT_REASONS.map((r) => {
              const label = t(`ops.aggregation.qc.reasons.${r}`);
              return (
                <Button key={r} type="button" size="sm" variant={reason === label ? "secondary" : "outline"} aria-pressed={reason === label} onClick={() => setReason(label)}>
                  {label}
                </Button>
              );
            })}
          </div>
          <Field data-invalid={(tried && needReason) || undefined}>
            <FieldLabel>{t("ops.aggregation.qc.reason")}</FieldLabel>
            <Textarea value={reason} maxLength={1000} rows={2} aria-invalid={(tried && needReason) || undefined} onChange={(e) => setReason(e.target.value)} />
            <FieldDescription>{t("ops.aggregation.qc.reasonHint")}</FieldDescription>
          </Field>
        </div>
      )}
      <ChipGroup label={t("ops.aggregation.stockIn.grade")} hint={t("ops.aggregation.qc.gradeHint")}>
        <GradePicker value={grade} onChange={setGrade} />
      </ChipGroup>
      <GradingPanel value={grading} onChange={setGrading} onUseGrade={setGrade} currentGrade={grade} />
      <PhotoPicker value={photos} onChange={setPhotos} />
      <Field>
        <FieldLabel>
          {t("ops.common.notes")} <Optional />
        </FieldLabel>
        <Textarea value={notes} maxLength={2000} rows={2} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

// ------------------------------------------------------------------ hand-over to the buyer

export interface CollectorValue {
  code: string;
  /** The buyer has no code: name, phone, ID number and a reason, all required. */
  noCode: boolean;
  name: string;
  phone: string;
  idNumber: string;
  reason: string;
}

export const EMPTY_COLLECTOR: CollectorValue = { code: "", noCode: false, name: "", phone: "", idNumber: "", reason: "" };

type CollectorErrors = Partial<Record<"code" | "name" | "phone" | "idNumber" | "reason", string>>;

/** Checks the pickup code or the named fallback; returns field errors (empty = fine). */
export function useCollectorCheck() {
  const t = useT();
  return (v: CollectorValue): CollectorErrors => {
    const e: CollectorErrors = {};
    if (!v.noCode) {
      if (!v.code.trim()) e.code = t("ops.aggregation.collect.codeRequired");
      else if (!/^\d{6}$/.test(v.code.trim())) e.code = t("ops.aggregation.collect.codeFormat");
      return e;
    }
    if (v.name.trim().length < 2) e.name = t("ops.aggregation.collect.nameRequired");
    if (v.phone.replace(/\D/g, "").length < 9) e.phone = t("ops.aggregation.collect.phoneRequired");
    if (v.idNumber.trim().length < 4 || v.idNumber.trim().length > 20) e.idNumber = t("ops.aggregation.collect.idRequired");
    if (v.reason.trim().length < 3) e.reason = t("ops.aggregation.collect.reasonRequired");
    return e;
  };
}

function collectBody(v: CollectorValue) {
  return v.noCode
    ? { collectorName: v.name.trim(), collectorPhone: v.phone.trim(), collectorIdNumber: v.idNumber.trim(), reason: v.reason.trim() }
    : { collectionCode: v.code.trim() };
}

function errorCodeOf(e: unknown): string {
  const x = e as { code?: unknown; details?: { code?: unknown } } | null;
  return String(x?.code ?? x?.details?.code ?? "");
}

/**
 * PUT /orders/:id/collect with the code or the fallback. An older server does not know the
 * fallback fields: it is sent again with name and phone only (the code stays required on screen).
 */
export async function collectOrder(orderId: string, v: CollectorValue): Promise<void> {
  try {
    await aggParityApi.collect(orderId, collectBody(v));
  } catch (e) {
    if (v.noCode && e instanceof ApiError && e.status === 400 && /should not exist/i.test(e.message)) {
      await aggParityApi.collect(orderId, { collectorName: v.name.trim(), collectorPhone: v.phone.trim() });
      return;
    }
    throw e;
  }
}

/** Words for a failed hand-over: a wrong code is said plainly; the rest uses the shared error text. */
export function useCollectErrorText() {
  const t = useT();
  const errorText = useErrorText();
  return (e: unknown) => {
    const code = errorCodeOf(e);
    if (code === "PICKUP_CODE_MISMATCH" || (e instanceof ApiError && e.status === 400 && /code/i.test(e.message) && /match|wrong|invalid/i.test(e.message)))
      return t("ops.aggregation.collect.codeWrong");
    if (code === "PICKUP_CODE_REQUIRED") return t("ops.aggregation.collect.codeRequired");
    return errorText(e, "ops.aggregation.orders.actionFailed");
  };
}

/** Pickup code (big, 6 digits) or, when the buyer has none, who collects: name, phone, ID number, reason. */
export function CollectorFields({ value, onChange, errors }: { value: CollectorValue; onChange: (v: CollectorValue) => void; errors: CollectorErrors }) {
  const t = useT();
  const set = (patch: Partial<CollectorValue>) => onChange({ ...value, ...patch });
  if (!value.noCode) {
    return (
      <div className="flex flex-col gap-2">
        <Field data-invalid={!!errors.code || undefined}>
          <FieldLabel>{t("ops.aggregation.collect.code")}</FieldLabel>
          <Input
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={value.code}
            aria-invalid={!!errors.code || undefined}
            onChange={(e) => set({ code: e.target.value.replace(/\D/g, "").slice(0, 6) })}
            className="text-xl font-bold tracking-[0.3em] tabular-nums"
          />
          <FieldDescription>{t("ops.aggregation.collect.codeHint")}</FieldDescription>
          <FieldError>{errors.code}</FieldError>
        </Field>
        <Button type="button" variant="link" className="self-start px-0" onClick={() => set({ noCode: true })}>
          {t("ops.aggregation.collect.noCode")}
        </Button>
      </div>
    );
  }
  return (
    <fieldset className="flex flex-col gap-3 rounded-xl border border-border p-3">
      <legend className="px-1 text-base font-semibold">{t("ops.aggregation.collect.fallbackTitle")}</legend>
      <p className="text-base text-muted-foreground">{t("ops.aggregation.collect.fallbackBody")}</p>
      <Field data-invalid={!!errors.name || undefined}>
        <FieldLabel>{t("ops.aggregation.collect.name")}</FieldLabel>
        <Input value={value.name} maxLength={100} autoComplete="off" aria-invalid={!!errors.name || undefined} onChange={(e) => set({ name: e.target.value })} />
        <FieldError>{errors.name}</FieldError>
      </Field>
      <Field data-invalid={!!errors.phone || undefined}>
        <FieldLabel>{t("ops.aggregation.collect.phone")}</FieldLabel>
        <Input type="tel" inputMode="tel" value={value.phone} maxLength={20} autoComplete="off" aria-invalid={!!errors.phone || undefined} onChange={(e) => set({ phone: e.target.value })} />
        <FieldError>{errors.phone}</FieldError>
      </Field>
      <Field data-invalid={!!errors.idNumber || undefined}>
        <FieldLabel>{t("ops.aggregation.collect.idNumber")}</FieldLabel>
        <Input value={value.idNumber} maxLength={20} autoComplete="off" aria-invalid={!!errors.idNumber || undefined} onChange={(e) => set({ idNumber: e.target.value })} />
        <FieldDescription>{t("ops.aggregation.collect.idHint")}</FieldDescription>
        <FieldError>{errors.idNumber}</FieldError>
      </Field>
      <Field data-invalid={!!errors.reason || undefined}>
        <FieldLabel>{t("ops.aggregation.collect.reason")}</FieldLabel>
        <Textarea value={value.reason} maxLength={300} rows={2} aria-invalid={!!errors.reason || undefined} onChange={(e) => set({ reason: e.target.value })} placeholder={t("ops.aggregation.collect.reasonPlaceholder")} />
        <FieldError>{errors.reason}</FieldError>
      </Field>
      <p className="text-sm text-muted-foreground">{t("ops.aggregation.collect.buyerTold")}</p>
      <Button type="button" variant="link" className="self-start px-0" onClick={() => set({ noCode: false })}>
        {t("ops.aggregation.collect.haveCode")}
      </Button>
    </fieldset>
  );
}

/** Produce already released for a buyer who collects: hand it over with the pickup code (or the named fallback). */
export function CollectDialog({ order, onClose, onDone }: { order: CenterOrder; onClose: () => void; onDone: () => Promise<void> | void }) {
  const t = useT();
  const check = useCollectorCheck();
  const collectError = useCollectErrorText();
  const [who, setWho] = useState<CollectorValue>(EMPTY_COLLECTOR);
  const [errors, setErrors] = useState<CollectorErrors>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const e = check(who);
    setErrors(e);
    setError(null);
    if (Object.keys(e).length) return focusFirstInvalid();
    setBusy(true);
    try {
      await collectOrder(order.id, who);
      await onDone();
    } catch (err) {
      if (isNotSupported(err)) {
        try {
          await aggApi.markCollected(order.id);
          await onDone();
        } catch (e2) {
          setError(collectError(e2));
        }
      } else {
        setError(collectError(err));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.aggregation.collect.title", { order: order.orderNumber })}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button variant="success" className="w-full sm:w-auto" disabled={busy} onClick={submit}>
            {busy ? t("common.states.saving") : t("ops.aggregation.collect.confirm")}
          </Button>
        </>
      }
    >
      <p className="text-base">{t("ops.aggregation.collect.body")}</p>
      <CollectorFields value={who} onChange={setWho} errors={errors} />
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

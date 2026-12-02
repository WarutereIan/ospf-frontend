/**
 * Order steps that only the centre does: receive a farm-pickup order's produce
 * (weigh, optional grade/checklist/photos), the quality check (approve or
 * reject, explicitly) and the buyer's collection (who collected, pickup code).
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
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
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
  const [kg, setKg] = useState(String(num(order.quantity) || ""));
  const [grade, setGrade] = useState<Grade | "UNGRADED" | null>(null);
  const [grading, setGrading] = useState<GradingInput>({});
  const [photos, setPhotos] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const qty = Number(kg);
  const qtyOk = Number.isFinite(qty) && qty > 0;

  const submit = async () => {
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
            {busy ? t("common.states.saving") : t("ops.aggregation.receive.confirm", { kg: qtyOk ? f.kg(qty) : "" })}
          </Button>
        </>
      }
    >
      <p className="text-base">
        {t("ops.aggregation.receive.body", { kg: f.kg(order.quantity), variety: variety(order.variety), farmer: personName(order.farmer, t("ops.common.unknownFarmer")) })}
      </p>
      <Field data-invalid={!qtyOk || undefined}>
        <FieldLabel>{t("ops.aggregation.stockIn.weighedKg")}</FieldLabel>
        <Input type="number" inputMode="decimal" min={0} step="0.1" value={kg} aria-invalid={!qtyOk || undefined} onChange={(e) => setKg(e.target.value)} />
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

/** Buyer collected at the centre: who took it and (optionally) the buyer's 6-digit pickup code. */
export function CollectDialog({ order, onClose, onDone }: { order: CenterOrder; onClose: () => void; onDone: (detailsSaved: boolean) => Promise<void> | void }) {
  const t = useT();
  const errorText = useErrorText();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const codeBad = code.trim() !== "" && !/^\d{6}$/.test(code.trim());

  const submit = async () => {
    if (codeBad) {
      setError(t("ops.aggregation.collect.codeFormat"));
      focusFirstInvalid();
      return;
    }
    setBusy(true);
    setError(null);
    const body = { collectorName: name.trim() || undefined, collectorPhone: phone.trim() || undefined, collectionCode: code.trim() || undefined };
    try {
      await aggParityApi.collect(order.id, body);
      await onDone(true);
    } catch (e) {
      if (isNotSupported(e)) {
        try {
          await aggApi.markCollected(order.id);
          await onDone(false);
        } catch (e2) {
          setError(errorText(e2, "ops.aggregation.orders.actionFailed"));
        }
      } else if (e instanceof ApiError && e.status === 400 && /code/i.test(e.message)) {
        setError(t("ops.aggregation.collect.codeWrong"));
      } else {
        setError(errorText(e, "ops.aggregation.orders.actionFailed"));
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
      <Field data-invalid={codeBad || undefined}>
        <FieldLabel>
          {t("ops.aggregation.collect.code")} <Optional />
        </FieldLabel>
        <Input
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          aria-invalid={codeBad || undefined}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          className="text-xl font-bold tracking-[0.3em] tabular-nums"
        />
        <FieldDescription>{t("ops.aggregation.collect.codeHint")}</FieldDescription>
      </Field>
      <Field>
        <FieldLabel>
          {t("ops.aggregation.collect.name")} <Optional />
        </FieldLabel>
        <Input value={name} maxLength={100} autoComplete="off" onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field>
        <FieldLabel>
          {t("ops.aggregation.collect.phone")} <Optional />
        </FieldLabel>
        <Input type="tel" inputMode="tel" value={phone} maxLength={20} autoComplete="off" onChange={(e) => setPhone(e.target.value)} />
      </Field>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

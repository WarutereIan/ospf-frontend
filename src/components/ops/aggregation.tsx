/* eslint-disable react-refresh/only-export-components -- shared ops kit: components plus their small hooks/helpers */
/**
 * Aggregation-centre pieces shared by Today, Stock in, Orders, Stock out and
 * the order page: the manager's centre, the delivery (stock-in) card and the
 * order card.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { IconCheck, IconChevronRight, IconReceipt, IconX } from "@tabler/icons-react";
import { useAuth } from "@/contexts/AuthContext";
import { useFormat, useT } from "@/i18n";
import { aggApi, num, personName, type AggCenter, type MarketOrder, type StockTx } from "@/services/opsApi";
import { aggParityApi, type Grade, type GradingInput, type StockTxFull } from "@/services/aggParityApi";
import { ChipGroup, GradePicker, GradingPanel } from "@/components/ops/agg-grading";
import { gradeLetter } from "@/components/ops/agg-batches";
import { PhotoStrip } from "@/components/ops/agg-photos";
import { ReceiptSheet } from "@/components/ops/agg-receipt-lazy";
import { BatchCodeBox } from "@/components/ops/agg-label";
import { CentreOrderChip } from "@/components/ops/agg-status";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { StatusChip } from "@/components/ui/status-chip";
import { Quantity } from "@/components/ui/money";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import {
  Fact,
  Facts,
  InlineError,
  OpsCard,
  OpsDialog,
  TelLink,
  focusFirstInvalid,
  useErrorText,
  useGradeLabel,
  useLoad,
  useVarietyLabel,
} from "@/components/ops/kit";
import "@/i18n/ns/ops";

// ------------------------------------------------------------------ centre

let centersCache: { userId: string; promise: Promise<AggCenter[]> } | null = null;
const CENTER_KEY = "ops.agg.centerId";

/** Centres for this session (fetched once, shared by every centre screen). */
function loadCenters(userId: string, force = false): Promise<AggCenter[]> {
  if (!force && centersCache && centersCache.userId === userId) return centersCache.promise;
  const promise = aggApi.centers().catch((e) => {
    centersCache = null;
    throw e;
  });
  centersCache = { userId, promise };
  return promise;
}

/** The centre this manager works at (their own first; a picker when they manage several). */
export function useMyCenter() {
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const state = useLoad(() => loadCenters(userId), [userId], !!userId);
  const all = state.data ?? [];
  const mine = all.filter((c) => c.managerId === userId);
  const centers = mine.length ? mine : all;
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(CENTER_KEY);
    } catch {
      return null;
    }
  });
  // Default: the main centre (where most work happens), else the first one.
  const center =
    centers.find((c) => c.id === selectedId) ?? centers.find((c) => String((c as { centerType?: string }).centerType ?? "").toUpperCase() === "MAIN") ?? centers[0] ?? null;
  useEffect(() => {
    if (!center) return;
    try {
      sessionStorage.setItem(CENTER_KEY, center.id);
    } catch {
      /* private mode: fine */
    }
  }, [center]);
  return {
    center,
    centers,
    loading: state.loading,
    error: state.error,
    reload: async () => {
      await loadCenters(userId, true);
      await state.reload();
    },
    select: setSelectedId,
  };
}

/** Picker shown only when the manager runs more than one centre. */
export function CenterPicker({ centers, value, onChange }: { centers: AggCenter[]; value: string | undefined; onChange: (id: string) => void }) {
  const t = useT();
  if (centers.length < 2) return null;
  return (
    <Field>
      <FieldLabel>{t("ops.aggregation.centre")}</FieldLabel>
      <OptionSelect value={value} onValueChange={onChange} options={centers.map((c) => ({ value: c.id, label: c.name }))} />
    </Field>
  );
}

// ------------------------------------------------------------------ deliveries

/** A farmer's delivery waiting to be weighed: inline weight + grade, Confirm / Reject; then its receipt. */
export function StockInCard({ tx, onDone }: { tx: StockTx; onDone: (id: string) => void }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const errorText = useErrorText();
  const full = tx as StockTxFull;
  const declared = num(tx.quantity);
  const declaredGrade = gradeLetter(tx.qualityGrade);
  // Empty on purpose: the manager types what the scale shows; the farmer's figure is only a hint.
  const [weight, setWeight] = useState("");
  const [tried, setTried] = useState(false);
  const [grade, setGrade] = useState<Grade | "UNGRADED" | null>(declaredGrade);
  const [grading, setGrading] = useState<GradingInput>({});
  const [note, setNote] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);
  const [busy, setBusy] = useState<"confirm" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [received, setReceived] = useState<StockTxFull | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const farmerName = personName(tx.farmer, tx.farmerName ?? t("ops.common.unknownFarmer"));
  const weightNum = Number(weight);
  const weightOk = Number.isFinite(weightNum) && weightNum > 0;

  const confirm = async () => {
    setTried(true);
    if (!weightOk) {
      setError(t("ops.aggregation.stockIn.weightRequired"));
      return focusFirstInvalid();
    }
    if (!grade || grade === "UNGRADED") {
      setError(t("ops.aggregation.walkIn.gradeRequired"));
      return;
    }
    setBusy("confirm");
    setError(null);
    try {
      const saved = await aggParityApi.confirmDelivery(tx.id, { actualQuantity: weightNum, qualityGrade: grade, notes: note.trim() || undefined });
      const msg = t("ops.aggregation.stockIn.confirmed", { name: farmerName, kg: f.kg(weightNum) });
      showSuccess(msg);
      announce(msg);
      setReceived({ ...full, ...(saved ?? {}), quantity: weightNum, qualityGrade: grade });
    } catch (e) {
      setError(errorText(e, "ops.aggregation.stockIn.confirmFailed"));
    } finally {
      setBusy(null);
    }
  };

  if (received) {
    return (
      <OpsCard as="article" className="border-success">
        <p role="status" className="flex items-center gap-2 text-lg font-bold text-success-ink">
          <IconCheck aria-hidden="true" className="size-6" />
          {t("ops.aggregation.stockIn.confirmed", { name: farmerName, kg: f.kg(num(received.quantity)) })}
        </p>
        {received.batchId && <BatchCodeBox code={received.batchCode ?? received.batchId} tx={received} />}
        {!tx.orderId && (tx.farmerId || tx.farmer) && <p className="text-base">{t("ops.aggregation.stockIn.farmerConfirmsPrice")}</p>}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="outline" className="w-full sm:w-auto" onClick={() => setReceiptOpen(true)}>
            <IconReceipt aria-hidden="true" />
            {t("ops.aggregation.receipt.open")}
          </Button>
          <Button className="w-full sm:w-auto" onClick={() => onDone(tx.id)}>
            {t("ops.aggregation.walkIn.done")}
          </Button>
        </div>
        {receiptOpen && <ReceiptSheet transactionId={tx.id} fallback={received} onClose={() => setReceiptOpen(false)} />}
      </OpsCard>
    );
  }

  return (
    <OpsCard as="article">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-lg font-bold">{farmerName}</h3>
          <p className="text-base text-muted-foreground">
            {variety(tx.variety)} · {t("ops.aggregation.stockIn.declared", { kg: f.kg(declared) })}
            {declaredGrade ? ` · ${t("ops.aggregation.walkIn.declaredGrade", { grade: declaredGrade })}` : ""}
          </p>
          <p className="text-sm text-muted-foreground">
            {t("ops.aggregation.stockIn.arrived", { when: f.relativeDateTime(tx.createdAt) })}
            {tx.batchId ? ` · ${t("ops.aggregation.batchCodeValue", { code: tx.batchId })}` : ""}
          </p>
        </div>
        <StatusChip tone="warning" label={t("ops.aggregation.stockIn.toWeigh")} />
      </div>
      {tx.notes && (
        <p className="rounded-lg bg-muted px-3 py-2 text-base">
          <span className="block text-sm text-muted-foreground">{t("ops.aggregation.walkIn.pickupNotes")}</span>
          {tx.notes}
        </p>
      )}
      <PhotoStrip photos={full.photos} label={t("ops.aggregation.walkIn.pickupPhotos")} />
      <Field data-invalid={(tried && !weightOk) || undefined}>
        <FieldLabel>{t("ops.aggregation.stockIn.weighedKg")}</FieldLabel>
        <Input inputMode="decimal" type="number" min={0} step="0.1" value={weight} aria-invalid={(tried && !weightOk) || undefined} onChange={(e) => setWeight(e.target.value)} />
        {declared > 0 && <FieldDescription>{t("ops.aggregation.stockIn.farmerSays", { kg: f.kg(declared) })}</FieldDescription>}
      </Field>
      <ChipGroup label={t("ops.aggregation.stockIn.grade")}>
        <GradePicker value={grade} onChange={setGrade} />
      </ChipGroup>
      <GradingPanel value={grading} onChange={setGrading} onUseGrade={setGrade} currentGrade={grade} />
      {noteOpen ? (
        <Field>
          <FieldLabel>
            {t("ops.common.notes")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
          </FieldLabel>
          <Textarea value={note} maxLength={2000} rows={2} onChange={(e) => setNote(e.target.value)} placeholder={t("ops.aggregation.walkIn.confirmNotePlaceholder")} />
        </Field>
      ) : (
        <Button variant="link" className="self-start px-0" onClick={() => setNoteOpen(true)}>
          {t("ops.aggregation.walkIn.addNote")}
        </Button>
      )}
      <InlineError>{error}</InlineError>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button variant="success" className="w-full sm:flex-1" disabled={!!busy} onClick={confirm}>
          <IconCheck aria-hidden="true" />
          {busy === "confirm" ? t("common.states.saving") : t("ops.aggregation.stockIn.confirmWeight")}
        </Button>
        <Button variant="destructive-outline" className="w-full sm:w-auto" disabled={!!busy} onClick={() => setRejectOpen(true)}>
          <IconX aria-hidden="true" />
          {t("ops.aggregation.stockIn.reject")}
        </Button>
      </div>
      <TelLink phone={tx.farmer?.phone} variant="inline" />
      <RejectDialog
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        farmerName={farmerName}
        onReject={async (reason) => {
          setBusy("reject");
          try {
            await aggApi.rejectStockIn(tx.id, reason);
            const msg = t("ops.aggregation.stockIn.rejected", { name: farmerName });
            showSuccess(msg);
            announce(msg);
            setRejectOpen(false);
            onDone(tx.id);
          } finally {
            setBusy(null);
          }
        }}
      />
    </OpsCard>
  );
}

const REJECT_REASONS = ["rotten", "wrongVariety", "tooSmall", "notBooked"] as const;

function RejectDialog({
  open,
  onOpenChange,
  farmerName,
  onReject,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  farmerName: string;
  onReject: (reason: string) => Promise<void>;
}) {
  const t = useT();
  const errorText = useErrorText();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    if (reason.trim().length < 3) {
      setError(t("ops.aggregation.stockIn.reasonRequired"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onReject(reason.trim());
    } catch (e) {
      setError(errorText(e, "ops.aggregation.stockIn.rejectFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <OpsDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("ops.aggregation.stockIn.rejectTitle", { name: farmerName })}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={() => onOpenChange(false)}>
            {t("common.actions.cancel")}
          </Button>
          <Button variant="destructive" className="w-full sm:w-auto" disabled={busy} onClick={submit}>
            {busy ? t("common.states.saving") : t("ops.aggregation.stockIn.rejectConfirm")}
          </Button>
        </>
      }
    >
      <p className="text-base">{t("ops.aggregation.stockIn.rejectBody")}</p>
      <div className="flex flex-wrap gap-2">
        {REJECT_REASONS.map((r) => {
          const label = t(`ops.aggregation.stockIn.reasons.${r}`);
          return (
            <Button key={r} type="button" variant={reason === label ? "secondary" : "outline"} size="sm" aria-pressed={reason === label} onClick={() => setReason(label)}>
              {label}
            </Button>
          );
        })}
      </div>
      <Field>
        <FieldLabel>{t("ops.aggregation.stockIn.reason")}</FieldLabel>
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} />
      </Field>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

// ------------------------------------------------------------------ orders

export const PREPARE_STATUSES = ["READY_TO_PROCESS", "PROCESSING"];
export const RELEASE_STATUSES = ["READY_FOR_COLLECTION", "QUALITY_APPROVED"];

export function needsRelease(o: MarketOrder): boolean {
  return RELEASE_STATUSES.includes(o.status) && !o.stockOutRecorded;
}

/** The release step in words: the buyer collects → "Hand over to buyer"; a transporter takes it → driver / release. */
export function releaseActionKey(o: MarketOrder) {
  if (o.fulfillmentType !== "request_transport") return "ops.aggregation.orders.handOverBuyerAction" as const;
  return o.status === "QUALITY_APPROVED" ? ("ops.aggregation.orders.handOverAction" as const) : ("ops.aggregation.orders.releaseAction" as const);
}

/**
 * Order card: what and how much as the heading ("Kabode · 120 kg"), ORD number and buyer under it,
 * status, one action (open the order). `level` 2 when the list has no section heading above it.
 */
export function CenterOrderCard({ order, actionLabel, level = 3 }: { order: MarketOrder; actionLabel?: string; level?: 2 | 3 }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <OpsCard as="article">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <Heading className="text-lg font-bold">
            {variety(order.variety)} · {f.kg(order.quantity)}
          </Heading>
          <p className="text-base text-muted-foreground wrap-anywhere">
            {order.orderNumber} · {personName(order.buyer, t("ops.common.unknownBuyer"))}
          </p>
        </div>
        <CentreOrderChip order={order} />
      </div>
      <Facts>
        <Fact label={t("ops.common.produce")}>
          {variety(order.variety)}
          {order.listing?.qualityGrade || order.qualityGrade ? ` · ${grade(order.listing?.qualityGrade ?? order.qualityGrade)}` : ""}
        </Fact>
        <Fact label={t("ops.common.quantity")}>
          <Quantity kg={order.quantity} />
        </Fact>
      </Facts>
      <Link
        to={`/dashboard/aggregation/orders/${order.id}`}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 text-base font-semibold text-primary-foreground hover:bg-primary-hover md:min-h-10 md:w-auto md:self-start"
      >
        {actionLabel ?? t("ops.aggregation.orders.open")}
        <IconChevronRight aria-hidden="true" className="size-5" />
      </Link>
    </OpsCard>
  );
}

/** Stock movement state in plain words (confirmed / waiting / turned away). */
export function StockTxChip({ status }: { status: string | null | undefined }) {
  const t = useT();
  const s = String(status ?? "").toUpperCase();
  if (s === "CONFIRMED") return <StatusChip tone="success" size="sm" label={t("ops.aggregation.txStatus.CONFIRMED")} />;
  if (s === "REJECTED") return <StatusChip tone="neutral" size="sm" label={t("ops.aggregation.txStatus.REJECTED")} />;
  return <StatusChip tone="warning" size="sm" label={t("ops.aggregation.txStatus.PENDING_CONFIRMATION")} />;
}

/** Payment state in neutral words for centre staff (not the farmer's "you confirmed"). */
export function OrderPaymentChip({ status }: { status: string | null | undefined }) {
  const t = useT();
  const s = String(status ?? "PENDING").toUpperCase();
  const tone = s === "CONFIRMED_BY_FARMER" || s === "RELEASED" ? "success" : s === "DISPUTED" || s === "FAILED" ? "danger" : s === "SECURED" ? "warning" : "neutral";
  return <StatusChip tone={tone} size="sm" label={t.dynamic(`ops.common.paymentStatus.${s}`, undefined, t("ops.common.paymentStatus.PENDING"))} />;
}

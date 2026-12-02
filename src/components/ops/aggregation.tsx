/* eslint-disable react-refresh/only-export-components -- shared ops kit: components plus their small hooks/helpers */
/**
 * Aggregation-centre pieces shared by Today, Stock in, Orders, Stock out and
 * the order page: the manager's centre, the delivery (stock-in) card and the
 * order card.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { IconCheck, IconChevronRight, IconX } from "@tabler/icons-react";
import { useAuth } from "@/contexts/AuthContext";
import { useFormat, useT } from "@/i18n";
import { aggApi, num, personName, type AggCenter, type MarketOrder, type StockTx } from "@/services/opsApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldLabel } from "@/components/ui/field";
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
  const center = centers.find((c) => c.id === selectedId) ?? centers[0] ?? null;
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

const GRADES = ["A", "B", "C"] as const;

/** A farmer's delivery waiting to be weighed: inline weight + grade, Confirm / Reject. */
export function StockInCard({ tx, onDone }: { tx: StockTx; onDone: (id: string) => void }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const errorText = useErrorText();
  const declared = num(tx.quantity);
  const [weight, setWeight] = useState(String(declared || ""));
  const [grade, setGrade] = useState<string>(String(tx.qualityGrade ?? "B").toUpperCase());
  const [busy, setBusy] = useState<"confirm" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const farmerName = personName(tx.farmer, tx.farmerName ?? t("ops.common.unknownFarmer"));
  const weightNum = Number(weight);
  const weightOk = Number.isFinite(weightNum) && weightNum > 0;

  const confirm = async () => {
    if (!weightOk) {
      setError(t("ops.aggregation.stockIn.weightRequired"));
      return;
    }
    setBusy("confirm");
    setError(null);
    try {
      await aggApi.confirmStockIn(tx.id, { actualQuantity: weightNum, qualityGrade: grade });
      const msg = t("ops.aggregation.stockIn.confirmed", { name: farmerName, kg: f.kg(weightNum) });
      showSuccess(msg);
      announce(msg);
      onDone(tx.id);
    } catch (e) {
      setError(errorText(e, "ops.aggregation.stockIn.confirmFailed"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <OpsCard as="article">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-lg font-bold">{farmerName}</h3>
          <p className="text-base text-muted-foreground">
            {variety(tx.variety)} · {t("ops.aggregation.stockIn.declared", { kg: f.kg(declared) })}
          </p>
          <p className="text-sm text-muted-foreground">{t("ops.aggregation.stockIn.arrived", { when: f.relativeDateTime(tx.createdAt) })}</p>
        </div>
        <StatusChip tone="warning" label={t("ops.aggregation.stockIn.toWeigh")} />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field>
          <FieldLabel>{t("ops.aggregation.stockIn.weighedKg")}</FieldLabel>
          <Input inputMode="decimal" type="number" min={0} step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel>{t("ops.aggregation.stockIn.grade")}</FieldLabel>
          <OptionSelect value={grade} onValueChange={setGrade} options={GRADES.map((g) => ({ value: g, label: t("ops.common.grade", { grade: g }) }))} />
        </Field>
      </div>
      <InlineError>{error}</InlineError>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button variant="success" className="w-full sm:flex-1" disabled={!!busy} onClick={confirm}>
          <IconCheck aria-hidden="true" />
          {busy === "confirm" ? t("common.states.saving") : t("ops.aggregation.stockIn.confirm", { kg: weightOk ? f.kg(weightNum) : "" })}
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
        <StatusChip kind="order" status={order.status} />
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

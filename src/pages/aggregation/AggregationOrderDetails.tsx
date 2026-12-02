/**
 * One order at the centre: Start preparing → Ready for collection → Release to
 * the buyer (records the stock-out, batch prefilled) → Collected. The next step
 * is the sticky action at the bottom on phones.
 */
import { isUngraded } from "@/lib/grade";
import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { IconCheck, IconCircleDashed } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { PATHS } from "@/lib/navigation";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { aggApi, num, personName, type InventoryBatch, type MarketOrder } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { PageSkeleton } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { Money, Quantity } from "@/components/ui/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import {
  Fact,
  Facts,
  InlineError,
  OpsCard,
  OpsDialog,
  StickyAction,
  TelLink,
  daysSince,
  useErrorText,
  useGradeLabel,
  useLoad,
  useVarietyLabel,
} from "@/components/ops/kit";
import { OrderPaymentChip, RELEASE_STATUSES, useMyCenter } from "@/components/ops/aggregation";
import "@/i18n/ns/ops";

const STEP_ORDER = ["prepare", "ready", "released", "collected"] as const;
type Step = (typeof STEP_ORDER)[number];

function stepsDone(o: MarketOrder): number {
  const s = o.status;
  if (["COLLECTED", "OUT_FOR_DELIVERY", "IN_TRANSIT", "DELIVERED", "COMPLETED"].includes(s)) return 4;
  if (s === "RELEASED" || o.stockOutRecorded) return 3;
  if (RELEASE_STATUSES.includes(s)) return 2;
  if (s === "PROCESSING") return 1;
  return 0;
}

export function AggregationOrderDetails() {
  const { id = "" } = useParams();
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const errorText = useErrorText();
  const { center } = useMyCenter();
  const order = useLoad(() => aggApi.order(id), [id]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [releaseOpen, setReleaseOpen] = useState(false);

  const o = order.data;
  const back = { to: PATHS.aggOrders, label: t("common.nav.orders") };

  if (order.error) {
    return (
      <>
        <PageHeader title={t("ops.aggregation.orders.detailTitle")} back={back} />
        <ErrorState error={order.error} onRetry={order.reload} />
      </>
    );
  }
  if (!o) return <PageSkeleton />;

  const done = stepsDone(o);
  const callLabel = (p: Parameters<typeof personName>[0]) => {
    const first = personName(p, "").split(/\s+/)[0];
    return first ? t("ops.common.callName", { name: first }) : undefined;
  };
  const selfPickup = o.fulfillmentType !== "request_transport";
  const run = async (fn: () => Promise<unknown>, successKey: Parameters<typeof t>[0], failKey: Parameters<typeof t>[0]): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      const msg = t(successKey, { order: o.orderNumber });
      showSuccess(msg);
      announce(msg);
      await order.reload();
      return true;
    } catch (e) {
      setError(errorText(e, failKey));
      return false;
    } finally {
      setBusy(false);
    }
  };

  let action: { label: string; onClick: () => void; variant?: "default" | "success" } | null = null;
  /** The single step, kept reachable when the primary action combines two steps. */
  let secondary: { label: string; onClick: () => void } | null = null;
  let waitingNote: string | null = null;
  if (o.status === "READY_TO_PROCESS") {
    action = { label: t("ops.aggregation.orders.startAction"), onClick: () => run(() => aggApi.startProcessing(o.id), "ops.aggregation.orders.started", "ops.aggregation.orders.actionFailed") };
  } else if (o.status === "PROCESSING") {
    const markReady = () => run(() => aggApi.readyForCollection(o.id), "ops.aggregation.orders.markedReady", "ops.aggregation.orders.actionFailed");
    if (selfPickup) {
      // One tap for the usual case: mark ready, then confirm the batch and release (the dialog).
      action = {
        label: t("ops.aggregation.orders.readyAndReleaseAction"),
        onClick: async () => {
          if (await markReady()) setReleaseOpen(true);
        },
      };
      secondary = { label: t("ops.aggregation.orders.markReadyOnlyAction"), onClick: markReady };
    } else {
      action = { label: t("ops.aggregation.orders.markReadyDriverAction"), onClick: markReady };
    }
  } else if (RELEASE_STATUSES.includes(o.status) && !o.stockOutRecorded) {
    action = {
      label: selfPickup ? t("ops.aggregation.orders.releaseAction") : t("ops.aggregation.orders.handOverAction"),
      onClick: () => setReleaseOpen(true),
      variant: "success",
    };
  } else if (o.status === "RELEASED" && o.fulfillmentType !== "request_transport") {
    action = { label: t("ops.aggregation.orders.collectedAction"), onClick: () => run(() => aggApi.markCollected(o.id), "ops.aggregation.orders.collected", "ops.aggregation.orders.actionFailed") };
  } else if (o.status === "RELEASED") {
    waitingNote = t("ops.aggregation.orders.waitingTransporter");
  } else if (["ORDER_PLACED", "ORDER_ACCEPTED", "PAYMENT_SECURED"].includes(o.status)) {
    waitingNote = t("ops.aggregation.orders.waitingPayment");
  }

  const stepLabel: Record<Step, string> = {
    prepare: t("ops.aggregation.orders.steps.prepare"),
    ready: t("ops.aggregation.orders.steps.ready"),
    released: t("ops.aggregation.orders.steps.released"),
    collected: t("ops.aggregation.orders.steps.collected"),
  };

  return (
    <div className="flex flex-col gap-5 pb-24 md:pb-0">
      <PageHeader
        title={`${variety(o.variety)} · ${f.kg(o.quantity)}`}
        back={back}
        description={`${o.orderNumber} · ${personName(o.buyer, t("ops.common.unknownBuyer"))}`}
      />
      <div>
        <StatusChip kind="order" status={o.status} />
      </div>

      <ol aria-label={t("ops.aggregation.orders.stepsLabel")} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STEP_ORDER.map((s, i) => {
          const isDone = i < done;
          const isCurrent = i === done;
          return (
            <li
              key={s}
              className={cn(
                "flex min-h-12 min-w-0 items-center gap-2 rounded-lg border px-3 py-2 text-base",
                isDone ? "border-success bg-success-tint text-success-ink" : isCurrent ? "border-primary font-semibold" : "border-border text-muted-foreground",
              )}
            >
              {isDone ? <IconCheck aria-hidden="true" className="size-5 shrink-0" /> : <IconCircleDashed aria-hidden="true" className="size-5 shrink-0" />}
              <span className="min-w-0 wrap-anywhere hyphens-auto">
                {stepLabel[s]}
                <span className="sr-only">
                  {" "}
                  {isDone ? t("ops.common.stepDone") : isCurrent ? t("ops.common.stepNow") : t("ops.common.stepLater")}
                </span>
              </span>
            </li>
          );
        })}
      </ol>

      <OpsCard>
        <Facts>
          <Fact label={t("ops.common.produce")}>
            {variety(o.variety)}
            {o.listing?.qualityGrade ? ` · ${grade(o.listing.qualityGrade)}` : ""}
          </Fact>
          <Fact label={t("ops.common.quantity")}>
            <Quantity kg={o.quantity} size="lg" />
          </Fact>
          <Fact label={t("ops.common.orderValue")}>
            <Money amount={o.totalAmount} />
          </Fact>
          <Fact label={t("ops.common.payment")}>
            <OrderPaymentChip status={o.paymentStatus} />
          </Fact>
          <Fact label={t("ops.aggregation.orders.howCollected")}>
            {o.fulfillmentType === "request_transport" ? t("ops.aggregation.orders.byTransporter") : t("ops.aggregation.orders.buyerCollects")}
          </Fact>
          <Fact label={t("ops.common.placed")}>{f.date(o.createdAt)}</Fact>
        </Facts>
      </OpsCard>

      <OpsCard>
        <Facts className="grid-cols-1 sm:grid-cols-2">
          <Fact label={t("ops.common.buyer")}>
            <span className="block">{personName(o.buyer, t("ops.common.unknownBuyer"))}</span>
            <TelLink phone={o.buyer?.phone} variant="inline" label={callLabel(o.buyer)} />
          </Fact>
          <Fact label={t("ops.common.farmer")}>
            <span className="block">{personName(o.farmer, t("ops.common.unknownFarmer"))}</span>
            <TelLink phone={o.farmer?.phone} variant="inline" label={callLabel(o.farmer)} />
          </Fact>
        </Facts>
      </OpsCard>

      {waitingNote && <p className="rounded-lg bg-info-tint px-4 py-3 text-base text-info-ink">{waitingNote}</p>}
      <InlineError>{error}</InlineError>

      {action && (
        <StickyAction>
          <div className="flex flex-col gap-2 md:flex-row">
            <Button size="lg" variant={action.variant ?? "default"} className="w-full md:w-auto" disabled={busy} onClick={action.onClick}>
              {busy ? t("common.states.saving") : action.label}
            </Button>
            {secondary && (
              <Button size="lg" variant="outline" className="w-full md:w-auto" disabled={busy} onClick={secondary.onClick}>
                {secondary.label}
              </Button>
            )}
          </div>
        </StickyAction>
      )}

      {releaseOpen && (
        <ReleaseDialog
          order={o}
          centerId={o.aggregationCenterId ?? center?.id ?? ""}
          onClose={() => setReleaseOpen(false)}
          onReleased={async () => {
            setReleaseOpen(false);
            const msg = t("ops.aggregation.orders.released", { order: o.orderNumber });
            showSuccess(msg);
            announce(msg);
            await order.reload();
          }}
        />
      )}
    </div>
  );
}

/** Release to buyer = record the stock-out from a batch (prefilled) for the order's quantity. */
function ReleaseDialog({
  order,
  centerId,
  onClose,
  onReleased,
}: {
  order: MarketOrder;
  centerId: string;
  onClose: () => void;
  onReleased: () => Promise<void>;
}) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const errorText = useErrorText();
  const inv = useLoad(() => aggApi.inventory(centerId), [centerId], !!centerId);
  const qty = num(order.quantity);
  const batches = useMemo(
    () =>
      (inv.data ?? [])
        .filter((b) => b.variety === order.variety && num(b.quantity) > 0)
        .sort((a, b) => new Date(a.stockInDate).getTime() - new Date(b.stockInDate).getTime()),
    [inv.data, order.variety],
  );
  const preferred = useMemo(() => {
    const known = [order.listing?.batchId, order.batchId].filter(Boolean);
    return batches.find((b) => known.includes(b.batchId)) ?? batches.find((b) => num(b.quantity) >= qty) ?? batches[0];
  }, [batches, order, qty]);
  const [batchId, setBatchId] = useState<string | null>(null);
  const chosen: InventoryBatch | undefined = batches.find((b) => b.batchId === (batchId ?? preferred?.batchId));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await aggApi.createStockOut({
        centerId,
        orderId: order.id,
        variety: order.variety,
        quantity: qty,
        qualityGrade: String(chosen?.qualityGrade ?? (isUngraded(order.listing?.qualityGrade) ? null : order.listing?.qualityGrade) ?? "B").toUpperCase(),
        ...(chosen ? { batchId: chosen.batchId } : {}),
        buyerId: order.buyer?.id,
        buyerName: personName(order.buyer) || undefined,
      });
      await onReleased();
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
      title={t("ops.aggregation.orders.releaseTitle", { order: order.orderNumber })}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button variant="success" className="w-full sm:w-auto" disabled={busy || inv.loading} onClick={submit}>
            {busy ? t("common.states.saving") : t("ops.aggregation.orders.releaseConfirm", { kg: f.kg(qty) })}
          </Button>
        </>
      }
    >
      <p className="text-base">{t("ops.aggregation.orders.releaseBody", { kg: f.kg(qty), variety: variety(order.variety) })}</p>
      {inv.error ? (
        <ErrorState error={inv.error} onRetry={inv.reload} />
      ) : batches.length === 0 && !inv.loading ? (
        <p className="rounded-lg bg-warning-tint px-3 py-2 text-base text-warning-ink">{t("ops.aggregation.orders.noBatch")}</p>
      ) : (
        <Field>
          <FieldLabel>{t("ops.aggregation.orders.batch")}</FieldLabel>
          <OptionSelect
            value={chosen?.batchId}
            onValueChange={setBatchId}
            options={batches.map((b) => ({
              value: b.batchId,
              label: (personName(b.farmer, b.farmerName ?? "")
                ? t("ops.aggregation.orders.batchOptionBy", { date: f.date(b.stockInDate), farmer: personName(b.farmer, b.farmerName ?? "").split(/\s+/)[0], kg: f.kg(b.quantity), grade: grade(b.qualityGrade) })
                : t("ops.aggregation.orders.batchOptionDate", { date: f.date(b.stockInDate), kg: f.kg(b.quantity), grade: grade(b.qualityGrade) })) +
                ` (${t("ops.aggregation.orders.batchDays", { count: daysSince(b.stockInDate) })})`,
            }))}
          />
          <FieldDescription>{t("ops.aggregation.orders.batchHint")}</FieldDescription>
        </Field>
      )}
      <Field>
        <FieldLabel>{t("ops.aggregation.orders.releaseQty")}</FieldLabel>
        <Input value={f.kg(qty)} readOnly aria-readonly="true" />
      </Field>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

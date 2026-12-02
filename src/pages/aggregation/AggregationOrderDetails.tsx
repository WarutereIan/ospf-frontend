/**
 * One order at the centre. The next step is the sticky action at the bottom on phones:
 *  - centre stock:  Start preparing → Ready for collection → Release (one or more dispatches) → delivered
 *  - buyer collects: … Ready (buyer told to come) → Hand over to buyer (release + pickup code in one step)
 *  - farm pickup:   Receive at centre (weigh) → Quality check (approve / reject) → Release to the driver
 * Secondary: set stock aside for the order, receipts of every movement, buyer / farmer calls.
 */
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { IconCheck, IconCircleDashed, IconExternalLink } from "@tabler/icons-react";
import { useFormat, useT, type TranslationKey } from "@/i18n";
import { cn } from "@/lib/utils";
import { PATHS } from "@/lib/navigation";
import { showSuccess, showWarning } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { aggApi, num, personName } from "@/services/opsApi";
import { aggParityApi, type CenterOrder, type StockTxFull } from "@/services/aggParityApi";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Money, Quantity } from "@/components/ui/money";
import { Button } from "@/components/ui/button";
import { Fact, Facts, InlineError, OpsCard, StickyAction, TelLink, useErrorText, useGradeLabel, useLoad, useVarietyLabel } from "@/components/ops/kit";
import { OrderPaymentChip, RELEASE_STATUSES, useMyCenter } from "@/components/ops/aggregation";
import { CentreOrderChip, centreStatusKey, isFarmPickup, needsQualityCheck, needsReceive } from "@/components/ops/agg-status";
import { ReleaseDialog } from "@/components/ops/agg-release";
import { CollectDialog, QualityCheckDialog, ReceiveOrderDialog } from "@/components/ops/agg-order-actions";
import { ReserveSection } from "@/components/ops/agg-reserve";
import { ReceiptButton, ReceiptSheet } from "@/components/ops/agg-receipt-lazy";
import { PhotoStrip } from "@/components/ops/agg-photos";
import { HowDoI } from "@/help/HowDoI";
import "@/i18n/ns/ops";

type Step = { key: string; label: string };

/** How many steps are done (0–4) for the order's path. */
function stepsDone(o: CenterOrder, farm: boolean, releasedAll: boolean): number {
  const k = centreStatusKey(o);
  if (farm) {
    if (k === "IN_TRANSIT_TO_CENTRE") return 0;
    if (k === "AT_AGGREGATION" || k === "QUALITY_CHECKED") return 1;
    if (k === "QUALITY_APPROVED" || k === "QUALITY_REJECTED") return releasedAll ? 3 : 2;
    if (k === "OUT_FOR_DELIVERY") return 3;
    return 4;
  }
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
  const order = useLoad(() => aggParityApi.order(id), [id]);
  const reservations = useLoad(() => aggParityApi.reservations(id), [id]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<null | "release" | "receive" | "qc" | "collect">(null);
  const [receiptTx, setReceiptTx] = useState<StockTxFull | null>(null);

  const o = order.data;
  const back = { to: PATHS.aggOrders, label: t("common.nav.orders") };
  const centerId = o?.aggregationCenterId ?? center?.id ?? "";
  // Movements of this order (receipts): only once something was received or released.
  const hasMovements = !!o && (!!o.stockOutRecorded || ["AT_AGGREGATION", "QUALITY_CHECKED", "QUALITY_APPROVED", "QUALITY_REJECTED", "RELEASED", "OUT_FOR_DELIVERY", "COLLECTED", "DELIVERED", "COMPLETED"].includes(o.status) || num(o.releasedQuantity) > 0);
  const moves = useLoad(
    async () => (await aggParityApi.movements({ centerId, limit: 200 })).filter((x) => x.orderId === id || x.order?.id === id),
    [centerId, id, hasMovements, o?.status],
    !!centerId && hasMovements,
  );

  if (order.error) {
    return (
      <>
        <PageHeader title={t("ops.aggregation.orders.detailTitle")} back={back} />
        <ErrorState error={order.error} onRetry={order.reload} />
      </>
    );
  }
  if (!o) return <PageSkeleton />;

  const ordered = num(o.quantity);
  const releasedKg = num(reservations.data?.releasedQuantity ?? o.releasedQuantity ?? 0);
  const releasedAll = !!o.stockOutRecorded;
  const partReleased = !releasedAll && releasedKg > 0;
  const farm = isFarmPickup(o);
  const done = stepsDone(o, farm, releasedAll);
  const selfPickup = o.fulfillmentType !== "request_transport";
  const orderGrade = o.listing?.qualityGrade ?? o.qualityGrade;
  const callLabel = (p: Parameters<typeof personName>[0]) => {
    const first = personName(p, "").split(/\s+/)[0];
    return first ? t("ops.common.callName", { name: first }) : undefined;
  };
  const reloadAll = async () => {
    await Promise.all([order.reload(), reservations.reload(), hasMovements ? moves.reload() : Promise.resolve()]);
  };

  const run = async (fn: () => Promise<unknown>, successKey: TranslationKey, failKey: TranslationKey): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      const msg = t(successKey, { order: o.orderNumber });
      showSuccess(msg);
      announce(msg);
      await reloadAll();
      return true;
    } catch (e) {
      setError(errorText(e, failKey));
      return false;
    } finally {
      setBusy(false);
    }
  };

  let action: { label: string; onClick: () => void; variant?: "default" | "success" } | null = null;
  let waitingNote: string | null = null;
  const k = centreStatusKey(o);
  if (needsReceive(o)) {
    action = { label: t("ops.aggregation.receive.action"), onClick: () => setDialog("receive"), variant: "success" };
  } else if (needsQualityCheck(o)) {
    action = { label: t("ops.aggregation.qc.action"), onClick: () => setDialog("qc") };
  } else if (o.status === "READY_TO_PROCESS") {
    action = { label: t("ops.aggregation.orders.startAction"), onClick: () => run(() => aggApi.startProcessing(o.id), "ops.aggregation.orders.started", "ops.aggregation.orders.actionFailed") };
  } else if (o.status === "PROCESSING") {
    const markReady = () => run(() => aggApi.readyForCollection(o.id), "ops.aggregation.orders.markedReady", "ops.aggregation.orders.actionFailed");
    action = { label: selfPickup ? t("ops.aggregation.orders.markReadyBuyerAction") : t("ops.aggregation.orders.markReadyDriverAction"), onClick: markReady };
  } else if (RELEASE_STATUSES.includes(o.status) && !o.stockOutRecorded) {
    action = {
      label: partReleased
        ? t("ops.aggregation.release.restAction", { kg: f.kg(Math.max(0, ordered - releasedKg)) })
        : selfPickup
          ? t("ops.aggregation.orders.handOverBuyerAction")
          : t("ops.aggregation.orders.handOverAction"),
      onClick: () => setDialog("release"),
      variant: "success",
    };
  } else if (o.status === "RELEASED" && selfPickup) {
    action = { label: t("ops.aggregation.orders.handOverBuyerAction"), onClick: () => setDialog("collect"), variant: "success" };
  } else if (o.status === "RELEASED") {
    waitingNote = t("ops.aggregation.orders.waitingTransporter");
  } else if (k === "QUALITY_REJECTED") {
    waitingNote = t("ops.aggregation.qc.rejectedNote");
  } else if (["ORDER_PLACED", "ORDER_ACCEPTED", "PAYMENT_SECURED"].includes(o.status)) {
    waitingNote = t("ops.aggregation.orders.waitingPayment");
  }

  const steps: Step[] = farm
    ? [
        { key: "arrive", label: t("ops.aggregation.orders.farmSteps.arrive") },
        { key: "check", label: t("ops.aggregation.orders.farmSteps.check") },
        { key: "released", label: t("ops.aggregation.orders.steps.released") },
        { key: "delivered", label: t("ops.aggregation.orders.farmSteps.delivered") },
      ]
    : [
        { key: "prepare", label: t("ops.aggregation.orders.steps.prepare") },
        { key: "ready", label: t("ops.aggregation.orders.steps.ready") },
        { key: "released", label: t("ops.aggregation.orders.steps.released") },
        { key: "collected", label: selfPickup ? t("ops.aggregation.orders.steps.collected") : t("ops.aggregation.orders.farmSteps.delivered") },
      ];

  const afterMovement = async (tx: StockTxFull, kind: "release" | "receive", outcome?: { collected?: boolean; collectError?: string }) => {
    setDialog(null);
    let msg: string;
    if (outcome?.collectError) {
      msg = t("ops.aggregation.orders.releasedNotCollected", { order: o.orderNumber, reason: outcome.collectError });
      showWarning(msg);
      announce(msg);
      setReceiptTx(tx);
      await reloadAll();
      return;
    }
    if (outcome?.collected) {
      msg = t("ops.aggregation.orders.handedOver", { order: o.orderNumber });
    } else if (kind === "receive") {
      msg = t("ops.aggregation.receive.done", { kg: f.kg(num(tx.quantity)), order: o.orderNumber });
    } else if (tx.orderProgress && !tx.orderProgress.fullyReleased) {
      msg = t("ops.aggregation.release.partDone", { kg: f.kg(num(tx.quantity)), remaining: f.kg(tx.orderProgress.remainingQuantity), order: o.orderNumber });
    } else {
      msg = t("ops.aggregation.orders.released", { order: o.orderNumber });
    }
    showSuccess(msg);
    announce(msg);
    setReceiptTx(tx);
    await reloadAll();
  };

  const address = [o.deliveryAddress, o.deliveryCounty].filter(Boolean).join(", ");
  const buyerNotes = o.deliveryNotes || o.notes;

  return (
    <div className="flex flex-col gap-5 pb-24 md:pb-0">
      <PageHeader title={`${variety(o.variety)} · ${f.kg(o.quantity)}`} back={back} description={`${o.orderNumber} · ${personName(o.buyer, t("ops.common.unknownBuyer"))}`} />
      <HowDoI guides={["centre-release", "centre-handover", "centre-transporter", "centre-farm-pickup"]} />
      <div className="flex flex-wrap items-center gap-2">
        <CentreOrderChip order={o} />
        {partReleased && <span className="text-base font-semibold">{t("ops.aggregation.release.progress", { released: f.kg(releasedKg), ordered: f.kg(ordered) })}</span>}
      </div>

      <ol aria-label={t("ops.aggregation.orders.stepsLabel")} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {steps.map((s, i) => {
          const isDone = i < done;
          const isCurrent = i === done;
          return (
            <li
              key={s.key}
              className={cn(
                "flex min-h-12 min-w-0 items-center gap-2 rounded-lg border px-3 py-2 text-base",
                isDone ? "border-success bg-success-tint text-success-ink" : isCurrent ? "border-primary font-semibold" : "border-border text-muted-foreground",
              )}
            >
              {isDone ? <IconCheck aria-hidden="true" className="size-5 shrink-0" /> : <IconCircleDashed aria-hidden="true" className="size-5 shrink-0" />}
              <span className="min-w-0 wrap-anywhere hyphens-auto">
                {s.label}
                <span className="sr-only"> {isDone ? t("ops.common.stepDone") : isCurrent ? t("ops.common.stepNow") : t("ops.common.stepLater")}</span>
              </span>
            </li>
          );
        })}
      </ol>

      {waitingNote && <p className="rounded-lg bg-info-tint px-4 py-3 text-base text-info-ink">{waitingNote}</p>}
      <InlineError>{error}</InlineError>

      <OpsCard>
        <Facts>
          <Fact label={t("ops.common.produce")}>
            {variety(o.variety)}
            {orderGrade ? ` · ${grade(orderGrade)}` : ""}
          </Fact>
          <Fact label={t("ops.common.quantity")}>
            <Quantity kg={o.quantity} size="lg" />
          </Fact>
          {num(o.pricePerKg) > 0 && (
            <Fact label={t("ops.aggregation.receipt.pricePerKg")}>
              <Money amount={o.pricePerKg} perKg />
            </Fact>
          )}
          <Fact label={t("ops.common.orderValue")}>
            <Money amount={o.totalAmount} />
          </Fact>
          <Fact label={t("ops.common.payment")}>
            <OrderPaymentChip status={o.paymentStatus} />
          </Fact>
          <Fact label={t("ops.aggregation.orders.howCollected")}>{selfPickup ? t("ops.aggregation.orders.buyerCollects") : t("ops.aggregation.orders.byTransporter")}</Fact>
          <Fact label={t("ops.common.placed")}>{f.date(o.createdAt)}</Fact>
          {o.batchId && (
            <Fact label={t("ops.aggregation.batchCode")}>
              <Link to={`/verify?q=${encodeURIComponent(o.batchId)}`} className="inline-flex min-h-12 max-w-full items-center gap-1 break-all text-primary underline-offset-4 hover:underline md:min-h-0">
                {o.batchId}
                <IconExternalLink aria-hidden="true" className="size-4" />
                <span className="sr-only">{t("ops.aggregation.orders.verifyBatch")}</span>
              </Link>
            </Fact>
          )}
        </Facts>
        {!selfPickup && address && (
          <p className="text-base">
            <span className="block text-sm text-muted-foreground">{t("ops.aggregation.orders.deliverTo")}</span>
            {address}
          </p>
        )}
        {buyerNotes && (
          <p className="text-base">
            <span className="block text-sm text-muted-foreground">{t("ops.aggregation.orders.buyerNotes")}</span>
            {buyerNotes}
          </p>
        )}
        {(o.collectedByName || o.collectionMethod === "CODE" || o.collectionMethod === "FALLBACK_ID") && (
          <p className="text-base">
            <span className="block text-sm text-muted-foreground">{t("ops.aggregation.collect.collectedBy")}</span>
            {[o.collectedByName, o.collectedByPhone].filter(Boolean).join(" · ")}
            {o.collectionCodeVerified || o.collectionMethod === "CODE"
              ? `${o.collectedByName ? " · " : ""}${t("ops.aggregation.collect.codeChecked")}`
              : o.collectionMethod === "FALLBACK_ID"
                ? ` · ${t("ops.aggregation.collect.byFallback", { id: o.collectorIdNumber ?? "" })}`
                : ""}
          </p>
        )}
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

      {centerId && <ReserveSection order={o} centerId={centerId} data={reservations.data} onChanged={reloadAll} />}

      {hasMovements && (moves.data?.length ?? 0) > 0 && (
        <OpsCard as="article">
          <h2 className="text-lg font-bold">{t("ops.aggregation.orders.movements")}</h2>
          <ul className="flex flex-col divide-y divide-border">
            {(moves.data ?? []).map((m) => (
              <li key={m.id} className="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-base font-semibold">
                    {String(m.type).toUpperCase() === "STOCK_OUT" ? t("ops.aggregation.batch.moves.STOCK_OUT") : t("ops.aggregation.batch.moves.STOCK_IN")} · {f.kg(num(m.quantity))}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {[f.dateTime(m.createdAt), m.batchId ? t("ops.aggregation.batchCodeValue", { code: m.batchId }) : null, m.qualityGrade ? grade(m.qualityGrade) : null].filter(Boolean).join(" · ")}
                  </p>
                  <PhotoStrip photos={m.photos} />
                </div>
                <ReceiptButton transactionId={m.id} centerName={center?.name} size="sm" className="self-start" />
              </li>
            ))}
          </ul>
        </OpsCard>
      )}

      {action && (
        <StickyAction>
          <div className="flex flex-col gap-2 md:flex-row">
            <Button size="lg" variant={action.variant ?? "default"} className="w-full md:w-auto" disabled={busy} onClick={action.onClick}>
              {busy ? t("common.states.saving") : action.label}
            </Button>
          </div>
        </StickyAction>
      )}

      {dialog === "release" && (
        <ReleaseDialog
          order={o}
          centerId={centerId}
          releasedKg={releasedKg}
          reservations={reservations.data?.reservations ?? []}
          receivedBatchIds={(moves.data ?? []).filter((m) => String(m.type).toUpperCase() !== "STOCK_OUT" && m.batchId).map((m) => m.batchId as string)}
          handOver={selfPickup}
          onClose={() => setDialog(null)}
          onReleased={(tx, outcome) => afterMovement(tx, "release", outcome)}
        />
      )}
      {dialog === "receive" && <ReceiveOrderDialog order={o} centerId={centerId} onClose={() => setDialog(null)} onDone={(tx) => afterMovement(tx, "receive")} />}
      {dialog === "qc" && (
        <QualityCheckDialog
          order={o}
          onClose={() => setDialog(null)}
          onDone={async (approved) => {
            setDialog(null);
            const msg = approved ? t("ops.aggregation.qc.approved", { order: o.orderNumber }) : t("ops.aggregation.qc.rejected", { order: o.orderNumber });
            showSuccess(msg);
            announce(msg);
            await reloadAll();
          }}
        />
      )}
      {dialog === "collect" && (
        <CollectDialog
          order={o}
          onClose={() => setDialog(null)}
          onDone={async () => {
            setDialog(null);
            const msg = t("ops.aggregation.orders.handedOver", { order: o.orderNumber });
            showSuccess(msg);
            announce(msg);
            await reloadAll();
          }}
        />
      )}
      {receiptTx && <ReceiptSheet transactionId={receiptTx.id} fallback={receiptTx} centerName={center?.name} onClose={() => setReceiptTx(null)} />}
    </div>
  );
}

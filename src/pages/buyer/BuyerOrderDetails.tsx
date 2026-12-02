import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { IconPhone } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Money } from "@/components/ui/money";
import { useFormat, useT } from "@/i18n";
import { telHref } from "@/lib/config";
import { PATHS } from "@/lib/navigation";
import { isApiError } from "@/lib/api-client";
import { normalizeStatus } from "@/lib/status";
import { showSuccess } from "@/lib/toast";
import { useAuth } from "@/contexts/AuthContext";
import {
  collectAndComplete,
  getCentres,
  getMyRatingsOf,
  getOrder,
  getTransportRequests,
  personName,
  receiveAndComplete,
  type Centre,
  type Order,
  type TransportRequest,
} from "@/services/buyerService";
import { buyerStage, displayPhone, firstName, isDelivery, unbreakable, type BuyerStage } from "./shared/stage";
import { Fact, StageChip, StepProgress, errorText, useBuyerLabels } from "./shared/ui";
import { PaySheet } from "./shared/PaySheet";
import { CancelSheet, ConfirmReceivedSheet, RateSheet } from "./shared/OrderSheets";
import { HowDoI } from "@/help/HowDoI";
import "@/i18n/ns/buyer";

/** Statuses from which the buyer may say "I received it" (lifecycle: buyer → DELIVERED / COMPLETED). */
function canReceive(order: Order): boolean {
  const s = normalizeStatus(order.status);
  return isDelivery(order) && (s === "DELIVERED" || s === "OUT_FOR_DELIVERY" || (s === "IN_TRANSIT" && !!order.stockOutRecorded));
}

/**
 * Buyer order detail: real history only, pay only after the farmer accepted,
 * "Ready at <centre> — bring ORD-…" only once released, one-step completion
 * with an optional rating afterwards. Primary action sticks above the bottom
 * navigation on phones.
 */
export function BuyerOrderDetails() {
  const { id = "" } = useParams();
  const t = useT();
  const f = useFormat();
  const labels = useBuyerLabels();
  const { user } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<unknown>(undefined);
  const [legacyCentre, setLegacyCentre] = useState<Centre | null>(null);
  const [myRating, setMyRating] = useState<number | null | undefined>(undefined);
  const [sheet, setSheet] = useState<"pay" | "cancel" | "rate" | "collect" | "receive" | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(undefined);
    getOrder(id).then(setOrder, (e) => setError(e));
  }, [id]);
  useEffect(load, [load]);

  const stage: BuyerStage | null = order ? buyerStage(order) : null;
  const delivery = order ? isDelivery(order) : false;
  const farmerFull = order ? order.payTo?.name || personName(order.farmer) : "";
  const farmer = firstName(farmerFull) || t("buyer.stage.theFarmer");

  // The order carries its collection centre (name, place, manager contact). Older APIs without
  // `aggregationCenter` fall back to the centre list, only when the buyer needs to go there.
  const hasCentreField = !!order && order.aggregationCenter !== undefined;
  const centreId = order?.aggregationCenterId ?? order?.listing?.aggregationCenterId ?? null;
  const needsCentre = stage === "readyToCollect" || stage === "collected";
  useEffect(() => {
    if (hasCentreField || !needsCentre || !centreId) return;
    let alive = true;
    getCentres().then((list) => alive && setLegacyCentre(list.find((c) => c.id === centreId) ?? null), () => undefined);
    return () => {
      alive = false;
    };
  }, [hasCentreField, needsCentre, centreId]);
  const centre: Centre | null = hasCentreField ? (order?.aggregationCenter ?? null) : legacyCentre;
  const centrePlace = centre
    ? [centre.name, centre.location].filter(Boolean).join(" · ")
    : order?.listing?.location || null;

  // Delivery orders: the transporter, and the trip price once they set it on accept.
  const [transport, setTransport] = useState<TransportRequest | null>(null);
  const wantsTransport = delivery && !!order && order.status !== "CANCELLED" && order.status !== "REJECTED";
  useEffect(() => {
    if (!wantsTransport || !order) return;
    let alive = true;
    getTransportRequests().then(
      (list) =>
        alive &&
        setTransport(
          list.find((tr) => tr.orderId === order.id && tr.status !== "CANCELLED" && (tr.type === "ORDER_DELIVERY" || tr.type === "PRODUCE_DELIVERY")) ?? null,
        ),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [wantsTransport, order]);

  // Has the buyer already rated this order?
  useEffect(() => {
    if (stage !== "done" || !order || !user?.id) return;
    // The server sends the buyer's own rating on the order; older APIs: read the farmer's ratings.
    if (order.myRating !== undefined) {
      setMyRating(order.myRating ? order.myRating.rating : null);
      return;
    }
    let alive = true;
    getMyRatingsOf(order.farmerId).then(
      (list) => {
        if (!alive) return;
        const mine = list.find((r) => r.orderId === order.id && (!r.raterId || r.raterId === user.id));
        setMyRating(mine ? mine.rating : null);
      },
      () => alive && setMyRating(null),
    );
    return () => {
      alive = false;
    };
  }, [stage, order, user?.id]);

  const history = useMemo(() => {
    const entries = (order?.statusHistory ?? []).filter((h) => h?.status && h?.timestamp);
    return [...entries].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  }, [order?.statusHistory]);

  if (error !== undefined) {
    const notFound = isApiError(error) && (error.status === 404 || error.status === 403 || error.status === 400);
    return (
      <div className="mx-auto w-full max-w-3xl">
        <PageHeader title={t("buyer.orders.title")} back={{ to: PATHS.buyerOrders, label: t("buyer.detail.back") }} />
        <ErrorState error={error} message={notFound ? t("buyer.detail.notFound") : undefined} onRetry={notFound ? undefined : load} />
      </div>
    );
  }
  if (!order || !stage) return <PageSkeleton />;

  const ref = unbreakable(order.orderNumber);
  const amount = f.money(order.totalAmount);
  const code = order.payment?.transactionReference;

  const complete = async (kind: "collect" | "receive") => {
    setBusy(true);
    setActionError(null);
    try {
      if (kind === "collect") await collectAndComplete(order);
      else await receiveAndComplete(order);
      showSuccess(t("buyer.detail.completed", { ref }));
      const fresh = await getOrder(order.id).catch(() => null);
      if (fresh) setOrder(fresh);
      setSheet("rate");
    } catch (err) {
      setActionError(errorText(t, err, "buyer.detail.actionFailed"));
      load();
    } finally {
      setBusy(false);
    }
  };

  // ---- What to do now ----
  let message: ReactNode = null;
  let primary: ReactNode = null;
  let secondary: ReactNode = null;
  // The 6-digit code the buyer tells the centre at hand-over (buyer only; while waiting at / released by the centre).
  const pickupCodeBox = order.pickupCode ? (
    <span className="mt-3 flex flex-col gap-1 rounded-lg border-2 border-primary bg-card p-3 text-foreground">
      <span className="text-base">{t("buyer.buyMore.pickupCodeLabel")}</span>
      <span className="text-3xl font-bold tracking-[0.3em] tabular-nums" aria-hidden="true">
        {order.pickupCode}
      </span>
      <span className="sr-only">{order.pickupCode.split("").join(" ")}</span>
      <span className="text-sm text-muted-foreground">{t("buyer.buyMore.pickupCodeHint")}</span>
    </span>
  ) : null;
  switch (stage) {
    case "waitingAccept":
      message = t("buyer.detail.waitingAccept", { farmer });
      // Not a sticky bar with only "Cancel order": calling the farmer is the useful next step.
      if (order.farmer?.phone) {
        primary = (
          <Button size="lg" variant="outline" className="w-full md:w-auto" nativeButton={false} render={<a href={telHref(order.farmer.phone)} />}>
            <IconPhone aria-hidden="true" />
            {t("buyer.detail.callFarmer", { farmer })}
          </Button>
        );
      }
      secondary = (
        <Button variant="destructive-outline" className="w-full md:w-auto" onClick={() => setSheet("cancel")}>
          {t("buyer.detail.cancel")}
        </Button>
      );
      break;
    case "payNow":
      message = t("buyer.detail.payPrompt", { farmer, amount });
      primary = (
        <Button size="lg" className="w-full md:w-auto" onClick={() => setSheet("pay")}>
          {t("buyer.detail.pay", { amount })}
        </Button>
      );
      secondary = (
        <Button variant="destructive-outline" className="w-full md:w-auto" onClick={() => setSheet("cancel")}>
          {t("buyer.detail.cancel")}
        </Button>
      );
      break;
    case "paidWaiting":
      message = code ? t("buyer.detail.paidWaiting", { amount, code, farmer }) : t("buyer.detail.paidWaitingNoCode", { amount, farmer });
      break;
    case "preparing":
      message = (
        <>
          <span className="block">{t("buyer.detail.paymentConfirmed", { farmer, amount })}</span>
          <span className="block">{t("buyer.detail.preparing")}</span>
          {!delivery && pickupCodeBox}
        </>
      );
      break;
    case "releasing":
      message = (
        <>
          <span className="block">{t("buyer.detail.releasing")}</span>
          {pickupCodeBox}
        </>
      );
      break;
    case "readyToCollect":
    case "collected":
      message = (
        <>
          <span className="block text-lg font-bold text-foreground">
            {stage === "readyToCollect"
              ? centre?.name
                ? t("buyer.detail.readyAt", { centre: centre.name, ref })
                : t("buyer.detail.readyAtUnknown", { ref })
              : t("buyer.detail.collectedPrompt", { ref })}
          </span>
          {stage === "readyToCollect" && pickupCodeBox}
          {centre?.managerName && centre.managerPhone && (
            <a href={telHref(centre.managerPhone)} className="mt-2 inline-flex min-h-12 items-center gap-2 text-primary underline-offset-4 hover:underline">
              <IconPhone aria-hidden="true" className="size-5" />
              {t("buyer.detail.centreContact", { name: centre.managerName })} · {displayPhone(centre.managerPhone)}
            </a>
          )}
        </>
      );
      primary = (
        <Button size="lg" variant="success" className="w-full md:w-auto" disabled={busy} onClick={() => setSheet("collect")}>
          {busy ? t("buyer.detail.working") : t("buyer.detail.iCollected")}
        </Button>
      );
      break;
    case "onTheWay":
    case "delivered":
      message = stage === "delivered" ? t("buyer.detail.deliveredPrompt", { ref }) : t("buyer.detail.onTheWay");
      if (canReceive(order)) {
        primary = (
          <Button size="lg" variant="success" className="w-full md:w-auto" disabled={busy} onClick={() => setSheet("receive")}>
            {busy ? t("buyer.detail.working") : t("buyer.detail.iReceived")}
          </Button>
        );
      }
      break;
    case "done":
      message = myRating ? (
        <>
          <span className="block">{t("buyer.detail.done")}</span>
          <span className="block">{t("buyer.detail.rated", { farmer, rating: myRating })}</span>
        </>
      ) : (
        t("buyer.detail.done")
      );
      if (myRating === null) {
        secondary = (
          <Button variant="outline" className="w-full md:w-auto" onClick={() => setSheet("rate")}>
            {t("buyer.detail.rate", { farmer })}
          </Button>
        );
      }
      break;
    case "cancelled":
    case "declined":
      message = order.cancellationReason ? t("buyer.detail.cancelledReason", { reason: order.cancellationReason }) : null;
      break;
    case "problem":
      message = t("buyer.detail.problem");
      break;
  }

  const historyLabel = (status: string) => {
    const s = normalizeStatus(status);
    const key = s === "RELEASED" && delivery ? "RELEASED_DELIVERY" : s;
    return t.dynamic(`buyer.detail.historyItems.${key}`, { farmer }, t("buyer.detail.historyItems.other"));
  };

  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader title={t("buyer.detail.title")} back={{ to: PATHS.buyerOrders, label: t("buyer.detail.back") }} />
      <HowDoI guides={["buyer-pay", "buyer-collect", "buyer-delivery", "buyer-confirm"]} />

      <section aria-labelledby="order-now" className="mb-4 flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
        <div className="flex flex-col gap-2">
          <p className="text-base font-semibold text-muted-foreground wrap-anywhere">{ref}</p>
          <p className="text-xl leading-tight font-bold">
            {f.kg(order.quantity)} · {t("buyer.sweetPotatoes", { variety: labels.variety(order.variety) })}
          </p>
          <div>
            <StageChip stage={stage} farmerName={farmerFull} />
          </div>
        </div>
        <StepProgress stage={stage} delivery={delivery} />
        {message && (
          <div className="flex flex-col gap-1">
            <h2 id="order-now" className="text-base font-semibold text-muted-foreground">
              {t("buyer.detail.nextStep")}
            </h2>
            <p className="text-base text-foreground">{message}</p>
          </div>
        )}
        <div role="alert" aria-live="assertive">
          {actionError && <p className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">{actionError}</p>}
        </div>
        {(primary || secondary) && (
          <div className="hidden flex-wrap gap-2 md:flex">
            {primary}
            {secondary}
          </div>
        )}
      </section>

      <section aria-labelledby="order-summary" className="mb-4 rounded-xl border border-border bg-card p-4">
        <h2 id="order-summary" className="mb-3 text-lg font-bold">
          {t("buyer.detail.summary")}
        </h2>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Fact label={t("buyer.detail.farmer")}>
            <span className="block">{farmerFull || "—"}</span>
            {order.farmer?.phone && (
              <a href={telHref(order.farmer.phone)} className="mt-1 inline-flex min-h-12 items-center gap-2 font-normal text-primary underline-offset-4 hover:underline">
                <IconPhone aria-hidden="true" className="size-5" />
                {t("buyer.detail.callFarmer", { farmer })} · {displayPhone(order.farmer.phone)}
              </a>
            )}
          </Fact>
          <Fact label={t("buyer.detail.total")}>
            <Money amount={order.totalAmount} size="lg" />
          </Fact>
          <Fact label={t("buyer.detail.quantity")}>{f.kg(order.quantity)}</Fact>
          <Fact label={t("buyer.detail.price")}>{f.pricePerKg(order.pricePerKg)}</Fact>
          <Fact label={t("buyer.detail.fulfilment")}>{delivery ? t("buyer.fulfilment.request_transport") : t("buyer.fulfilment.self_pickup")}</Fact>
          {centrePlace && (
            <Fact label={centre ? t("buyer.detail.centre") : t("buyer.detail.produceAt")}>
              <span className="block">{centrePlace}</span>
            </Fact>
          )}
          {delivery && order.deliveryAddress && (
            <Fact label={t("buyer.detail.deliverTo")}>{[order.deliveryAddress, order.deliveryCounty].filter(Boolean).join(", ")}</Fact>
          )}
          {delivery && transport && (
            <Fact label={t("buyer.detail.transport")}>
              <span className="block">
                {personName(transport.provider) || transport.driverName
                  ? t(stage === "delivered" || stage === "done" ? "buyer.track.deliveredBy" : "buyer.track.driverAccepted", {
                      name: personName(transport.provider) || transport.driverName || "",
                    })
                  : t("buyer.track.noDriverYet")}
              </span>
              <span className="block font-normal">
                {transport.agreedCost != null && Number(transport.agreedCost) > 0
                  ? t("buyer.track.transportCost", { amount: f.money(transport.agreedCost) })
                  : t("buyer.track.transportCostOpen")}
              </span>
            </Fact>
          )}
          <Fact label={t("buyer.detail.placed")}>{f.dateTime(order.placedAt ?? order.createdAt)}</Fact>
        </dl>
      </section>

      <section aria-labelledby="order-history" className="mb-4 rounded-xl border border-border bg-card p-4">
        <h2 id="order-history" className="mb-3 text-lg font-bold">
          {t("buyer.detail.history")}
        </h2>
        {history.length === 0 ? (
          <p className="text-base text-muted-foreground">{t("buyer.detail.historyEmpty")}</p>
        ) : (
          <ol className="flex flex-col gap-3">
            {history.map((h, i) => (
              <li key={`${h.status}-${h.timestamp}-${i}`} className="flex flex-col gap-0.5 border-b border-border pb-3 last:border-0 last:pb-0">
                <span className="text-base font-semibold">{historyLabel(h.status)}</span>
                <span className="text-sm text-muted-foreground">{f.dateTime(h.timestamp)}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {secondary && !primary && <div className="mb-4 flex flex-col gap-2 md:hidden">{secondary}</div>}
      {primary && (
        <div className="sticky bottom-[var(--shell-bottom-offset,0px)] z-30 -mx-4 flex flex-col gap-2 border-t border-border bg-card p-4 md:hidden">
          {primary}
          {secondary}
        </div>
      )}

      {stage === "payNow" && (
        <PaySheet
          order={order}
          open={sheet === "pay"}
          onOpenChange={(o) => setSheet(o ? "pay" : null)}
          onPaid={() => {
            setSheet(null);
            load();
          }}
        />
      )}
      {(stage === "waitingAccept" || stage === "payNow") && (
        <CancelSheet order={order} open={sheet === "cancel"} onOpenChange={(o) => setSheet(o ? "cancel" : null)} onDone={load} />
      )}
      {(stage === "readyToCollect" || stage === "collected" || stage === "onTheWay" || stage === "delivered") && (
        <ConfirmReceivedSheet
          order={order}
          kind={sheet === "receive" ? "receive" : "collect"}
          open={sheet === "collect" || sheet === "receive"}
          onOpenChange={(o) => !o && setSheet(null)}
          onConfirm={() => complete(sheet === "receive" ? "receive" : "collect")}
          onReported={load}
        />
      )}
      <RateSheet
        order={order}
        farmer={farmer}
        open={sheet === "rate"}
        onOpenChange={(o) => setSheet(o ? "rate" : null)}
        onDone={(r) => setMyRating(r)}
      />
    </div>
  );
}

export default BuyerOrderDetails;

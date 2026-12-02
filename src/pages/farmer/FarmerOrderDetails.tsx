/**
 * Farmer order detail: the summary first (produce, grade, kg × price = total,
 * buyer with a call link, place), "what happens next", the buyer's payment claim
 * (the money moment), the 4-step progress, and the action in a sticky bottom bar.
 */
import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { IconAlertTriangle, IconBuildingWarehouse, IconCheck, IconCircleCheck, IconLoader2, IconPhone, IconTruck } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { PageSkeleton } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { Money } from "@/components/ui/money";
import { Sheet } from "@/components/ui/sheet";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { useFormat, useT, type TranslationKey } from "@/i18n";
import { PATHS } from "@/lib/navigation";
import { telHref } from "@/lib/config";
import { farmerOrderGroup, normalizeStatus } from "@/lib/status";
import { showError, showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { isApiError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { acceptOrder, declineOrder, escrowIdOf, getFarmerOrder, personName, type FarmerOrder } from "@/services/farmerService";
import { actionError, useGradeText, useLoad, useVarietyLabel, markFarmerActionDone } from "@/components/farmer/farmer-utils";
import { OrderProgress } from "@/components/farmer/OrderProgress";
import { PaymentClaimText } from "@/components/farmer/PaymentClaim";
import { usePaymentClaim } from "@/components/farmer/usePaymentClaim";
import { MpesaConfirmSheet } from "@/components/farmer/MpesaConfirm";
import { mpesaConfirmed } from "@/components/farmer/mpesa";
import { useAuth } from "@/contexts/AuthContext";
import { HowDoI } from "@/help/HowDoI";
import "@/i18n/ns/farmer";

const DECLINE_REASONS = ["noProduce", "price", "time", "otherReason"] as const;
type DeclineReason = (typeof DECLINE_REASONS)[number];

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-3 first:pt-0 last:pb-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-base">{children}</dd>
    </div>
  );
}

function DeclineSheet({
  order,
  open,
  onOpenChange,
  onDone,
}: {
  order: FarmerOrder;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onDone: () => void;
}) {
  const t = useT();
  const [reason, setReason] = useState<DeclineReason | null>(null);
  const [more, setMore] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const buyer = personName(order.buyer) || t("farmer.common.someone");

  const submit = async () => {
    if (!reason) {
      setError(t("farmer.order.declinePick"));
      return;
    }
    setBusy(true);
    try {
      const words = t(`farmer.order.declineReasons.${reason}`);
      await declineOrder(order, more.trim() ? `${words}: ${more.trim()}` : words);
      onOpenChange(false);
      showSuccess(t("farmer.order.declined"));
      announce(t("farmer.order.declined"));
      onDone();
    } catch (e) {
      showError(actionError(t, e, "farmer.order.declineFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(o) => !busy && onOpenChange(o)} title={t("farmer.order.declineTitle")}>
      <div className="flex flex-col gap-4 p-4">
        <p className="text-base">{t("farmer.order.declineBody", { name: buyer })}</p>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-base font-semibold">{t("farmer.order.declineReasonLabel")}</legend>
          {DECLINE_REASONS.map((r) => (
            <label
              key={r}
              className={cn(
                "flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-4 py-2 text-base",
                reason === r ? "border-primary bg-brand-orange-tint" : "border-input/60 bg-card",
              )}
            >
              <input
                type="radio"
                name="decline-reason"
                value={r}
                checked={reason === r}
                onChange={() => {
                  setReason(r);
                  setError(null);
                }}
                className="size-5 accent-[var(--primary)]"
              />
              {t(`farmer.order.declineReasons.${r}`)}
            </label>
          ))}
          {error && (
            <p role="alert" className="text-sm font-semibold text-destructive">
              {error}
            </p>
          )}
        </fieldset>
        <Field>
          <FieldLabel>{t("farmer.order.declineOtherLabel")}</FieldLabel>
          <Textarea value={more} onChange={(e) => setMore(e.target.value)} rows={2} maxLength={500} />
        </Field>
        <Button variant="destructive" size="lg" className="w-full" onClick={submit} disabled={busy}>
          {busy && <IconLoader2 aria-hidden="true" className="animate-spin" />}
          {t("farmer.order.declineConfirm")}
        </Button>
        <Button variant="outline" className="w-full" onClick={() => onOpenChange(false)} disabled={busy}>
          {t("farmer.order.declineKeep")}
        </Button>
      </div>
    </Sheet>
  );
}

/** Sticky on phones (above the bottom nav), a normal block from md up. */
function ActionBar({ children }: { children: ReactNode }) {
  return (
    <div
      className="sticky z-30 -mx-4 mt-6 flex flex-col gap-2 border-t border-border bg-card px-4 py-3 shadow-[0_-4px_12px_rgba(15,23,42,0.08)] md:static md:mx-0 md:flex-row md:rounded-xl md:border md:shadow-none"
      style={{ bottom: "var(--shell-bottom-offset, 0px)" }}
    >
      {children}
    </div>
  );
}

function OrderView({ order, reload }: { order: FarmerOrder; reload: () => void }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const gradeText = useGradeText();
  const { user } = useAuth();
  const [declineOpen, setDeclineOpen] = useState(false);
  const [accepting, setAccepting] = useState(false);

  const group = farmerOrderGroup(order.status);
  const raw = normalizeStatus(order.status);
  const pay = String(order.payment?.status ?? order.paymentStatus ?? "").toUpperCase();
  const buyer = personName(order.buyer);
  const phone = order.buyer?.phone ?? null;
  const grade = order.listing?.qualityGrade;
  const claimPending = group === "PAYMENT_SECURED" && pay === "SECURED" && !!order.payment;
  const paidConfirmed = ["CONFIRMED_BY_FARMER", "RELEASED"].includes(pay);
  const canDecline = raw === "ORDER_PLACED" || (raw === "ORDER_ACCEPTED" && ["", "PENDING"].includes(pay));

  const claim = usePaymentClaim(
    {
      orderId: order.id,
      buyerName: buyer,
      amount: order.payment?.amount ?? order.totalAmount,
      method: order.payment?.method,
      code: order.payment?.transactionReference,
    },
    async () => escrowIdOf(order) ?? escrowIdOf(await getFarmerOrder(order.id)),
    reload,
  );

  // First accept on this phone: confirm the M-Pesa number the buyer will pay (MpesaConfirm.tsx).
  const [mpesaOpen, setMpesaOpen] = useState(false);
  const askThenAccept = () => {
    if (mpesaConfirmed(user?.id)) void accept();
    else setMpesaOpen(true);
  };

  const accept = async () => {
    setAccepting(true);
    try {
      await acceptOrder(order.id);
      showSuccess(t("farmer.order.accepted"));
      announce(t("farmer.order.accepted"));
      markFarmerActionDone();
      reload();
    } catch (e) {
      showError(actionError(t, e, "farmer.order.acceptFailed"));
    } finally {
      setAccepting(false);
    }
  };

  const nextKey = `farmer.order.next.${group}` as TranslationKey;
  // Produce that came from stock already at the centre (a batch) needs no delivery.
  const atCentre = !!order.listing?.batchId;
  const deliveryKey = `ofsp_delivery:${order.id}`;
  const [delivery, setDelivery] = useState<string | null>(() => {
    try {
      return localStorage.getItem(deliveryKey);
    } catch {
      return null;
    }
  });
  const chooseDelivery = (how: "self") => {
    setDelivery(how);
    try {
      localStorage.setItem(deliveryKey, how);
    } catch {
      /* private mode: the choice lasts for this visit */
    }
    announce(centre ? t("farmer.a3.deliver.selfChosen", { kg: f.kg(order.quantity), centre: centre.name }) : t("farmer.a3.deliver.selfChosenNoCentre", { kg: f.kg(order.quantity) }));
  };
  const centre = order.aggregationCenter ?? null;
  const centrePhone = centre?.managerPhone ?? null;
  const place =
    order.fulfillmentType === "request_transport" && order.deliveryAddress
      ? t("farmer.order.placeDelivery", { place: order.deliveryAddress })
      : centre
        ? centre.location && centre.location !== centre.name
          ? t("farmer.order.placeAtCentre", { centre: centre.name, place: centre.location })
          : t("farmer.order.placeAtCentreName", { centre: centre.name })
        : order.listing?.location
          ? t("farmer.order.placeFarm", { place: order.listing.location })
          : t("farmer.order.placeCentre");

  return (
    <>
      <div className="flex flex-col gap-4">
        {/* Summary first */}
        <section aria-labelledby="order-summary" className="rounded-xl border border-border bg-card p-4">
          <h2 id="order-summary" className="sr-only">
            {t("farmer.order.summary")}
          </h2>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-muted-foreground tabular-nums">{order.orderNumber}</span>
            <StatusChip kind="farmerOrder" status={order.status} />
          </div>
          <p className="text-xl font-bold">
            {variety(order.variety)}
            {grade && <span className="font-semibold text-muted-foreground"> · {gradeText(grade)}</span>}
          </p>
          <p className="mt-1 text-lg tabular-nums">
            {t("farmer.common.kgTimesPrice", { kg: f.kg(order.quantity), price: f.pricePerKg(order.pricePerKg) })}
          </p>
          <p className="mt-2 flex items-baseline justify-between gap-2 border-t border-border pt-3">
            <span className="text-base font-semibold">{t("farmer.order.total")}</span>
            <Money amount={order.totalAmount} size="xl" />
          </p>
          <dl className="mt-3 divide-y divide-border border-t border-border pt-3">
            <Row label={t("farmer.order.buyerLabel")}>
              <span className="font-semibold">{buyer || t("farmer.common.buyer")}</span>
              {phone ? (
                <Button variant="outline" className="mt-2 w-full sm:w-auto" nativeButton={false} render={<a href={telHref(phone)} />}>
                  <IconPhone aria-hidden="true" />
                  {t("farmer.common.callPerson", { name: buyer ? buyer.split(" ")[0] : phone })}
                </Button>
              ) : null}
            </Row>
            <Row label={t("farmer.order.placeLabel")}>
              {place}
              {centre && centrePhone ? (
                <Button variant="outline" className="mt-2 w-full sm:w-auto" nativeButton={false} render={<a href={telHref(centrePhone)} />}>
                  <IconPhone aria-hidden="true" />
                  {t("farmer.order.callCentre")}
                </Button>
              ) : null}
            </Row>
            <Row label={t("farmer.order.handoverLabel")}>
              {order.fulfillmentType === "request_transport"
                ? order.deliveryAddress
                  ? t("farmer.order.handoverTransport", { place: order.deliveryAddress })
                  : t("farmer.order.handoverTransportNoPlace")
                : t("farmer.order.handoverBuyerCollects")}
            </Row>
            {order.notes?.trim() && (
              <Row label={t("farmer.order.buyerNoteLabel")}>
                <span className="break-words whitespace-pre-line">{order.notes.trim()}</span>
              </Row>
            )}
            <Row label={t("farmer.order.placedLabel")}>{f.date(order.placedAt ?? order.createdAt)}</Row>
          </dl>
        </section>

        {claimPending && (
          <div className="rounded-xl border-2 border-warning bg-card p-4">
            <PaymentClaimText
              info={{
                orderId: order.id,
                buyerName: buyer,
                amount: order.payment!.amount,
                method: order.payment!.method,
                code: order.payment!.transactionReference,
              }}
            />
          </div>
        )}

        {group === "TAKE_TO_CENTRE" && (
          <section aria-labelledby="order-deliver" className={cn("flex flex-col gap-2 rounded-xl border-2 bg-card p-4", atCentre ? "border-border" : "border-warning")}>
            <h2 id="order-deliver" className="flex items-start gap-2 text-lg font-bold">
              <IconBuildingWarehouse aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-primary" />
              {atCentre
                ? t("farmer.a3.deliver.already", { centre: centre?.name ?? t("farmer.order.placeCentre") })
                : centre
                  ? t("farmer.a3.deliver.title", { centre: centre.name })
                  : t("farmer.a3.deliver.titleNoCentre")}
            </h2>
            {!atCentre && (
              <>
                <p className="text-base">
                  {delivery === "self"
                    ? centre
                      ? t("farmer.a3.deliver.selfChosen", { kg: f.kg(order.quantity), centre: centre.name })
                      : t("farmer.a3.deliver.selfChosenNoCentre", { kg: f.kg(order.quantity) })
                    : t("farmer.a3.deliver.body")}
                </p>
                {delivery === "self" && centre?.location && <p className="text-base">{t("farmer.a3.deliver.selfWhere", { place: centre.location })}</p>}
                {delivery === "self" && (
                  <Link to={PATHS.farmerPickups} className="inline-flex min-h-12 items-center self-start text-base font-semibold text-primary underline underline-offset-4">
                    {t("farmer.a3.deliver.changeMind")}
                  </Link>
                )}
              </>
            )}
          </section>
        )}

        {/* What happens next */}
        <section aria-labelledby="order-next" className="rounded-xl border border-border bg-muted/60 p-4">
          <h2 id="order-next" className="text-base font-semibold">
            {t("farmer.order.nextTitle")}
          </h2>
          <p className="mt-1 text-base">{t.has(nextKey) ? t(nextKey) : ""}</p>
          {order.cancellationReason && ["CANCELLED", "REJECTED"].includes(group) && (
            <p className="mt-1 text-base text-muted-foreground">{t("farmer.order.cancelledReason", { reason: order.cancellationReason })}</p>
          )}
        </section>

        {paidConfirmed && order.payment && (
          <div className="flex items-start gap-3 rounded-xl bg-success-tint p-4">
            <IconCircleCheck aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-success" />
            <div>
              <p className="text-base font-semibold text-success-ink">{t("farmer.order.paidDone", { amount: f.money(order.payment.amount) })}</p>
              {order.payment.transactionReference && (
                <p className="text-base">
                  {t("farmer.common.mpesaCode")}: <span className="font-semibold tabular-nums">{order.payment.transactionReference}</span>
                </p>
              )}
            </div>
          </div>
        )}

        {group === "DISPUTED" && (
          <div className="flex items-start gap-3 rounded-xl bg-destructive-tint p-4">
            <IconAlertTriangle aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-destructive" />
            <p className="text-base font-semibold text-destructive-ink">{t("status.farmerOrder.DISPUTED")}</p>
          </div>
        )}

        <section aria-labelledby="order-progress" className="rounded-xl border border-border bg-card p-4">
          <h2 id="order-progress" className="mb-3 text-base font-semibold">
            {t("farmer.order.progress")}
          </h2>
          {["CANCELLED", "REJECTED", "DISPUTED"].includes(group) ? (
            <StatusChip kind="farmerOrderShort" status={order.status} />
          ) : (
            <OrderProgress status={order.status} history={order.statusHistory} paidAt={order.payment?.farmerConfirmedAt} />
          )}
        </section>

        {canDecline && raw === "ORDER_ACCEPTED" && (
          <Button variant="destructive-outline" className="w-full md:w-auto md:self-start" onClick={() => setDeclineOpen(true)}>
            {t("farmer.order.decline")}
          </Button>
        )}
      </div>

      {raw === "ORDER_PLACED" && (
        <ActionBar>
          <Button size="lg" variant="success" className="w-full md:w-auto" onClick={askThenAccept} disabled={accepting}>
            {accepting ? <IconLoader2 aria-hidden="true" className="animate-spin" /> : <IconCheck aria-hidden="true" />}
            {t("farmer.order.accept")}
          </Button>
          <Button variant="destructive-outline" className="w-full md:w-auto" onClick={() => setDeclineOpen(true)} disabled={accepting}>
            {t("farmer.order.decline")}
          </Button>
        </ActionBar>
      )}

      {claimPending && (
        <ActionBar>
          <Button size="lg" variant="success" className="w-full md:w-auto" onClick={claim.openConfirm}>
            <IconCheck aria-hidden="true" />
            {t("farmer.payment.yesReceived", { amount: claim.amountText })}
          </Button>
          <Button variant="outline" className="w-full md:w-auto" onClick={claim.openNotReceived}>
            {t("farmer.payment.notReceived")}
          </Button>
        </ActionBar>
      )}

      {group === "TAKE_TO_CENTRE" && !atCentre && delivery !== "self" && (
        <ActionBar>
          <Button size="lg" className="w-full md:w-auto" nativeButton={false} render={<Link to={PATHS.farmerPickups} />}>
            <IconTruck aria-hidden="true" />
            {t("farmer.a3.deliver.book")}
          </Button>
          <Button variant="outline" className="w-full md:w-auto" onClick={() => chooseDelivery("self")}>
            {t("farmer.a3.deliver.self")}
          </Button>
        </ActionBar>
      )}

      <MpesaConfirmSheet
        open={mpesaOpen}
        onClose={() => setMpesaOpen(false)}
        onConfirmed={() => {
          setMpesaOpen(false);
          void accept();
        }}
      />
      {claim.sheets}
      <DeclineSheet order={order} open={declineOpen} onOpenChange={setDeclineOpen} onDone={reload} />
    </>
  );
}

export function FarmerOrderDetails() {
  const t = useT();
  const { id = "" } = useParams<{ id: string }>();
  const { data, error, loading, reload } = useLoad((signal) => getFarmerOrder(id, signal), [id]);
  const notFound = isApiError(error) && (error.status === 404 || error.status === 403 || error.status === 400);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col">
      <PageHeader
        // Short enough for the phone top bar ("Order …005"); the full number is on the summary card.
        title={data?.orderNumber ? t("farmer.a3.orderTitle", { ref: data.orderNumber.slice(-3) }) : t("farmer.orders.title")}
        back={{ to: PATHS.farmerOrders, label: t("farmer.order.back") }}
      />
      <HowDoI guides={["answer-order", "confirm-payment", "order-progress"]} />
      {data ? (
        <OrderView order={data} reload={reload} />
      ) : notFound ? (
        <EmptyState title={t("farmer.order.notFoundTitle")} description={t("farmer.order.notFoundBody")} offlineAware={false} />
      ) : error ? (
        <ErrorState error={error} message={t("farmer.common.loadFailed")} onRetry={reload} />
      ) : (
        loading && <PageSkeleton />
      )}
    </div>
  );
}

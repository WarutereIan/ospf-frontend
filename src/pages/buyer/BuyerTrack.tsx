import { useEffect, useMemo, useState } from "react";
import { useLoad } from "@/hooks/useLoad";
import { Link } from "react-router-dom";
import { IconBuildingWarehouse, IconCalendar, IconCash, IconPhone, IconTruckDelivery } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { buttonVariants } from "@/components/ui/button";
import { useFormat, useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { telHref } from "@/lib/config";
import { PATHS } from "@/lib/navigation";
import {
  getCentres,
  getOrders,
  getTransportRequests,
  personName,
  type Centre,
  type Order,
  type TransportRequest,
} from "@/services/buyerService";
import { buyerStage, displayPhone, isDelivery, isTrackable, orderPath, type BuyerStage } from "./shared/stage";
import { StageChip, useBuyerLabels } from "./shared/ui";
import "@/i18n/ns/buyer";

interface TrackItem {
  order: Order;
  stage: BuyerStage;
  transport?: TransportRequest;
}

const STAGE_ORDER: BuyerStage[] = ["delivered", "collected", "readyToCollect", "onTheWay", "releasing", "preparing"];

/**
 * Track: collection and deliveries in one list, with honest states — only paid
 * orders that are being prepared, ready at the centre or on the way.
 */
export function BuyerTrack() {
  const t = useT();
  const { data, error, loading, reload: load } = useLoad(() => Promise.all([getOrders(), getTransportRequests().catch(() => [] as TransportRequest[])]), []);
  const { items, notYetPaid } = useMemo(() => {
    const [orders, transports] = data ?? [[], []];
    const byOrder = new Map<string, TransportRequest>();
    for (const tr of transports) {
      if (!tr.orderId || tr.status === "CANCELLED") continue;
      if (tr.type !== "ORDER_DELIVERY" && tr.type !== "PRODUCE_DELIVERY") continue;
      byOrder.set(tr.orderId, tr);
    }
    const all: TrackItem[] = orders.map((order) => ({ order, stage: buyerStage(order), transport: byOrder.get(order.id) }));
    return {
      notYetPaid: all.filter((x) => x.stage === "waitingAccept" || x.stage === "payNow" || x.stage === "paidWaiting").length,
      items: all.filter((x) => isTrackable(x.stage)).sort((a, b) => STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage)),
    };
  }, [data]);
  const [centres, setCentres] = useState<Map<string, Centre>>(new Map());

  // Orders carry their collection centre; only an older API (no `aggregationCenter`) needs the list.
  const needsCentres = useMemo(() => items.some((x) => !isDelivery(x.order) && x.order.aggregationCenter === undefined), [items]);
  useEffect(() => {
    if (!needsCentres) return;
    let alive = true;
    getCentres().then((list) => alive && setCentres(new Map(list.map((c) => [c.id, c]))), () => undefined);
    return () => {
      alive = false;
    };
  }, [needsCentres]);

  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader title={t("buyer.track.title")} description={t("buyer.track.description")} />
      {error !== undefined ? (
        <ErrorState error={error} onRetry={load} />
      ) : loading && items.length === 0 ? (
        <SkeletonList count={2} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={IconTruckDelivery}
          title={t("buyer.track.emptyTitle")}
          description={t("buyer.track.emptyBody")}
          action={
            <Link to={PATHS.buyerOrders} className={cn(buttonVariants({ variant: "outline" }), "w-full sm:w-auto")}>
              {t("buyer.track.goOrders")}
            </Link>
          }
        />
      ) : (
        <ul aria-label={t("buyer.track.listLabel")} className="flex flex-col gap-3">
          {items.map((x) => (
            <li key={x.order.id}>
              <TrackCard
                item={x}
                centre={
                  x.order.aggregationCenter !== undefined
                    ? (x.order.aggregationCenter ?? undefined)
                    : centres.get(x.order.aggregationCenterId ?? x.order.listing?.aggregationCenterId ?? "")
                }
              />
            </li>
          ))}
        </ul>
      )}
      {!loading && error === undefined && notYetPaid > 0 && (
        <p className="mt-4 text-base text-muted-foreground">
          {t("buyer.track.notYetPaid", { count: notYetPaid })}{" "}
          <Link to={PATHS.buyerOrders} className="inline-flex min-h-12 items-center font-semibold text-primary underline underline-offset-4">
            {t("buyer.track.goOrders")}
          </Link>
        </p>
      )}
    </div>
  );
}

function TrackCard({ item, centre }: { item: TrackItem; centre?: Centre }) {
  const t = useT();
  const f = useFormat();
  const labels = useBuyerLabels();
  const { order, stage, transport } = item;
  const delivery = isDelivery(order);
  const providerName = personName(transport?.provider) || transport?.driverName || "";
  const driverPhone = transport?.driverPhone || transport?.provider?.phone || "";
  const expected = transport?.scheduledDelivery || order.estimatedDeliveryDate;
  const agreed = transport?.agreedCost != null ? Number(transport.agreedCost) : null;

  return (
    <article className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg leading-tight font-bold break-words">
          {f.kg(order.quantity)} · {labels.variety(order.variety)}
        </h2>
        <p className="text-sm text-muted-foreground">
          {order.orderNumber}
          {personName(order.farmer) && ` · ${personName(order.farmer)}`}
        </p>
      </div>
      <div>
        <StageChip stage={stage} farmerName={personName(order.farmer)} />
      </div>

      <ul className="flex flex-col gap-2 text-base">
        {delivery ? (
          <>
            {order.deliveryAddress && (
              <li className="flex items-start gap-2">
                <IconTruckDelivery aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 break-words">{t("buyer.track.deliverTo", { place: order.deliveryAddress })}</span>
              </li>
            )}
            <li className="flex items-start gap-2">
              <IconTruckDelivery aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
              <span>{providerName ? t(stage === "delivered" ? "buyer.track.deliveredBy" : "buyer.track.driverAccepted", { name: providerName }) : t("buyer.track.noDriverYet")}</span>
            </li>
            <li className="flex items-start gap-2">
              <IconCash aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
              <span>{agreed && agreed > 0 ? t("buyer.track.transportCost", { amount: f.money(agreed) }) : t("buyer.track.transportCostOpen")}</span>
            </li>
            {transport?.actualPickup && (
              <li className="flex items-start gap-2">
                <IconCalendar aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                <span>{t("buyer.track.pickedUp", { date: f.dateTime(transport.actualPickup) })}</span>
              </li>
            )}
          </>
        ) : (
          <li className="flex items-start gap-2">
            <IconBuildingWarehouse aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 break-words">{centre ? t("buyer.track.collect", { centre: centre.name }) : t("buyer.track.collectAtCentre")}</span>
          </li>
        )}
        {expected && stage !== "delivered" && (
          <li className="flex items-start gap-2">
            <IconCalendar aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
            <span>{t("buyer.track.expected", { date: f.date(expected) })}</span>
          </li>
        )}
      </ul>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Link to={orderPath(order.id)} className={cn(buttonVariants({ variant: stage === "preparing" || stage === "releasing" || stage === "onTheWay" ? "outline" : "default" }), "w-full sm:w-auto")}>
          {t("buyer.track.open")}
        </Link>
        {delivery && driverPhone && (
          <a href={telHref(driverPhone)} className={cn(buttonVariants({ variant: "outline" }), "w-full sm:w-auto")}>
            <IconPhone aria-hidden="true" />
            {t("buyer.track.callDriver")} · {displayPhone(driverPhone)}
          </a>
        )}
      </div>
    </article>
  );
}

export default BuyerTrack;

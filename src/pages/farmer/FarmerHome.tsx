/**
 * Farmer Home ("Today") — answers "what needs me today?" from ONE request:
 * GET /farmer/home (UX_API_CONTRACT §2). One big button per item.
 */
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  IconBulb,
  IconChevronRight,
  IconClipboardCheck,
  IconClipboardList,
  IconDeviceMobile,
  IconMoodSmile,
  IconPlant2,
  IconTag,
  IconTruck,
  IconArrowBackUp,
  IconCash,
  IconArrowsExchange,
  IconChartBar,
  type Icon,
} from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonCard } from "@/components/ui/skeleton";
import { Money, Quantity } from "@/components/ui/money";
import { useAuth } from "@/contexts/AuthContext";
import { useFormat, useT } from "@/i18n";
import { PATHS } from "@/lib/navigation";
import { setNavBadge } from "@/lib/nav-badges";
import { cn } from "@/lib/utils";
import { dismissPriceCheck, getFarmerHome, getFarmerOrder, escrowIdOf, type FarmerHomeData, type NeedsAction } from "@/services/farmerService";
import { getNegotiations, type Negotiation } from "@/services/negotiationService";
import { personName } from "@/services/farmerService";
import { ChangePriceSheet } from "@/components/farmer/MyProduce";
import { actionError } from "@/components/farmer/farmer-utils";
import { showError, showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { useLoad, useVarietyLabel, nairobiDate, returnedReasonText } from "@/components/farmer/farmer-utils";
import { PaymentClaimCard } from "@/components/farmer/PaymentClaim";
import { MpesaNumberSheet } from "@/components/farmer/MpesaNumberSheet";
import { FarmerPushCard } from "@/components/farmer/FarmerPushCard";
import "@/i18n/ns/farmer";

const orderPath = (id: string) => `${PATHS.farmerOrders}/${encodeURIComponent(id)}`;

/** A card for one thing that needs the farmer: icon, title, one sentence, one big button. */
function ActionCard({
  icon: IconCmp,
  title,
  body,
  children,
  tone = "default",
}: {
  icon: Icon;
  title: ReactNode;
  body?: ReactNode;
  children: ReactNode;
  tone?: "default" | "warning";
}) {
  return (
    <div className={cn("flex flex-col gap-3 rounded-xl bg-card p-4", tone === "warning" ? "border-2 border-warning" : "border border-border")}>
      <div className="flex items-start gap-3">
        <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-full", tone === "warning" ? "bg-warning-tint" : "bg-brand-orange-tint")}>
          <IconCmp aria-hidden="true" className={cn("size-6", tone === "warning" ? "text-warning" : "text-brand-orange")} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-lg leading-snug font-bold">{title}</h3>
          {body && <div className="mt-1 text-base text-muted-foreground">{body}</div>}
        </div>
      </div>
      {children}
    </div>
  );
}

/** Section with a heading and an optional "see all" link. */
function Section({ id, title, children, className }: { id: string; title: string; children: ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} className={cn("flex flex-col gap-3", className)}>
      <h2 id={id} className="text-xl font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function RowLink({ to, children, icon: IconCmp }: { to: string; children: ReactNode; icon?: Icon }) {
  return (
    <Link to={to} className="flex min-h-14 items-center gap-3 px-4 py-2 text-base hover:bg-accent">
      {IconCmp && <IconCmp aria-hidden="true" className="size-6 shrink-0 text-primary" />}
      <span className="min-w-0 flex-1">{children}</span>
      <IconChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
    </Link>
  );
}

type PriceCheck = Extract<NeedsAction, { type: "CHECK_PRICE" }>;

function NeedsActionCard({
  item,
  onChanged,
  onMpesa,
  onPrice,
}: {
  item: NeedsAction;
  onChanged: () => void;
  onMpesa: () => void;
  onPrice: (item: PriceCheck) => void;
}) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const [keeping, setKeeping] = useState(false);
  switch (item.type) {
    case "CONFIRM_PAYMENT":
      return (
        <PaymentClaimCard
          info={{ orderId: item.orderId, buyerName: item.buyerName, amount: item.amount, method: item.method, code: item.transactionReference }}
          resolveEscrowId={async () => escrowIdOf(await getFarmerOrder(item.orderId))}
          onDone={onChanged}
        />
      );
    case "ACCEPT_ORDER":
      return (
        <ActionCard
          icon={IconClipboardList}
          tone="warning"
          title={t("farmer.home.acceptTitle", { name: item.buyerName || t("farmer.common.buyer") })}
          body={
            <>
              <p>{t("farmer.home.acceptBody", { variety: variety(item.variety), kg: f.kg(item.quantityKg), price: f.pricePerKg(item.pricePerKg) })}</p>
              <p className="mt-1">
                <Money amount={item.totalAmount} size="lg" label={t("farmer.order.total")} />
              </p>
            </>
          }
        >
          <Button size="lg" className="w-full" nativeButton={false} render={<Link to={orderPath(item.orderId)} />}>
            {t("farmer.home.acceptAction")}
          </Button>
        </ActionCard>
      );
    case "SET_MPESA_NUMBER":
      return (
        <ActionCard icon={IconDeviceMobile} title={t("farmer.home.mpesaTitle")} body={t("farmer.home.mpesaBody")}>
          <Button size="lg" className="w-full" onClick={onMpesa}>
            {t("farmer.home.mpesaAction")}
          </Button>
        </ActionCard>
      );
    case "LISTING_RETURNED":
      return (
        <ActionCard
          icon={IconArrowBackUp}
          title={t("farmer.home.returnedTitle", { variety: variety(item.variety) })}
          body={
            returnedReasonText(t, item.reasons, item.comment)
              ? t("farmer.sell.returnedReason", { reason: returnedReasonText(t, item.reasons, item.comment) })
              : t("farmer.home.returnedBody")
          }
        >
          <Button size="lg" variant="outline" className="w-full" nativeButton={false} render={<Link to={`${PATHS.farmerSell}#my-produce`} />}>
            {t("farmer.home.returnedAction")}
          </Button>
        </ActionCard>
      );
    case "CHECK_PRICE":
      return (
        <ActionCard
          icon={IconCash}
          title={item.variety ? t("farmer.home.checkPriceTitleVariety", { variety: variety(item.variety) }) : t("farmer.home.checkPriceTitle")}
          body={
            <>
              {item.kg ? <p>{t("farmer.produce.what", { kg: f.kg(item.kg), variety: variety(item.variety ?? "") })}</p> : null}
              <p>
                {item.pricePerKg != null && item.marketAvgPricePerKg != null
                  ? t("farmer.home.checkPriceBody", { yours: f.pricePerKg(item.pricePerKg), average: f.pricePerKg(item.marketAvgPricePerKg) })
                  : item.pricePerKg != null
                    ? t("farmer.homeMore.listedAt", { price: f.pricePerKg(item.pricePerKg) })
                    : t("farmer.home.checkPriceBodyPlain")}
              </p>
            </>
          }
        >
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button size="lg" className="w-full sm:flex-1" onClick={() => onPrice(item)}>
              {t("farmer.home.checkPriceAction")}
            </Button>
            {item.notificationId && (
              <Button
                size="lg"
                variant="outline"
                className="w-full sm:flex-1"
                disabled={keeping}
                onClick={async () => {
                  setKeeping(true);
                  try {
                    await dismissPriceCheck(item.notificationId!);
                    showSuccess(t("farmer.homeMore.priceKept"));
                    announce(t("farmer.homeMore.priceKept"));
                    onChanged();
                  } catch (e) {
                    showError(actionError(t, e, "farmer.homeMore.keepFailed"));
                  } finally {
                    setKeeping(false);
                  }
                }}
              >
                {t("farmer.homeMore.keepPrice")}
              </Button>
            )}
          </div>
        </ActionCard>
      );
    default:
      return null;
  }
}

/** A buyer's price offer waiting for the farmer's answer. */
function OfferCard({ offer }: { offer: Negotiation }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  return (
    <ActionCard
      icon={IconArrowsExchange}
      tone="warning"
      title={t("farmer.homeMore.offerTitle", { name: personName(offer.buyer) || t("farmer.common.buyer") })}
      body={t("farmer.homeMore.offerBody", {
        kg: f.kg(offer.quantityKg),
        variety: variety(offer.listing?.variety ?? ""),
        price: f.pricePerKg(offer.pricePerKg),
        yours: f.pricePerKg(offer.listing?.pricePerKg ?? offer.originalPricePerKg),
      })}
    >
      <Button size="lg" className="w-full" nativeButton={false} render={<Link to={`${PATHS.farmerOffers}/${encodeURIComponent(offer.id)}`} />}>
        {t("farmer.homeMore.offerAction")}
      </Button>
    </ActionCard>
  );
}

function HomeContent({ data, reload, isLead, offers }: { data: FarmerHomeData; reload: () => void; isLead: boolean; offers: Negotiation[] }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const [mpesaOpen, setMpesaOpen] = useState(false);
  const [priceItem, setPriceItem] = useState<PriceCheck | null>(null);
  const pending = data.pendingApprovals ?? 0;
  const actions = data.needsAction ?? [];
  const nothing = actions.length === 0 && offers.length === 0 && !(isLead && pending > 0);

  return (
    <div className="flex flex-col gap-8">
      <Section id="home-needs" title={t("farmer.home.needsYou")}>
        <ul className="flex flex-col gap-3">
          {isLead && pending > 0 && (
            <li>
              <ActionCard icon={IconClipboardCheck} tone="warning" title={t("farmer.home.approvalsTitle", { count: pending })} body={t("farmer.home.approvalsBody")}>
                <Button size="lg" className="w-full" nativeButton={false} render={<Link to={PATHS.leadApprovals} />}>
                  {t("farmer.home.approvalsAction")}
                </Button>
              </ActionCard>
            </li>
          )}
          {actions.map((item, i) => (
            <li key={"orderId" in item ? `${item.type}-${item.orderId}` : "listingId" in item ? `${item.type}-${item.listingId}` : `${item.type}-${i}`}>
              <NeedsActionCard item={item} onChanged={reload} onMpesa={() => setMpesaOpen(true)} onPrice={setPriceItem} />
            </li>
          ))}
          {offers.map((o) => (
            <li key={`offer-${o.id}`}>
              <OfferCard offer={o} />
            </li>
          ))}
        </ul>
        {nothing && (
          <div className="flex items-start gap-3 rounded-xl border border-border bg-success-tint p-4">
            <IconMoodSmile aria-hidden="true" className="size-7 shrink-0 text-success" />
            <div>
              <p className="text-lg font-bold text-success-ink">{t("farmer.home.allDoneTitle")}</p>
              <p className="text-base text-foreground">{t("farmer.home.allDoneBody")}</p>
            </div>
          </div>
        )}
      </Section>

      <FarmerPushCard />

      {data.waitingForBuyer.length > 0 && (
        <Section id="home-waiting" title={t("farmer.home.waitingTitle")}>
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {data.waitingForBuyer.map((w) => (
              <li key={w.orderId}>
                <RowLink to={orderPath(w.orderId)}>
                  <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <span className="min-w-0">
                      <span className="block font-semibold">{w.buyerName || t("farmer.common.buyer")}</span>
                      <span className="block text-sm text-muted-foreground wrap-anywhere">{w.orderNumber}</span>
                    </span>
                    <Money amount={w.amount} size="sm" className="shrink-0" />
                  </span>
                </RowLink>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section id="home-pickup" title={t("farmer.home.pickupTitle")}>
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
          {data.nextPickup ? (
            <div className="flex items-start gap-3">
              <IconTruck aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-primary" />
              <div className="min-w-0">
                <p className="text-lg font-bold">
                  {data.nextPickup.time
                    ? t("farmer.home.pickupWhen", { day: f.relativeDay(nairobiDate(data.nextPickup.date)), time: data.nextPickup.time })
                    : f.relativeDay(nairobiDate(data.nextPickup.date))}
                </p>
                <p className="text-base">{t("farmer.home.pickupPlace", { place: data.nextPickup.place })}</p>
                <p className="mt-1">
                  <Quantity kg={data.nextPickup.quantityKg} />
                </p>
              </div>
            </div>
          ) : (
            <p className="text-base text-muted-foreground">{t("farmer.home.pickupNone")}</p>
          )}
          <Button variant="outline" className="w-full" nativeButton={false} render={<Link to={PATHS.farmerPickups} />}>
            {data.nextPickup ? t("farmer.home.pickupSee") : t("farmer.home.pickupBook")}
          </Button>
        </div>
      </Section>

      <Section id="home-prices" title={t("farmer.home.pricesTitle")}>
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {data.prices.length > 0 ? (
            <ul className="divide-y divide-border">
              {data.prices.map((p) => (
                <li key={`${p.variety}-${p.grade}`} className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2">
                  <span className="min-w-0 text-base font-semibold">{t("farmer.home.priceRow", { variety: variety(p.variety), grade: p.grade })}</span>
                  <Money amount={p.avgPricePerKg} perKg size="md" className="ml-auto min-w-0 text-right wrap-anywhere" />
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-4 text-base text-muted-foreground">{t("farmer.home.pricesNone")}</p>
          )}
          {data.prices.length > 0 && <p className="border-t border-border px-4 py-2 text-sm text-muted-foreground">{t("farmer.home.pricesNote")}</p>}
        </div>
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          <li>
            <RowLink to={PATHS.farmerSell} icon={IconTag}>
              <span className="font-semibold">{t("farmer.home.requestsTitle", { count: data.buyerRequestsOpen })}</span>
              {data.buyerRequestsOpen > 0 && <span className="block text-sm text-muted-foreground">{t("farmer.home.requestsAction")}</span>}
            </RowLink>
          </li>
          <li>
            <RowLink to={PATHS.farmerSellNew} icon={IconPlant2}>
              <span className="font-semibold">{t("farmer.home.sellAction")}</span>
            </RowLink>
          </li>
        </ul>
      </Section>

      {data.latestAdvisory && (
        <Section id="home-advice" title={t("farmer.home.adviceTitle")}>
          <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
            <div className="flex items-start gap-3">
              <IconBulb aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-primary" />
              <div className="min-w-0">
                <p className="text-lg font-bold">{data.latestAdvisory.title}</p>
                <p className="text-sm text-muted-foreground">{f.date(data.latestAdvisory.createdAt)}</p>
                <p className="mt-1 line-clamp-3 text-base">{data.latestAdvisory.message}</p>
              </div>
            </div>
            <Link to={PATHS.farmerAdvice} className="inline-flex min-h-12 items-center text-base font-semibold text-primary underline underline-offset-4">
              {t("farmer.home.adviceAction")}
            </Link>
          </div>
        </Section>
      )}

      <Section id="home-month" title={t("farmer.home.monthTitle")}>
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <p className="p-4 text-lg">
            {data.month.kgSold > 0 || data.month.amountConfirmed > 0
              ? t("farmer.home.monthBody", { kg: f.kg(data.month.kgSold), amount: f.money(data.month.amountConfirmed) })
              : t("farmer.home.monthNone")}
          </p>
          <div className="border-t border-border">
            <RowLink to={PATHS.farmerSales} icon={IconChartBar}>
              <span className="font-semibold">{t("farmer.homeMore.seeSales")}</span>
            </RowLink>
          </div>
        </div>
      </Section>

      <MpesaNumberSheet open={mpesaOpen} onOpenChange={setMpesaOpen} onSaved={reload} />
      <ChangePriceSheet item={priceItem} prices={data.prices} onClose={() => setPriceItem(null)} onSaved={reload} />
    </div>
  );
}

export function FarmerHome() {
  const t = useT();
  const { user, role } = useAuth();
  const isLead = role === "lead_farmer";
  const { data, error, loading, reload } = useLoad((signal) => getFarmerHome(signal), []);
  // Buyers' price offers waiting for an answer (second, small request; ignored if it fails).
  const negotiations = useLoad((signal) => getNegotiations(user?.id, signal).catch(() => [] as Negotiation[]), [user?.id]);
  const offers = (negotiations.data ?? []).filter((n) => n.farmerId === user?.id && n.canAccept);
  const firstName = user?.name?.split(/\s+/)[0] ?? "";

  useEffect(() => {
    if (isLead && data) setNavBadge("leadApprovals", data.pendingApprovals ?? 0);
  }, [isLead, data]);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col">
      <PageHeader
        title={t("farmer.home.title")}
        description={firstName ? t("farmer.home.greeting", { name: firstName }) : undefined}
        mobileTitle="page"
      />
      {error && !data ? (
        <ErrorState error={error} message={t("farmer.common.loadFailed")} onRetry={reload} />
      ) : !data ? (
        <div className="flex flex-col gap-3" aria-busy={loading}>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <HomeContent
          data={data}
          reload={() => {
            reload();
            negotiations.reload();
          }}
          isLead={isLead}
          offers={offers}
        />
      )}
    </div>
  );
}

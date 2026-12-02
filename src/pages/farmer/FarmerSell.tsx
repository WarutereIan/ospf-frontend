/**
 * Sell: today's prices, buyer requests (make an offer) with a link to requests
 * for quotes, My produce (search, filters, actions by status; MyProduce.tsx)
 * and the big "Sell produce" button (full-screen step form, SellProduce.tsx).
 */
import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { IconChevronRight, IconFileInvoice, IconLoader2, IconPlant2 } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { Money } from "@/components/ui/money";
import { Sheet } from "@/components/ui/sheet";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { useFormat, useT } from "@/i18n";
import { PATHS } from "@/lib/navigation";
import { showError, showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import {
  getFarmerHome,
  getMyListings,
  getOpenBuyerRequests,
  makeOffer,
  personName,
  type BuyerRequest,
} from "@/services/farmerService";
import { actionError, formatCalendarDate, parsePositive, useLoad, useVarietyLabel, markFarmerActionDone } from "@/components/farmer/farmer-utils";
import { MyProduce } from "@/components/farmer/MyProduce";
import { HowDoI } from "@/help/HowDoI";
import "@/i18n/ns/farmer";

function Section({ id, title, children, action }: { id: string; title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="flex scroll-mt-20 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`${id}-title`} className="text-xl font-bold">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

// ------------------------------------------------------------------ Offer sheet

function OfferSheet({ request, onClose, onSent }: { request: BuyerRequest | null; onClose: () => void; onSent: () => void }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const [kg, setKg] = useState("");
  const [price, setPrice] = useState("");
  const [date, setDate] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (request) {
      setKg("");
      setPrice(request.pricePerUnit ? String(request.pricePerUnit) : "");
      setDate("");
      setTried(false);
    }
  }, [request]);

  if (!request) return null;
  const remaining = Math.max(0, request.quantity - (request.fulfilled ?? 0));
  const kgNum = parsePositive(kg);
  const priceNum = parsePositive(price);
  const kgError = !kgNum ? t("farmer.common.numberRequired") : remaining > 0 && kgNum > remaining ? t("farmer.offer.tooMuch", { kg: f.kg(remaining) }) : null;
  const priceError = !priceNum ? t("farmer.common.numberRequired") : null;
  const buyerName = personName(request.buyer) || t("farmer.common.buyer");

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (kgError || priceError || !kgNum || !priceNum) return;
    setBusy(true);
    try {
      await makeOffer(request.id, {
        quantity: kgNum,
        pricePerKg: priceNum,
        qualityGrade: request.qualityGrade ?? undefined,
        deliveryDate: date ? new Date(`${date}T12:00:00+03:00`).toISOString() : undefined,
      });
      showSuccess(t("farmer.offer.sent"));
      announce(t("farmer.offer.sent"));
      markFarmerActionDone();
      onSent();
      onClose();
    } catch (err) {
      showError(actionError(t, err, "farmer.offer.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onOpenChange={(o) => !o && !busy && onClose()} title={t("farmer.offer.title")}>
      <form onSubmit={send} noValidate className="flex flex-col gap-4 p-4">
        <p className="text-base">{t("farmer.offer.intro", { name: buyerName, kg: f.kg(remaining || request.quantity), variety: variety(request.variety) })}</p>
        <Field>
          <FieldLabel>{t("farmer.offer.kgLabel")}</FieldLabel>
          <Input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} />
          {tried && kgError && <FieldError>{kgError}</FieldError>}
        </Field>
        <Field>
          <FieldLabel>{t("farmer.offer.priceLabel")}</FieldLabel>
          <Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
          {request.pricePerUnit ? <FieldDescription>{t("farmer.offer.priceHint", { price: f.pricePerKg(request.pricePerUnit) })}</FieldDescription> : null}
          {tried && priceError && <FieldError>{priceError}</FieldError>}
        </Field>
        <Field>
          <FieldLabel>{t("farmer.offer.dateLabel")}</FieldLabel>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy && <IconLoader2 aria-hidden="true" className="animate-spin" />}
          {t("farmer.offer.send")}
        </Button>
      </form>
    </Sheet>
  );
}

function RequestCard({ request, myId, onOffer, highlighted }: { request: BuyerRequest; myId?: string; onOffer: () => void; highlighted?: boolean }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const remaining = Math.max(0, request.quantity - (request.fulfilled ?? 0));
  const myOffers = (request.offers ?? []).filter((o) => o.farmerId === myId);
  const mine = myOffers.find((o) => String(o.status).toUpperCase() !== "REJECTED");
  const declined = !mine ? myOffers.find((o) => String(o.status).toUpperCase() === "REJECTED") : undefined;
  const place = request.deliveryLocation || request.deliveryRegion;
  return (
    <div
      id={`request-${request.id}`}
      tabIndex={highlighted ? -1 : undefined}
      className={
        highlighted
          ? "flex scroll-mt-24 flex-col gap-3 rounded-xl border-2 border-primary bg-brand-orange-tint p-4 outline-none"
          : "flex scroll-mt-24 flex-col gap-3 rounded-xl border border-border bg-card p-4"
      }
    >
      <p className="text-lg leading-snug font-bold">
        {t("farmer.sell.requestLine", { name: personName(request.buyer) || t("farmer.common.buyer"), kg: f.kg(request.quantity), variety: variety(request.variety) })}
      </p>
      <ul className="flex flex-col gap-1 text-base">
        {request.qualityGrade && <li>{t("farmer.sell.requestGrade", { grade: request.qualityGrade })}</li>}
        {request.pricePerUnit ? (
          <li className="font-semibold">{t("farmer.sell.requestPrice", { price: f.pricePerKg(request.pricePerUnit) })}</li>
        ) : request.priceRangeMin && request.priceRangeMax ? (
          <li className="font-semibold">{t("farmer.sell.requestPriceRange", { min: f.money(request.priceRangeMin), max: f.money(request.priceRangeMax) })}</li>
        ) : null}
        {request.deadline && <li>{t("farmer.sell.requestBy", { date: formatCalendarDate(request.deadline, f.lang) })}</li>}
        {place && <li>{t("farmer.sell.requestWhere", { place })}</li>}
        {(request.additionalRequirements || request.notes) && <li className="break-words text-muted-foreground">{request.additionalRequirements || request.notes}</li>}
        {(request.fulfilled ?? 0) > 0 && <li>{t("farmer.sell.requestRemaining", { kg: f.kg(remaining) })}</li>}
      </ul>
      {declined && (
        <p className="rounded-lg bg-muted px-3 py-2 text-base">
          {t("farmer.sell.offerDeclined", { kg: f.kg(declined.quantity) })}
          {declined.rejectionReason && <span className="block text-muted-foreground">{t("farmer.order.cancelledReason", { reason: declined.rejectionReason })}</span>}
        </p>
      )}
      {mine ? (
        <p className="rounded-lg bg-success-tint px-3 py-2 text-base font-semibold text-success-ink">
          {t("farmer.sell.offered", { kg: f.kg(mine.quantity), price: f.pricePerKg(mine.pricePerKg) })}
        </p>
      ) : (
        <Button className="w-full sm:w-auto sm:self-start" onClick={onOffer}>
          {t("farmer.sell.makeOffer")}
        </Button>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ Page

export function FarmerSell() {
  const t = useT();
  const variety = useVarietyLabel();
  const { user } = useAuth();
  const { hash } = useLocation();
  // Notification links for a new buyer request open /sell?request=<id>: scroll to it and highlight it.
  const [params] = useSearchParams();
  const linkedRequest = params.get("request");
  const home = useLoad((signal) => getFarmerHome(signal), []);
  const requests = useLoad((signal) => getOpenBuyerRequests(signal), []);
  const listings = useLoad((signal) => (user?.id ? getMyListings(user.id, signal) : Promise.resolve([])), [user?.id]);
  const [offerFor, setOfferFor] = useState<BuyerRequest | null>(null);

  useEffect(() => {
    if (!linkedRequest || !requests.data) return;
    const el = document.getElementById(`request-${linkedRequest}`);
    if (el) {
      el.scrollIntoView({ block: "start" });
      el.focus({ preventScroll: true });
    }
  }, [linkedRequest, requests.data]);

  // Home's "Fix listing" links to #my-produce: scroll there once it has loaded.
  useEffect(() => {
    if (hash === "#my-produce" && listings.data) document.getElementById("my-produce")?.scrollIntoView();
  }, [hash, listings.data]);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col">
      <PageHeader title={t("farmer.sell.title")} description={t("farmer.sell.description")} />
      <HowDoI guides={["sell-produce", "ready-to-sell", "my-produce", "buyer-requests-farmer"]} />
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          <Button size="lg" className="w-full" nativeButton={false} render={<Link to={PATHS.farmerSellNew} />}>
            <IconPlant2 aria-hidden="true" />
            {t("farmer.sell.sellButton")}
          </Button>
          <p className="text-base text-muted-foreground">{t("farmer.sell.approvalNote")}</p>
          <p className="text-base text-muted-foreground">{t("farmer.sell.centreNote")}</p>
        </div>

        <Section id="sell-prices" title={t("farmer.sell.pricesTitle")}>
          {home.error && !home.data ? (
            <ErrorState error={home.error} message={t("farmer.common.loadFailed")} onRetry={home.reload} />
          ) : !home.data ? (
            <SkeletonList count={1} />
          ) : home.data.prices.length === 0 ? (
            <p className="rounded-xl border border-border bg-card p-4 text-base text-muted-foreground">{t("farmer.home.pricesNone")}</p>
          ) : (
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <ul className="divide-y divide-border">
                {home.data.prices.map((p) => (
                  <li key={`${p.variety}-${p.grade}`} className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2">
                    <span className="min-w-0 text-base font-semibold">{t("farmer.home.priceRow", { variety: variety(p.variety), grade: p.grade })}</span>
                    <Money amount={p.avgPricePerKg} perKg className="ml-auto min-w-0 text-right wrap-anywhere" />
                  </li>
                ))}
              </ul>
              <p className="border-t border-border px-4 py-2 text-sm text-muted-foreground">{t("farmer.home.pricesNote")}</p>
            </div>
          )}
        </Section>

        <Section id="sell-requests" title={t("farmer.sell.requestsTitle")}>
          <Link
            to={PATHS.farmerRfqs}
            className="flex min-h-14 items-center gap-3 rounded-xl border border-border bg-card px-4 py-2 text-base hover:bg-accent"
          >
            <IconFileInvoice aria-hidden="true" className="size-6 shrink-0 text-primary" />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{t("farmer.produce.rfqLink")}</span>
              <span className="block text-sm text-muted-foreground">{t("farmer.produce.rfqLinkHint")}</span>
            </span>
            <IconChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          </Link>
          {requests.error && !requests.data ? (
            <ErrorState error={requests.error} message={t("farmer.common.loadFailed")} onRetry={requests.reload} />
          ) : !requests.data ? (
            <SkeletonList count={1} />
          ) : requests.data.length === 0 ? (
            <EmptyState title={t("farmer.sell.requestsEmpty")} />
          ) : (
            <ul className="flex flex-col gap-3">
              {requests.data.map((r) => (
                <li key={r.id}>
                  <RequestCard request={r} myId={user?.id} onOffer={() => setOfferFor(r)} highlighted={r.id === linkedRequest} />
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section id="my-produce" title={t("farmer.sell.myProduceTitle")}>
          <MyProduce listings={listings.data} error={listings.error} reload={listings.reload} prices={home.data?.prices} />
        </Section>
      </div>

      <OfferSheet request={offerFor} onClose={() => setOfferFor(null)} onSent={requests.reload} />
    </div>
  );
}

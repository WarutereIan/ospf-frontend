/**
 * Sell: today's prices, buyer requests (make an offer), my produce (edit price)
 * and the big "Sell produce" button (full-screen step form, SellProduce.tsx).
 */
import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { IconInfoCircle, IconLoader2, IconPhoto, IconPlant2 } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { Money } from "@/components/ui/money";
import { Sheet } from "@/components/ui/sheet";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { useFormat, useT } from "@/i18n";
import { PATHS } from "@/lib/navigation";
import { normalizeStatus } from "@/lib/status";
import { showError, showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { getImageFullUrl, uploadImage } from "@/services/uploadService";
import { cn } from "@/lib/utils";
import {
  getFarmerHome,
  getMyListings,
  getOpenBuyerRequests,
  makeOffer,
  personName,
  resubmitListing,
  updateListingPrice,
  type BuyerRequest,
  type FarmerHomeData,
  type FarmerListing,
} from "@/services/farmerService";
import { actionError, averagePrice, formatCalendarDate, parsePositive, returnedReasonText, useGradeText, useLoad, useVarietyLabel, markFarmerActionDone } from "@/components/farmer/farmer-utils";
import { isUngraded } from "@/lib/grade";
import "@/i18n/ns/farmer";

type Prices = FarmerHomeData["prices"];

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

function RequestCard({ request, myId, onOffer }: { request: BuyerRequest; myId?: string; onOffer: () => void }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const remaining = Math.max(0, request.quantity - (request.fulfilled ?? 0));
  const myOffers = (request.offers ?? []).filter((o) => o.farmerId === myId);
  const mine = myOffers.find((o) => String(o.status).toUpperCase() !== "REJECTED");
  const declined = !mine ? myOffers.find((o) => String(o.status).toUpperCase() === "REJECTED") : undefined;
  const place = request.deliveryLocation || request.deliveryRegion;
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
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

// ------------------------------------------------------------------ Edit price sheet

function EditPriceSheet({
  listing,
  prices,
  onClose,
  onSaved,
}: {
  listing: FarmerListing | null;
  prices: Prices | undefined;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const gradeText = useGradeText();
  const [price, setPrice] = useState("");
  const [kg, setKg] = useState("");
  const [grade, setGrade] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (listing) {
      setPrice(String(listing.pricePerKg));
      setKg(String(listing.quantity));
      setGrade(listing.qualityGrade);
      setPhoto(null);
      setPhotoError(null);
      setTried(false);
    }
  }, [listing]);

  if (!listing) return null;
  const returned = normalizeStatus(listing.status) === "REVISION_REQUESTED";
  const avg = averagePrice(prices, listing.variety, returned ? grade : listing.qualityGrade);
  const priceNum = parsePositive(price);
  const kgNum = parsePositive(kg);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!priceNum || (returned && !kgNum)) return;
    setBusy(true);
    try {
      if (returned) {
        let photos: string[] | undefined;
        if (photo) {
          try {
            photos = [...(listing.photos ?? []), (await uploadImage(photo)).url];
          } catch {
            setPhotoError(t("farmer.sellForm.uploadFailed"));
            return;
          }
        }
        // Resubmit: the backend moves REVISION_REQUESTED back to PENDING_LEAD_APPROVAL.
        await resubmitListing(listing.id, { pricePerKg: priceNum, quantity: kgNum!, qualityGrade: grade, photos });
      } else {
        await updateListingPrice(listing.id, priceNum);
      }
      showSuccess(t("farmer.editPrice.saved"));
      announce(t("farmer.editPrice.saved"));
      markFarmerActionDone();
      onSaved();
      onClose();
    } catch (err) {
      showError(actionError(t, err, "farmer.editPrice.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onOpenChange={(o) => !o && !busy && onClose()} title={returned ? t("farmer.editPrice.fixTitle") : t("farmer.editPrice.title")}>
      <form onSubmit={save} noValidate className="flex flex-col gap-4 p-4">
        <p className="text-base">
          {t("farmer.editPrice.intro", { variety: variety(listing.variety), grade: gradeText(listing.qualityGrade), kg: f.kg(listing.availableQuantity) })}
        </p>
        <Field>
          <FieldLabel>{t("farmer.editPrice.label")}</FieldLabel>
          <Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
          <FieldDescription>{avg ? t("farmer.editPrice.hint", { price: f.pricePerKg(avg) }) : t("farmer.editPrice.noAverage")}</FieldDescription>
          {tried && !priceNum && <FieldError>{t("farmer.common.numberRequired")}</FieldError>}
        </Field>
        {returned && (
          <>
            <Field>
              <FieldLabel>{t("farmer.sellForm.kgLabel")}</FieldLabel>
              <Input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} />
              {tried && !kgNum && <FieldError>{t("farmer.common.numberRequired")}</FieldError>}
            </Field>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-base font-semibold">{t("farmer.sellForm.gradeLabel")}</legend>
              {(["UNGRADED", "A", "B", "C"] as const).map((g) => (
                <label
                  key={g}
                  className={cn(
                    "flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-4 py-2 text-base",
                    grade === g ? "border-primary bg-brand-orange-tint font-semibold" : "border-input/60 bg-card",
                  )}
                >
                  <input type="radio" name="fix-grade" checked={grade === g} onChange={() => setGrade(g)} className="size-5 accent-[var(--primary)]" />
                  {t(`farmer.sellForm.grades.${g === "UNGRADED" ? "CENTRE" : g}`)}
                </label>
              ))}
            </fieldset>
            <div className="flex flex-col gap-2">
              <label htmlFor="fix-photo" className="text-base font-semibold">
                {t("farmer.sellForm.photoLabel")}
              </label>
              <input
                id="fix-photo"
                type="file"
                accept="image/*"
                className="block w-full text-base file:mr-3 file:min-h-12 file:rounded-lg file:border file:border-input/60 file:bg-card file:px-4 file:text-base file:font-semibold"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  setPhotoError(file && file.size > 5 * 1024 * 1024 ? t("farmer.sellForm.photoTooBig") : null);
                  setPhoto(file && file.size <= 5 * 1024 * 1024 ? file : null);
                }}
              />
              {photoError && (
                <p role="alert" className="text-sm font-semibold text-destructive">
                  {photoError}
                </p>
              )}
            </div>
          </>
        )}
        <p className="flex items-start gap-2 text-base text-muted-foreground">
          <IconInfoCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-info" />
          {t("farmer.editPrice.reapproval")}
        </p>
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy && <IconLoader2 aria-hidden="true" className="animate-spin" />}
          {returned ? t("farmer.editPrice.sendAgain") : t("farmer.editPrice.save")}
        </Button>
      </form>
    </Sheet>
  );
}

function ListingCard({ listing, onEdit }: { listing: FarmerListing; onEdit: () => void }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const gradeText = useGradeText();
  const status = normalizeStatus(listing.status);
  const returned = status === "REVISION_REQUESTED";
  const editable = ["ACTIVE", "PENDING_LEAD_APPROVAL", "REVISION_REQUESTED"].includes(status);
  const photo = listing.photos?.[0];
  return (
    <div className={returned ? "flex flex-col gap-3 rounded-xl border-2 border-warning bg-card p-4" : "flex flex-col gap-3 rounded-xl border border-border bg-card p-4"}>
      <div className="flex flex-wrap items-start gap-3">
        {photo ? (
          <img src={getImageFullUrl(photo)} alt="" className="size-16 shrink-0 rounded-lg object-cover" loading="lazy" />
        ) : (
          <span className="flex size-16 shrink-0 items-center justify-center rounded-lg bg-muted">
            <IconPhoto aria-hidden="true" className="size-7 text-muted-foreground" />
          </span>
        )}
        <div className="min-w-[min(8rem,100%)] flex-1">
          <p className="text-lg font-bold break-words">
            {variety(listing.variety)}
            {!isUngraded(listing.qualityGrade) && (
              <span className="font-semibold text-muted-foreground"> · {gradeText(listing.qualityGrade)}</span>
            )}
          </p>
          <div className="mt-1 flex flex-wrap gap-2">
            <StatusChip kind="listing" status={listing.status} />
            {isUngraded(listing.qualityGrade) && <StatusChip tone="info" label={t("common.grade.ungraded")} />}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Money amount={listing.pricePerKg} perKg size="lg" />
        <span className="text-base">{t("farmer.sell.kgLeft", { left: f.kg(listing.availableQuantity), total: f.kg(listing.quantity) })}</span>
      </div>
      {listing.expectedReadyAt && <p className="text-base text-muted-foreground">{t("farmer.sell.readyOn", { date: f.date(listing.expectedReadyAt) })}</p>}
      {returned && returnedReasonText(t, listing.rejectionReasonCodes, listing.rejectionReason) && (
        <p className="rounded-lg bg-warning-tint px-3 py-2 text-base text-warning-ink">
          {t("farmer.sell.returnedReason", { reason: returnedReasonText(t, listing.rejectionReasonCodes, listing.rejectionReason) })}
        </p>
      )}
      {editable && (
        <Button variant={returned ? "default" : "outline"} className="w-full sm:w-auto sm:self-start" onClick={onEdit}>
          {returned ? t("farmer.sell.fixAndSend") : t("farmer.sell.changePrice")}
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
  const home = useLoad((signal) => getFarmerHome(signal), []);
  const requests = useLoad((signal) => getOpenBuyerRequests(signal), []);
  const listings = useLoad((signal) => (user?.id ? getMyListings(user.id, signal) : Promise.resolve([])), [user?.id]);
  const [offerFor, setOfferFor] = useState<BuyerRequest | null>(null);
  const [editing, setEditing] = useState<FarmerListing | null>(null);

  // Home's "Fix listing" links to #my-produce: scroll there once it has loaded.
  useEffect(() => {
    if (hash === "#my-produce" && listings.data) document.getElementById("my-produce")?.scrollIntoView();
  }, [hash, listings.data]);

  const sortedListings = [...(listings.data ?? [])]
    .filter((l) => !["SOLD", "INACTIVE", "EXPIRED"].includes(normalizeStatus(l.status)) || l.availableQuantity > 0)
    .sort((a, b) => {
      const order = (s: string) => (normalizeStatus(s) === "REVISION_REQUESTED" ? 0 : normalizeStatus(s) === "PENDING_LEAD_APPROVAL" ? 1 : 2);
      return order(a.status) - order(b.status) || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col">
      <PageHeader title={t("farmer.sell.title")} description={t("farmer.sell.description")} />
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
                  <RequestCard request={r} myId={user?.id} onOffer={() => setOfferFor(r)} />
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section id="my-produce" title={t("farmer.sell.myProduceTitle")}>
          {listings.error && !listings.data ? (
            <ErrorState error={listings.error} message={t("farmer.common.loadFailed")} onRetry={listings.reload} />
          ) : !listings.data ? (
            <SkeletonList count={2} />
          ) : sortedListings.length === 0 ? (
            <EmptyState
              title={t("farmer.sell.myProduceEmpty")}
              action={
                <Button className="w-full" nativeButton={false} render={<Link to={PATHS.farmerSellNew} />}>
                  {t("farmer.sell.sellButton")}
                </Button>
              }
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {sortedListings.map((l) => (
                <li key={l.id}>
                  <ListingCard listing={l} onEdit={() => setEditing(l)} />
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <OfferSheet request={offerFor} onClose={() => setOfferFor(null)} onSent={requests.reload} />
      <EditPriceSheet listing={editing} prices={home.data?.prices} onClose={() => setEditing(null)} onSaved={listings.reload} />
    </div>
  );
}

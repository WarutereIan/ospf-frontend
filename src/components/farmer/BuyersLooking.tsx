/**
 * "Buyers looking for produce" — ONE list for farmers that mixes the two kinds
 * of buyer request (product decision 2, audit round 3):
 *   - bulk requests (sourcing requests): "Send your price" opens the offer sheet here;
 *   - formal quotes (RFQs): "Send your price" opens the request with its documents
 *     and the quote sheet (`?quote=1`).
 * One verb for both, a "Has documents" tag, and `?request=<id>` deep links
 * (either kind) scroll to and highlight the card.
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { IconCalendar, IconClock, IconLoader2, IconMapPin, IconPaperclip, IconRepeat, IconTag } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { Sheet } from "@/components/ui/sheet";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useFormat, useT } from "@/i18n";
import { PATHS } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { showError, showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { focusFirstError } from "@/lib/focus-first-error";
import { getOpenBuyerRequests, makeOffer, personName, type BuyerRequest } from "@/services/farmerService";
import { getFarmerRfqs, rfqIsOpen, type Rfq } from "@/services/rfqService";
import { actionError, formatCalendarDate, markFarmerActionDone, parsePositive, useLoad, useVarietyLabel } from "@/components/farmer/farmer-utils";
import { serverErrorText } from "@/lib/server-errors";
import "@/i18n/ns/farmer";

export const farmerRfqPath = (id: string, quote = false) => `${PATHS.farmerRfqs}/${encodeURIComponent(id)}${quote ? "?quote=1" : ""}`;

/** One row of the mixed list. */
export type LookingItem =
  | { kind: "bulk"; id: string; sortAt: number; createdAt: number; request: BuyerRequest }
  | { kind: "tender"; id: string; sortAt: number; createdAt: number; rfq: Rfq };

const time = (iso?: string | null) => {
  const n = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(n) ? n : Number.MAX_SAFE_INTEGER;
};

/** Merge both kinds; `answered` = the farmer already sent a price. */
export function mergeLooking(requests: BuyerRequest[], rfqs: Rfq[], myId?: string) {
  const open: LookingItem[] = [];
  const answered: LookingItem[] = [];
  for (const r of requests) {
    const mine = (r.offers ?? []).some((o) => o.farmerId === myId);
    const item: LookingItem = { kind: "bulk", id: r.id, sortAt: time(r.deadline), createdAt: time((r as { createdAt?: string }).createdAt), request: r };
    if (mine) answered.push(item);
    else open.push(item);
  }
  for (const q of rfqs) {
    const mine = !!q.myQuote && q.myQuote.status !== "WITHDRAWN";
    const item: LookingItem = { kind: "tender", id: q.id, sortAt: time(q.closesAt ?? q.neededBy), createdAt: time(q.createdAt), rfq: q };
    if (mine) answered.push(item);
    else if (rfqIsOpen(q)) open.push(item);
  }
  open.sort((a, b) => a.sortAt - b.sortAt);
  answered.sort((a, b) => b.createdAt - a.createdAt);
  return { open, answered };
}

/** Both lists for the screen (two requests, in parallel). */
export function useBuyersLooking() {
  return useLoad(async (signal) => {
    const [requests, rfqs] = await Promise.all([
      getOpenBuyerRequests(signal),
      // RFQs are optional: an older backend or a failure must not hide the bulk requests.
      getFarmerRfqs(signal).catch(() => [] as Rfq[]),
    ]);
    return { requests, rfqs };
  }, []);
}

// ------------------------------------------------------------------ Offer sheet (bulk request)

export function OfferSheet({ request, onClose, onSent }: { request: BuyerRequest | null; onClose: () => void; onSent: () => void }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const [kg, setKg] = useState("");
  const [price, setPrice] = useState("");
  const [date, setDate] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (request) {
      setKg("");
      setPrice(request.pricePerUnit ? String(request.pricePerUnit) : "");
      setDate("");
      setTried(false);
      setFormError(null);
    }
  }, [request]);

  if (!request) return null;
  const remaining = Math.max(0, request.quantity - (request.fulfilled ?? 0));
  const kgNum = parsePositive(kg);
  const priceNum = parsePositive(price);
  const kgError = !kgNum ? t("farmer.common.numberRequired") : remaining > 0 && kgNum > remaining ? t("farmer.offer.tooMuch", { kg: f.kg(remaining) }) : null;
  const priceError = !priceNum ? t("farmer.common.numberRequired") : null;
  const buyerName = personName(request.buyer) || t("farmer.common.buyer");

  const send = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setTried(true);
    setFormError(null);
    if (kgError || priceError || !kgNum || !priceNum) {
      focusFirstError(form);
      return;
    }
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
      const msg = serverErrorText(t, err) ?? actionError(t, err, "farmer.offer.failed");
      setFormError(msg);
      showError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onOpenChange={(o) => !o && !busy && onClose()} title={t("farmer.a3.looking.sendPrice")}>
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
        <div role="alert" aria-live="assertive">
          {formError && <p className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">{formError}</p>}
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy && <IconLoader2 aria-hidden="true" className="animate-spin" />}
          {t("farmer.offer.send")}
        </Button>
      </form>
    </Sheet>
  );
}

// ------------------------------------------------------------------ Card

function Tag({ icon: IconCmp, children }: { icon: typeof IconTag; children: React.ReactNode }) {
  return (
    <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-info-tint px-3 text-sm font-semibold text-info-ink">
      <IconCmp aria-hidden="true" className="size-4 shrink-0 text-info" />
      {children}
    </span>
  );
}

function LookingCard({ item, myId, highlighted, onOffer }: { item: LookingItem; myId?: string; highlighted: boolean; onOffer: (r: BuyerRequest) => void }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const navigate = useNavigate();

  const shell = cn(
    "flex scroll-mt-24 flex-col gap-3 rounded-xl p-4 outline-none",
    highlighted ? "border-2 border-primary bg-brand-orange-tint" : "border border-border bg-card",
  );

  if (item.kind === "bulk") {
    const r = item.request;
    const remaining = Math.max(0, r.quantity - (r.fulfilled ?? 0));
    const myOffers = (r.offers ?? []).filter((o) => o.farmerId === myId);
    const mine = myOffers.find((o) => String(o.status).toUpperCase() !== "REJECTED");
    const declined = !mine ? myOffers.find((o) => String(o.status).toUpperCase() === "REJECTED") : undefined;
    const place = r.deliveryLocation || r.deliveryRegion;
    const recurring = (r as { isRecurring?: boolean }).isRecurring;
    return (
      <article id={`request-${r.id}`} tabIndex={highlighted ? -1 : undefined} className={shell} aria-labelledby={`request-${r.id}-title`}>
        <h3 id={`request-${r.id}-title`} className="text-lg leading-snug font-bold">
          {t("farmer.sell.requestLine", { name: personName(r.buyer) || t("farmer.common.buyer"), kg: f.kg(r.quantity), variety: variety(r.variety) })}
        </h3>
        {recurring && (
          <div className="flex flex-wrap gap-2">
            <Tag icon={IconRepeat}>{t("farmer.a3.looking.repeats")}</Tag>
          </div>
        )}
        <ul className="flex flex-col gap-1 text-base">
          {r.qualityGrade && <li>{t("farmer.sell.requestGrade", { grade: r.qualityGrade })}</li>}
          {r.pricePerUnit ? (
            <li className="font-semibold">{t("farmer.sell.requestPrice", { price: f.pricePerKg(r.pricePerUnit) })}</li>
          ) : r.priceRangeMin && r.priceRangeMax ? (
            <li className="font-semibold">{t("farmer.sell.requestPriceRange", { min: f.money(r.priceRangeMin), max: f.money(r.priceRangeMax) })}</li>
          ) : null}
          {r.deadline && (
            <li className="flex items-center gap-2">
              <IconCalendar aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
              {t("farmer.sell.requestBy", { date: formatCalendarDate(r.deadline, f.lang) })}
            </li>
          )}
          {place && (
            <li className="flex items-center gap-2">
              <IconMapPin aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 break-words">{place}</span>
            </li>
          )}
          {(r.additionalRequirements || r.notes) && <li className="break-words text-muted-foreground">{r.additionalRequirements || r.notes}</li>}
          {(r.fulfilled ?? 0) > 0 && <li>{t("farmer.sell.requestRemaining", { kg: f.kg(remaining) })}</li>}
        </ul>
        {declined && (
          <p className="rounded-lg bg-muted px-3 py-2 text-base">
            {t("farmer.sell.offerDeclined", { kg: f.kg(declined.quantity) })}
            {declined.rejectionReason && <span className="block text-muted-foreground">{t("farmer.order.cancelledReason", { reason: declined.rejectionReason })}</span>}
          </p>
        )}
        {mine ? (
          <p className="rounded-lg bg-success-tint px-3 py-2 text-base font-semibold text-success-ink">
            {t("farmer.a3.looking.youSent", { kg: f.kg(mine.quantity), price: f.pricePerKg(mine.pricePerKg) })}
          </p>
        ) : (
          <Button className="w-full sm:w-auto sm:self-start" onClick={() => onOffer(r)}>
            {t("farmer.a3.looking.sendPrice")}
          </Button>
        )}
      </article>
    );
  }

  const q = item.rfq;
  const open = rfqIsOpen(q);
  const mine = q.myQuote && q.myQuote.status !== "WITHDRAWN" ? q.myQuote : null;
  const docs = q.documents?.length ?? 0;
  const place = [q.deliveryPlace, q.county].filter(Boolean).join(", ");
  return (
    <article id={`request-${q.id}`} tabIndex={highlighted ? -1 : undefined} className={shell} aria-labelledby={`request-${q.id}-title`}>
      <h3 id={`request-${q.id}-title`} className="text-lg leading-snug font-bold break-words">
        {t("farmer.rfq.wants", { name: personName(q.buyer) || t("farmer.common.buyer"), kg: f.kg(q.quantityKg), variety: variety(q.variety) })}
      </h3>
      {(docs > 0 || q.isRecurring || mine) && (
        <div className="flex flex-wrap gap-2">
          {docs > 0 && <Tag icon={IconPaperclip}>{t("farmer.a3.looking.hasDocs")}</Tag>}
          {q.isRecurring && <Tag icon={IconRepeat}>{t("farmer.a3.looking.repeats")}</Tag>}
          {mine && <StatusChip kind="quote" status={mine.status} />}
        </div>
      )}
      <ul className="flex flex-col gap-1 text-base">
        {q.qualityGrade && <li>{t("farmer.sell.requestGrade", { grade: q.qualityGrade })}</li>}
        {q.targetPricePerKg ? <li className="font-semibold">{t("farmer.sell.requestPrice", { price: f.pricePerKg(q.targetPricePerKg) })}</li> : null}
        {q.closesAt && (
          <li className="flex items-center gap-2">
            <IconClock aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            {open
              ? t("farmer.a3.looking.answerBy", { date: f.date(q.closesAt) })
              : Date.parse(q.closesAt) > Date.now()
                ? t("farmer.a3.looking.closedEarly")
                : t("farmer.a3.looking.closedOn", { date: f.date(q.closesAt) })}
          </li>
        )}
        {q.neededBy && (
          <li className="flex items-center gap-2">
            <IconCalendar aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            {t("farmer.rfq.neededBy", { date: f.date(q.neededBy) })}
          </li>
        )}
        {place && (
          <li className="flex items-center gap-2">
            <IconMapPin aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 break-words">{place}</span>
          </li>
        )}
      </ul>
      {mine ? (
        <>
          <p className="rounded-lg bg-success-tint px-3 py-2 text-base font-semibold text-success-ink">
            {t("farmer.a3.looking.youSent", { kg: f.kg(mine.quantityKg), price: f.pricePerKg(mine.pricePerKg) })}
          </p>
          <Link to={farmerRfqPath(q.id)} className="inline-flex min-h-12 items-center self-start text-base font-semibold text-primary underline underline-offset-4">
            {t("farmer.a3.looking.seeDetails")}
          </Link>
        </>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Button className="w-full sm:w-auto" onClick={() => navigate(farmerRfqPath(q.id, true))}>
            {t("farmer.a3.looking.sendPrice")}
          </Button>
          <Link to={farmerRfqPath(q.id)} className="inline-flex min-h-12 items-center justify-center text-base font-semibold text-primary underline underline-offset-4">
            {docs > 0 ? t("farmer.a3.looking.readDocs") : t("farmer.a3.looking.seeDetails")}
          </Link>
        </div>
      )}
    </article>
  );
}

// ------------------------------------------------------------------ List

type Tab = "open" | "answered";

export function BuyersLooking({ myId }: { myId?: string }) {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const linked = params.get("request");
  const tab: Tab = params.get("requests") === "answered" ? "answered" : "open";
  const { data, error, reload } = useBuyersLooking();
  const [offerFor, setOfferFor] = useState<BuyerRequest | null>(null);
  const lists = useMemo(() => (data ? mergeLooking(data.requests, data.rfqs, myId) : null), [data, myId]);
  // A linked request the farmer already answered lives in the second tab.
  const linkedTab: Tab | null = lists && linked ? (lists.answered.some((i) => i.id === linked) ? "answered" : "open") : null;
  const shown: Tab = linkedTab ?? tab;
  const items = lists ? lists[shown] : [];

  useEffect(() => {
    if (!linked || !lists) return;
    const el = document.getElementById(`request-${linked}`);
    if (el) {
      el.scrollIntoView({ block: "start" });
      el.focus({ preventScroll: true });
    }
  }, [linked, lists]);

  const choose = (k: Tab) => {
    const next = new URLSearchParams(params);
    next.delete("request");
    if (k === "open") next.delete("requests");
    else next.set("requests", k);
    setParams(next, { replace: true });
  };

  return (
    <>
      <div role="group" aria-label={t("farmer.a3.looking.tabsLabel")} className="flex flex-wrap gap-2">
        {(["open", "answered"] as const).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={k === shown}
            onClick={() => choose(k)}
            className={cn(
              "min-h-12 rounded-full border px-4 text-base font-semibold",
              k === shown ? "border-primary bg-primary text-primary-foreground" : "border-input/60 bg-card hover:bg-accent",
            )}
          >
            {t(`farmer.a3.looking.tabs.${k}`)}
            {lists && <span className={cn("ml-1.5 tabular-nums", k === shown ? "" : "text-muted-foreground")}>{lists[k].length}</span>}
          </button>
        ))}
      </div>
      {error && !data ? (
        <ErrorState error={error} message={t("farmer.common.loadFailed")} onRetry={reload} />
      ) : !lists ? (
        <SkeletonList count={1} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={IconTag}
          title={shown === "open" ? t("farmer.a3.looking.emptyOpen") : t("farmer.a3.looking.emptyAnswered")}
          description={shown === "open" ? t("farmer.rfq.emptyOpenBody") : undefined}
        />
      ) : (
        <ul aria-label={t(`farmer.a3.looking.tabs.${shown}`)} className="flex flex-col gap-3">
          {items.map((item) => (
            <li key={`${item.kind}-${item.id}`}>
              <LookingCard item={item} myId={myId} highlighted={item.id === linked} onOffer={setOfferFor} />
            </li>
          ))}
        </ul>
      )}
      <OfferSheet request={offerFor} onClose={() => setOfferFor(null)} onSent={reload} />
    </>
  );
}

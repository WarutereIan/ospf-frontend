/**
 * "My produce" on Sell: search, status filter chips, a one-line summary, and
 * each listing's actions by status — change details, fix and send again, stop
 * selling, put back on sale, delete (each with a confirm). Also the price
 * sheet that Home's "Check your price" card opens.
 */
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { IconInfoCircle, IconLoader2, IconPhoto, IconSearch } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { Money } from "@/components/ui/money";
import { Sheet } from "@/components/ui/sheet";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api-client";
import { useFormat, useT } from "@/i18n";
import { PATHS } from "@/lib/navigation";
import { nairobiToday } from "@/lib/format";
import { normalizeStatus } from "@/lib/status";
import { showError, showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { cn } from "@/lib/utils";
import { isUngraded } from "@/lib/grade";
import { getImageFullUrl, uploadImage } from "@/services/uploadService";
import {
  deleteListing,
  relistListing,
  resubmitListing,
  updateListing,
  updateListingPrice,
  withdrawListing,
  type FarmerHomeData,
  type FarmerListing,
} from "@/services/farmerService";
import { actionError, averagePrice, markFarmerActionDone, nairobiDate, parsePositive, returnedReasonText, useGradeText, useVarietyLabel } from "./farmer-utils";
import { StockSaleActions, type StockSale } from "./ConfirmSale";
import "@/i18n/ns/farmer";

type Prices = FarmerHomeData["prices"];
type Filter = "all" | "onSale" | "waiting" | "atCentre" | "stopped" | "sold";
const FILTERS: Filter[] = ["all", "onSale", "waiting", "atCentre", "stopped", "sold"];

const statusOf = (l: FarmerListing) => normalizeStatus(l.status);
const isSold = (l: FarmerListing) => ["SOLD", "EXPIRED"].includes(statusOf(l)) || (statusOf(l) === "ACTIVE" && l.availableQuantity <= 0);
function inFilter(l: FarmerListing, f: Filter): boolean {
  const s = statusOf(l);
  switch (f) {
    case "onSale":
      return s === "ACTIVE" && l.availableQuantity > 0;
    case "waiting":
      return s === "AWAITING_FARMER" || s === "PENDING_LEAD_APPROVAL" || s === "REVISION_REQUESTED";
    case "atCentre":
      return !!l.batchId && !isSold(l);
    case "stopped":
      return s === "INACTIVE";
    case "sold":
      return isSold(l);
    default:
      return true;
  }
}

type Action = "edit" | "stop" | "relist" | "delete";

export function MyProduce({
  listings,
  error,
  reload,
  prices,
  highlightId,
}: {
  listings: FarmerListing[] | undefined;
  error: unknown;
  reload: () => void;
  prices: Prices | undefined;
  /** `?confirm=<listingId>` from the stock-in SMS / notification: scroll to and highlight it. */
  highlightId?: string | null;
}) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const [query, setQuery] = useState("");
  const [chosenFilter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<FarmerListing | null>(null);
  const [confirm, setConfirm] = useState<{ listing: FarmerListing; action: Exclude<Action, "edit"> } | null>(null);

  const all = useMemo(
    () =>
      [...(listings ?? [])].sort((a, b) => {
        const order = (s: string) => (s === "AWAITING_FARMER" ? -1 : s === "REVISION_REQUESTED" ? 0 : s === "PENDING_LEAD_APPROVAL" ? 1 : s === "ACTIVE" ? 2 : 3);
        return order(statusOf(a)) - order(statusOf(b)) || Date.parse(b.createdAt) - Date.parse(a.createdAt);
      }),
    [listings],
  );
  const onSale = all.filter((l) => inFilter(l, "onSale"));
  const kgOnSale = onSale.reduce((s, l) => s + l.availableQuantity, 0);
  const avg = kgOnSale > 0 ? Math.round((onSale.reduce((s, l) => s + l.pricePerKg * l.availableQuantity, 0) / kgOnSale) * 100) / 100 : 0;
  const counts = Object.fromEntries(FILTERS.map((k) => [k, all.filter((l) => inFilter(l, k)).length])) as Record<Filter, number>;
  // A filter that no longer matches anything (after stop / put back on sale) falls back to "All".
  const filter: Filter = counts[chosenFilter] > 0 ? chosenFilter : "all";
  const q = query.trim().toLowerCase();
  const shown = all.filter(
    (l) =>
      inFilter(l, filter) &&
      (!q ||
        [variety(l.variety), l.variety, l.batchId, l.location, l.aggregationCenter?.name, l.description]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q))),
  );

  if (error && !listings) return <ErrorState error={error} message={t("farmer.common.loadFailed")} onRetry={reload} />;
  if (!listings) return <SkeletonList count={2} />;
  if (all.length === 0) {
    return (
      <EmptyState
        title={t("farmer.sell.myProduceEmpty")}
        action={
          <Button className="w-full" nativeButton={false} render={<Link to={PATHS.farmerSellNew} />}>
            {t("farmer.sell.sellButton")}
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {kgOnSale > 0 && <p className="text-base font-semibold">{t("farmer.produce.summary", { kg: f.kg(kgOnSale), price: f.pricePerKg(avg) })}</p>}
      <div className="relative">
        <label htmlFor="produce-search" className="sr-only">
          {t("farmer.produce.searchLabel")}
        </label>
        <IconSearch aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input id="produce-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("farmer.produce.searchPlaceholder")} className="pl-10" />
      </div>
      <div role="group" aria-label={t("farmer.produce.filterLabel")} className="flex flex-wrap gap-2">
        {FILTERS.filter((k) => k === "all" || counts[k] > 0).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={k === filter}
            onClick={() => setFilter(k)}
            className={cn(
              "min-h-12 rounded-full border px-4 text-base font-semibold",
              k === filter ? "border-primary bg-primary text-primary-foreground" : "border-input/60 bg-card hover:bg-accent",
            )}
          >
            {t(`farmer.produce.filters.${k}`)}
            <span className={cn("ml-1.5 tabular-nums", k === filter ? "" : "text-muted-foreground")}>{counts[k]}</span>
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <EmptyState title={t("farmer.produce.noMatch")} offlineAware={false} />
      ) : (
        <ul className="flex flex-col gap-3" aria-label={t("farmer.sell.myProduceTitle")}>
          {shown.map((l) => (
            <li key={l.id}>
              {statusOf(l) === "AWAITING_FARMER" ? (
                <AwaitingCard listing={l} prices={prices} onDone={reload} highlighted={l.id === highlightId} />
              ) : (
                <ListingCard listing={l} onAction={(action) => (action === "edit" ? setEditing(l) : setConfirm({ listing: l, action }))} />
              )}
            </li>
          ))}
        </ul>
      )}
      {editing && <EditListingSheet listing={editing} prices={prices} onClose={() => setEditing(null)} onSaved={reload} />}
      {confirm && <ConfirmSheet {...confirm} onClose={() => setConfirm(null)} onDone={reload} />}
    </div>
  );
}

/** Stock-in produce waiting for the farmer: "Waiting for you — at <centre>", Sell at X? / Change price / Keep. */
function AwaitingCard({ listing, prices, onDone, highlighted }: { listing: FarmerListing; prices: Prices | undefined; onDone: () => void; highlighted: boolean }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const gradeText = useGradeText();
  const centre = listing.centreName ?? listing.aggregationCenter?.name ?? null;
  const suggested =
    listing.suggestedPricePerKg !== undefined
      ? listing.suggestedPricePerKg
      : listing.pricePerKg > 0
        ? listing.pricePerKg
        : averagePrice(prices, listing.variety, listing.qualityGrade);
  const photo = listing.photos?.[0];
  const sale: StockSale = {
    listingId: listing.id,
    variety: listing.variety,
    grade: listing.qualityGrade,
    kg: listing.availableQuantity || listing.quantity,
    centre,
    suggestedPricePerKg: suggested && suggested > 0 ? suggested : null,
    priceRange: listing.priceRange ?? null,
    photos: listing.photos ?? [],
  };
  return (
    <div
      id={`listing-${listing.id}`}
      tabIndex={highlighted ? -1 : undefined}
      className={cn("flex scroll-mt-24 flex-col gap-3 rounded-xl border-2 border-warning p-4 outline-none", highlighted ? "bg-brand-orange-tint" : "bg-card")}
    >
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
            {!isUngraded(listing.qualityGrade) && <span className="font-semibold text-muted-foreground"> · {gradeText(listing.qualityGrade)}</span>}
          </p>
          <div className="mt-1 flex flex-wrap gap-2">
            <StatusChip
              tone="warning"
              label={centre ? t("farmer.a3.confirm.waitingAt", { centre }) : t("farmer.a3.confirm.waitingNoCentre")}
            />
          </div>
        </div>
      </div>
      <p className="text-base">{t("farmer.sell.kgLeft", { left: f.kg(sale.kg), total: f.kg(listing.quantity) })}</p>
      {listing.harvestDate && listing.harvestDateKnown !== false && <p className="text-base text-muted-foreground">{t("farmer.produce.harvested", { date: f.date(listing.harvestDate) })}</p>}
      {sale.suggestedPricePerKg != null ? (
        <p className="text-lg font-bold">{t("farmer.a3.confirm.question", { price: f.pricePerKg(sale.suggestedPricePerKg) })}</p>
      ) : (
        <p className="text-base">{t("farmer.a3.confirm.noPrice")}</p>
      )}
      <StockSaleActions sale={sale} onDone={onDone} />
    </div>
  );
}

function ListingCard({ listing, onAction }: { listing: FarmerListing; onAction: (a: Action) => void }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const gradeText = useGradeText();
  const status = statusOf(listing);
  const returned = status === "REVISION_REQUESTED";
  const sold = isSold(listing);
  const photo = listing.photos?.[0];
  const editable = !sold && ["ACTIVE", "PENDING_LEAD_APPROVAL", "REVISION_REQUESTED", "INACTIVE"].includes(status);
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
            {!isUngraded(listing.qualityGrade) && <span className="font-semibold text-muted-foreground"> · {gradeText(listing.qualityGrade)}</span>}
          </p>
          <div className="mt-1 flex flex-wrap gap-2">
            <StatusChip kind="listing" status={sold && status === "ACTIVE" ? "SOLD" : listing.status} />
            {isUngraded(listing.qualityGrade) && <StatusChip tone="info" label={t("common.grade.ungraded")} />}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Money amount={listing.pricePerKg} perKg size="lg" />
        <span className="text-base">{t("farmer.sell.kgLeft", { left: f.kg(listing.availableQuantity), total: f.kg(listing.quantity) })}</span>
      </div>
      <ul className="flex flex-col gap-0.5 text-base text-muted-foreground">
        {listing.harvestDate && <li>{t("farmer.produce.harvested", { date: f.date(listing.harvestDate) })}</li>}
        {(listing.readyFrom ?? (!listing.harvestDate ? listing.expectedReadyAt : null)) && (
          <li>{t("farmer.sell.readyOn", { date: f.date((listing.readyFrom ?? listing.expectedReadyAt)!) })}</li>
        )}
        {listing.aggregationCenter?.name && <li>{t("farmer.produce.centre", { centre: listing.aggregationCenter.name })}</li>}
      </ul>
      {listing.description && <p className="text-base break-words">{listing.description}</p>}
      {returned && returnedReasonText(t, listing.rejectionReasonCodes, listing.rejectionReason) && (
        <p className="rounded-lg bg-warning-tint px-3 py-2 text-base text-warning-ink">
          {t("farmer.sell.returnedReason", { reason: returnedReasonText(t, listing.rejectionReasonCodes, listing.rejectionReason) })}
        </p>
      )}
      {(editable || listing.batchId) && (
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {editable && status !== "INACTIVE" && (
            <Button variant={returned ? "default" : "outline"} className="w-full sm:w-auto" onClick={() => onAction("edit")}>
              {returned ? t("farmer.sell.fixAndSend") : t("farmer.produce.edit")}
            </Button>
          )}
          {status === "INACTIVE" && (
            <Button className="w-full sm:w-auto" onClick={() => onAction("relist")}>
              {t("farmer.produce.relist")}
            </Button>
          )}
          {(status === "ACTIVE" || status === "PENDING_LEAD_APPROVAL") && !sold && (
            <Button variant="ghost" className="w-full sm:w-auto" onClick={() => onAction("stop")}>
              {t("farmer.produce.stop")}
            </Button>
          )}
          {editable && status !== "ACTIVE" && (
            <Button variant="ghost" className="w-full text-destructive sm:w-auto" onClick={() => onAction("delete")}>
              {t("farmer.produce.delete")}
            </Button>
          )}
          {listing.batchId && (
            <Link to={`/verify?q=${encodeURIComponent(listing.batchId)}`} className="inline-flex min-h-12 items-center text-base font-semibold text-primary underline underline-offset-4">
              {t("farmer.produce.whereItWent")}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

function ConfirmSheet({ listing, action, onClose, onDone }: { listing: FarmerListing; action: "stop" | "relist" | "delete"; onClose: () => void; onDone: () => void }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const what = t("farmer.produce.what", { kg: f.kg(listing.availableQuantity), variety: variety(listing.variety) });

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      if (action === "stop") await withdrawListing(listing.id);
      else if (action === "relist") await relistListing(listing.id);
      else await deleteListing(listing.id);
      const msg = t(`farmer.produce.confirm.${action}.done`);
      showSuccess(msg);
      announce(msg);
      onClose();
      onDone();
    } catch (e) {
      if (e instanceof ApiError && e.status === 404 && /cannot post/i.test(e.message)) setError(t("farmer.produce.notAvailable"));
      else if (e instanceof ApiError && e.status === 400 && action === "delete") setError(t("farmer.produce.confirm.delete.hasOrders"));
      else if (e instanceof ApiError && e.status === 400 && action === "stop") setError(t("farmer.produce.confirm.stop.hasOrder"));
      else setError(actionError(t, e, `farmer.produce.confirm.${action}.failed`));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onOpenChange={(o) => !o && !busy && onClose()} title={t(`farmer.produce.confirm.${action}.title`)}>
      <div className="flex flex-col gap-4 p-4">
        <p className="text-base font-semibold">{what}</p>
        <p className="text-base">{t(`farmer.produce.confirm.${action}.body`)}</p>
        {error && (
          <p role="alert" className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">
            {error}
          </p>
        )}
        <Button variant={action === "relist" ? "default" : "destructive"} size="lg" className="w-full" onClick={run} disabled={busy}>
          {busy && <IconLoader2 aria-hidden="true" className="animate-spin" />}
          {t(`farmer.produce.confirm.${action}.confirm`)}
        </Button>
        <Button variant="outline" className="w-full" onClick={onClose} disabled={busy}>
          {t("farmer.produce.keep")}
        </Button>
      </div>
    </Sheet>
  );
}

/**
 * Change details of a listing by status: ACTIVE / waiting → price, ready-from
 * date, description (price changes go back to the lead farmer); returned →
 * price, kg, grade, photo and send again.
 */
function EditListingSheet({ listing, prices, onClose, onSaved }: { listing: FarmerListing; prices: Prices | undefined; onClose: () => void; onSaved: () => void }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const gradeText = useGradeText();
  const returned = statusOf(listing) === "REVISION_REQUESTED";
  const [price, setPrice] = useState(String(listing.pricePerKg));
  const [kg, setKg] = useState(String(listing.quantity));
  const [grade, setGrade] = useState(listing.qualityGrade);
  const [ready, setReady] = useState((listing.readyFrom ?? "").slice(0, 10));
  const [description, setDescription] = useState(listing.description ?? "");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const today = nairobiToday();

  const avg = averagePrice(prices, listing.variety, returned ? grade : listing.qualityGrade);
  const priceNum = parsePositive(price);
  const kgNum = parsePositive(kg);
  const readyError = ready && ready < today ? t("farmer.sellForm.readyPast") : null;
  const priceChanged = priceNum !== null && Math.abs(priceNum - listing.pricePerKg) > 0.001;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!priceNum || (returned && !kgNum) || readyError) return;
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
        await resubmitListing(listing.id, { pricePerKg: priceNum, quantity: kgNum!, qualityGrade: grade, photos });
      } else {
        const fields: Parameters<typeof updateListing>[1] = {};
        if (priceChanged) fields.pricePerKg = priceNum;
        const oldReady = (listing.readyFrom ?? "").slice(0, 10);
        if (ready !== oldReady && ready) fields.readyFrom = nairobiDate(ready).toISOString();
        if (description.trim() !== (listing.description ?? "").trim()) fields.description = description.trim();
        if (Object.keys(fields).length === 0) {
          onClose();
          return;
        }
        try {
          await updateListing(listing.id, fields);
        } catch (err) {
          // Older backend without the new fields: keep the price change working.
          const unknown = err instanceof ApiError && err.status === 400 && /should not exist/i.test(`${err.message} ${JSON.stringify(err.details ?? "")}`);
          if (!unknown || !priceChanged) throw err;
          await updateListingPrice(listing.id, priceNum);
        }
      }
      const msg = returned || priceChanged ? t("farmer.editPrice.saved") : t("farmer.produce.saved");
      showSuccess(msg);
      announce(msg);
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
    <Sheet open onOpenChange={(o) => !o && !busy && onClose()} title={returned ? t("farmer.editPrice.fixTitle") : t("farmer.produce.editTitle")}>
      <form onSubmit={save} noValidate className="flex flex-col gap-4 p-4">
        <p className="text-base">{t("farmer.editPrice.intro", { variety: variety(listing.variety), grade: gradeText(listing.qualityGrade), kg: f.kg(listing.availableQuantity) })}</p>
        <Field>
          <FieldLabel>{t("farmer.editPrice.label")}</FieldLabel>
          <Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
          <FieldDescription>{avg ? t("farmer.editPrice.hint", { price: f.pricePerKg(avg) }) : t("farmer.editPrice.noAverage")}</FieldDescription>
          {tried && !priceNum && <FieldError>{t("farmer.common.numberRequired")}</FieldError>}
        </Field>
        {returned ? (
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
        ) : (
          <>
            <Field>
              <FieldLabel>{t("farmer.sellMore.readyLabel")}</FieldLabel>
              <Input type="date" min={today} value={ready} onChange={(e) => setReady(e.target.value)} />
              <FieldDescription>{t("farmer.sellMore.readyHint")}</FieldDescription>
              {tried && readyError && <FieldError>{readyError}</FieldError>}
            </Field>
            <Field>
              <FieldLabel>{t("farmer.sellMore.descriptionLabel")}</FieldLabel>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={1000} />
            </Field>
          </>
        )}
        {(returned || priceChanged) && (
          <p className="flex items-start gap-2 text-base text-muted-foreground">
            <IconInfoCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-info" />
            {t("farmer.editPrice.reapproval")}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy && <IconLoader2 aria-hidden="true" className="animate-spin" />}
          {returned ? t("farmer.editPrice.sendAgain") : t("farmer.produce.save")}
        </Button>
      </form>
    </Sheet>
  );
}

/** Home "Check your price": change the price the centre set, or keep it. */
export function ChangePriceSheet({
  item,
  prices,
  onClose,
  onSaved,
}: {
  item: { listingId: string; variety?: string | null; kg?: number | null; pricePerKg?: number | null; marketAvgPricePerKg?: number | null } | null;
  prices: Prices | undefined;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const [price, setPrice] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (item) {
      setPrice(item.pricePerKg ? String(item.pricePerKg) : "");
      setTried(false);
    }
  }, [item]);
  if (!item) return null;
  const avg = item.marketAvgPricePerKg ?? (item.variety ? averagePrice(prices, item.variety) : null);
  const priceNum = parsePositive(price);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!priceNum) return;
    setBusy(true);
    try {
      await updateListingPrice(item.listingId, priceNum);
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
    <Sheet open onOpenChange={(o) => !o && !busy && onClose()} title={t("farmer.editPrice.title")}>
      <form onSubmit={save} noValidate className="flex flex-col gap-4 p-4">
        {item.kg ? <p className="text-base">{t("farmer.produce.what", { kg: f.kg(item.kg), variety: variety(item.variety ?? "") })}</p> : null}
        <Field>
          <FieldLabel>{t("farmer.editPrice.label")}</FieldLabel>
          <Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className="text-xl" />
          <FieldDescription>{avg ? t("farmer.editPrice.hint", { price: f.pricePerKg(avg) }) : t("farmer.editPrice.noAverage")}</FieldDescription>
          {tried && !priceNum && <FieldError>{t("farmer.common.numberRequired")}</FieldError>}
        </Field>
        <p className="flex items-start gap-2 text-base text-muted-foreground">
          <IconInfoCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-info" />
          {t("farmer.editPrice.reapproval")}
        </p>
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy && <IconLoader2 aria-hidden="true" className="animate-spin" />}
          {t("farmer.editPrice.save")}
        </Button>
      </form>
    </Sheet>
  );
}

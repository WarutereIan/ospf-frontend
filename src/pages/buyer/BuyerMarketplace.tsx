import { UNGRADED, isUngraded } from "@/lib/grade";
import { StatusChip } from "@/components/ui/status-chip";
import { useEffect, useMemo, useState } from "react";
import { useLoad } from "@/hooks/useLoad";
import { nairobiToday } from "@/lib/format";
import { Link } from "react-router-dom";
import { IconAdjustmentsHorizontal, IconBuildingWarehouse, IconCalendar, IconRoute, IconScale, IconSearch, IconStarFilled, IconUser } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { Sheet } from "@/components/ui/sheet";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonCard } from "@/components/ui/skeleton";
import { Money } from "@/components/ui/money";
import { useFormat, useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { PATHS } from "@/lib/navigation";
import { getImageFullUrl } from "@/services/uploadService";
import { getCentres, getListings, personName, type Centre, type Listing, type ListingQuery } from "@/services/buyerService";
import { OrderSheet } from "./shared/OrderSheet";
import { OriginSheet } from "./shared/OriginSheet";
import { OfferPriceSheet } from "./shared/OfferPriceSheet";
import { getCounties, getSubCounties } from "@/services/locationsService";
import type { County, SubCounty } from "@/types/locations";
import { useBuyerLabels } from "./shared/ui";
import { gradeLetter } from "./shared/stage";
import "@/i18n/ns/buyer";

type Sort = "newest" | "priceLow" | "priceHigh" | "rating" | "kgHigh";
interface Filters {
  variety: string;
  grade: string;
  minPrice: string;
  maxPrice: string;
  minKg: string;
  /** County and sub-county names (the listing fields); ids only to load the sub-county list. */
  county: string;
  countyId: string;
  subCounty: string;
  sort: Sort;
}
const NO_FILTERS: Filters = { variety: "all", grade: "all", minPrice: "", maxPrice: "", minKg: "", county: "", countyId: "", subCounty: "", sort: "newest" };
const VARIETIES = ["KENYA", "KABODE", "KAKAMEGA", "SPK004", "OTHER"] as const;
const SERVER_SORT: Record<Sort, string> = { newest: "newest", priceLow: "price_asc", priceHigh: "price_desc", rating: "rating", kgHigh: "quantity" };
const SORTS: Sort[] = ["newest", "priceLow", "priceHigh", "rating", "kgHigh"];

function activeFilterCount(f: Filters): number {
  return [f.variety !== "all", f.grade !== "all", !!f.minPrice, !!f.maxPrice, !!f.minKg, !!f.county, !!f.subCounty, f.sort !== "newest"].filter(Boolean).length;
}

/** Buy: search + Filters sheet, listing cards, order sheet. Two requests: listings and centres. */
export function BuyerMarketplace() {
  const t = useT();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [centres, setCentres] = useState<Map<string, Centre>>(new Map());
  const [ordering, setOrdering] = useState<Listing | null>(null);
  const [originBatch, setOriginBatch] = useState<string | null>(null);
  const [offering, setOffering] = useState<Listing | null>(null);

  // Search waits for a pause in typing (fewer requests on slow networks).
  useEffect(() => {
    const id = window.setTimeout(() => setQuery(search.trim()), 400);
    return () => window.clearTimeout(id);
  }, [search]);

  useEffect(() => {
    let alive = true;
    getCentres().then(
      (list) => alive && setCentres(new Map(list.map((c) => [c.id, c]))),
      () => undefined, // centre names are a nice-to-have on the cards
    );
    return () => {
      alive = false;
    };
  }, []);

  const serverQuery = useMemo<ListingQuery>(() => {
    const q: ListingQuery = {};
    if (query) q.searchQuery = query;
    if (filters.variety !== "all") q.variety = filters.variety;
    if (filters.grade !== "all") q.qualityGrade = filters.grade;
    const max = Number(filters.maxPrice);
    if (filters.maxPrice && Number.isFinite(max) && max > 0) q.maxPrice = max;
    const min = Number(filters.minKg);
    if (filters.minKg && Number.isFinite(min) && min > 0) q.minQuantity = min;
    const minP = Number(filters.minPrice);
    if (filters.minPrice && Number.isFinite(minP) && minP > 0) q.minPrice = minP;
    if (filters.county) q.county = filters.county;
    if (filters.subCounty) q.subCounty = filters.subCounty;
    if (filters.sort !== "newest") q.sort = SERVER_SORT[filters.sort];
    return q;
  }, [query, filters.variety, filters.grade, filters.maxPrice, filters.minKg, filters.minPrice, filters.county, filters.subCounty, filters.sort]);

  const { data, error, loading, reload: retry } = useLoad(() => getListings(serverQuery), [serverQuery]);
  const listings = useMemo(() => data ?? [], [data]);

  const visible = useMemo(() => {
    const items = listings.filter((l) => l.availableQuantity > 0);
    const min = Number(filters.minKg);
    const max = Number(filters.maxPrice);
    const minP = Number(filters.minPrice);
    const sub = filters.subCounty.trim().toLowerCase();
    const filtered = items.filter(
      (l) =>
        (!(min > 0) || l.availableQuantity >= min) &&
        (!(max > 0) || l.pricePerKg <= max) &&
        (!(minP > 0) || l.pricePerKg >= minP) &&
        (!sub || String(l.subCounty ?? l.aggregationCenter?.subCounty ?? "").toLowerCase() === sub),
    );
    const sorted = [...filtered];
    const rating = (l: Listing) => Number(l.farmer?.profile?.rating ?? 0);
    if (filters.sort === "priceLow") sorted.sort((a, b) => a.pricePerKg - b.pricePerKg);
    else if (filters.sort === "priceHigh") sorted.sort((a, b) => b.pricePerKg - a.pricePerKg);
    else if (filters.sort === "rating") sorted.sort((a, b) => rating(b) - rating(a));
    else if (filters.sort === "kgHigh") sorted.sort((a, b) => b.availableQuantity - a.availableQuantity);
    else sorted.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return sorted;
  }, [listings, filters]);

  const count = activeFilterCount(filters);
  const filtered = count > 0 || !!query;

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader title={t("buyer.buy.title")} />

      {/* Search takes the full row on phones so its placeholder is never cut off; Filters wraps below. */}
      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative min-w-[min(17rem,100%)] flex-[999_1_0%]">
          <label htmlFor="buy-search" className="sr-only">
            {t("buyer.buy.searchLabel")}
          </label>
          <IconSearch aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="buy-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("buyer.buy.searchPlaceholder")}
            className="pl-10"
          />
        </div>
        <Button variant="outline" onClick={() => setFiltersOpen(true)} aria-haspopup="dialog" className="flex-auto sm:flex-none">
          <IconAdjustmentsHorizontal aria-hidden="true" />
          {t("buyer.buy.filtersCount", { count })}
        </Button>
      </div>

      <p className="mb-3 text-sm text-muted-foreground" aria-live="polite">
        {!loading && error === undefined ? t("buyer.buy.results", { count: visible.length }) : " "}
      </p>

      {error !== undefined ? (
        <ErrorState error={error} onRetry={retry} />
      ) : loading && listings.length === 0 ? (
        <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : visible.length === 0 ? (
        filtered ? (
          <EmptyState
            title={t("buyer.buy.emptyFilteredTitle")}
            description={t("buyer.buy.emptyFilteredBody")}
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setFilters(NO_FILTERS);
                  setSearch("");
                }}
              >
                {t("buyer.buy.filtersSheet.clear")}
              </Button>
            }
          />
        ) : (
          <EmptyState
            title={t("buyer.buy.emptyTitle")}
            description={t("buyer.buy.emptyBody")}
            action={
              <Link to={PATHS.buyerRequests} className={cn(buttonVariants(), "w-full sm:w-auto")}>
                {t("buyer.buy.postRequest")}
              </Link>
            }
          />
        )
      ) : (
        <ul aria-label={t("buyer.buy.listLabel")} className={cn("grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3", loading && "opacity-60")}>
          {visible.map((l) => (
            <li key={l.id} className="flex min-w-0">
              <ListingCard
                listing={l}
                centre={l.aggregationCenterId ? centres.get(l.aggregationCenterId) : undefined}
                onOrder={() => setOrdering(l)}
                onOffer={() => setOffering(l)}
                onOrigin={l.batchId ? () => setOriginBatch(l.batchId ?? null) : undefined}
              />
            </li>
          ))}
        </ul>
      )}

      <FiltersSheet open={filtersOpen} onOpenChange={setFiltersOpen} value={filters} onApply={setFilters} />
      <OrderSheet listing={ordering} onClose={() => setOrdering(null)} />
      <OriginSheet batchId={originBatch} onClose={() => setOriginBatch(null)} />
      <OfferPriceSheet listing={offering} onClose={() => setOffering(null)} />
    </div>
  );
}

function ListingCard({
  listing,
  centre,
  onOrder,
  onOffer,
  onOrigin,
}: {
  listing: Listing;
  centre?: Centre;
  onOrder: () => void;
  onOffer: () => void;
  onOrigin?: () => void;
}) {
  const t = useT();
  const f = useFormat();
  const labels = useBuyerLabels();
  const farmer = personName(listing.farmer);
  const variety = labels.variety(listing.variety);
  const rating = Number(listing.farmer?.profile?.rating ?? 0);
  const ratings = Number(listing.farmer?.profile?.totalRatings ?? 0);
  const photo = listing.photos?.find(Boolean);
  const grade = gradeLetter(listing.qualityGrade);
  const place = centre?.name ?? listing.aggregationCenter?.name ?? listing.location ?? listing.subCounty ?? "";
  const readyDate = listing.expectedReadyAt && listing.expectedReadyAt.slice(0, 10) > nairobiToday() ? listing.expectedReadyAt : null;
  // Stock-in listings without a recorded harvest day carry the delivery day (AUDIT3 §1): say so.
  const harvestKnown = (listing as { harvestDateKnown?: boolean }).harvestDateKnown !== false;

  return (
    <article className="flex w-full flex-col overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-wrap gap-3 p-3 pb-0">
        {photo ? (
          <img
            src={getImageFullUrl(photo)}
            alt={t("buyer.buy.photoOf", { variety, farmer })}
            loading="lazy"
            className="size-24 shrink-0 rounded-lg bg-muted object-cover"
          />
        ) : (
          <div className="flex size-24 shrink-0 flex-col items-center justify-center gap-1 rounded-lg bg-brand-orange-tint" role="img" aria-label={t("buyer.buy.noPhoto")}>
            <img src="/sweet-potato_1.svg" alt="" width={40} height={40} className="size-10 opacity-90" />
          </div>
        )}
        <div className="flex min-w-[min(8rem,100%)] flex-1 flex-col gap-1">
          <h2 className="text-lg leading-tight font-bold break-words">
            {t("buyer.sweetPotatoes", { variety })}
          </h2>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {grade ? (
              <span className="inline-flex min-h-7 items-center rounded-full bg-success-tint px-2.5 text-sm font-semibold text-success-ink">
                {t("buyer.grade", { grade })}
              </span>
            ) : isUngraded(listing.qualityGrade) ? (
              <StatusChip tone="info" size="sm" label={t("common.grade.ungraded")} />
            ) : null}
            <span className="text-sm text-muted-foreground">{labels.productType(listing.productType)}</span>
          </div>
          {listing.batchId && (
            <span className="inline-flex min-h-7 items-center gap-1 self-start rounded-full bg-info-tint px-2.5 text-sm font-semibold text-info-ink">
              <IconScale aria-hidden="true" className="size-4 shrink-0 text-info" />
              {t("buyer.a3.buy.weighedAtCentre")}
            </span>
          )}
          <p className="mt-auto flex flex-wrap items-baseline gap-x-1.5">
            <Money amount={listing.pricePerKg} size="lg" />
            <span className="text-base text-muted-foreground">{t("common.units.perKg")}</span>
          </p>
        </div>
      </div>

      <dl className="grid grid-cols-1 gap-x-4 gap-y-1.5 p-3 text-base sm:grid-cols-2">
        <div className="flex items-center gap-2 sm:col-span-2">
          <dt className="sr-only">{t("buyer.orderSheet.available")}</dt>
          <dd className="font-bold tabular-nums text-foreground">{t("buyer.buy.kgLeft", { kg: f.kg(listing.availableQuantity) })}</dd>
        </div>
        {farmer && (
          <div className="flex min-w-0 items-center gap-2 sm:col-span-2">
            <IconUser aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            <dt className="sr-only">{t("buyer.detail.farmer")}</dt>
            <dd className="min-w-0 break-words">
              <span className="font-semibold">{farmer}</span>
              <span className="text-muted-foreground">
                {" · "}
                {ratings > 0 ? (
                  <span className="inline-flex items-center gap-1">
                    <IconStarFilled aria-hidden="true" className="size-4 text-primary" />
                    {t("buyer.buy.ratingCount", { count: ratings, rating: f.number(rating, 1) })}
                  </span>
                ) : (
                  t("buyer.buy.noRatings")
                )}
              </span>
            </dd>
          </div>
        )}
        {place && (
          <div className="flex min-w-0 items-center gap-2 sm:col-span-2">
            {centre ? (
              <IconBuildingWarehouse aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            ) : (
              <IconRoute aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            )}
            <dt className="sr-only">{t("buyer.origin.centre")}</dt>
            <dd className="min-w-0 break-words">{centre ? t("buyer.buy.atCentre", { centre: centre.name }) : t("buyer.buy.from", { place })}</dd>
          </div>
        )}
        {(readyDate || listing.harvestDate) && (
          <div className="flex items-center gap-2 sm:col-span-2">
            <IconCalendar aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            <dt className="sr-only">{readyDate ? t("buyer.a3.buy.readyLabel") : harvestKnown ? t("buyer.a3.buy.harvestedLabel") : t("buyer.origin.receivedAt")}</dt>
            <dd>
              {readyDate
                ? t("buyer.buy.readyOn", { date: f.date(readyDate) })
                : harvestKnown
                  ? t("buyer.buy.harvested", { date: f.date(listing.harvestDate) })
                  : t("buyer.a3.buy.receivedOn", { date: f.date(listing.harvestDate) })}
            </dd>
          </div>
        )}
      </dl>

      <div className="mt-auto flex flex-col gap-2 border-t border-border p-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button onClick={onOrder} className="w-full sm:flex-1 md:min-h-11" aria-label={t("buyer.buy.orderFrom", { farmer: farmer || variety })}>
            {t("buyer.buy.order")}
          </Button>
          <Button variant="outline" onClick={onOffer} className="w-full sm:flex-1 md:min-h-11" aria-label={t("buyer.offers.offerTo", { farmer: farmer || variety })}>
            {t("buyer.offers.offerPrice")}
          </Button>
        </div>
        {onOrigin && (
          <button
            type="button"
            onClick={onOrigin}
            className="inline-flex min-h-12 items-center justify-center self-center text-base font-semibold text-primary underline underline-offset-4 sm:self-start"
          >
            {t("buyer.buy.whereFrom")}
          </button>
        )}
      </div>
    </article>
  );
}

function FiltersSheet({
  open,
  onOpenChange,
  value,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: Filters;
  onApply: (f: Filters) => void;
}) {
  const t = useT();
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t("buyer.buy.filtersSheet.title")} className="md:mx-auto md:max-w-lg md:rounded-xl md:bottom-4">
      <FiltersForm value={value} onApply={onApply} onDone={() => onOpenChange(false)} />
    </Sheet>
  );
}

/** Mounted only while the sheet is open, so the draft starts from the applied filters. */
function FiltersForm({ value, onApply, onDone }: { value: Filters; onApply: (f: Filters) => void; onDone: () => void }) {
  const t = useT();
  const labels = useBuyerLabels();
  const [draft, setDraft] = useState<Filters>(value);
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const [counties, setCounties] = useState<County[]>([]);
  const [subCounties, setSubCounties] = useState<SubCounty[]>([]);
  useEffect(() => {
    let alive = true;
    getCounties().then(
      (list) => alive && setCounties([...list].sort((a, b) => a.name.localeCompare(b.name))),
      () => undefined, // location filter stays empty when the list cannot load
    );
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    let alive = true;
    if (!draft.countyId) return;
    getSubCounties(draft.countyId).then(
      (list) => alive && setSubCounties([...list].sort((a, b) => a.name.localeCompare(b.name))),
      () => alive && setSubCounties([]),
    );
    return () => {
      alive = false;
    };
  }, [draft.countyId]);
  return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onApply(draft);
          onDone();
        }}
        className="flex flex-col"
      >
        <div className="flex flex-col gap-5 p-4">
          <Field>
            <FieldLabel>{t("buyer.buy.filtersSheet.variety")}</FieldLabel>
            <OptionSelect
              value={draft.variety}
              onValueChange={(v) => set("variety", v)}
              options={[{ value: "all", label: t("buyer.buy.filtersSheet.anyVariety") }, ...VARIETIES.map((v) => ({ value: v, label: labels.variety(v) }))]}
            />
          </Field>
          <Field>
            <FieldLabel>{t("buyer.buy.filtersSheet.grade")}</FieldLabel>
            <OptionSelect
              value={draft.grade}
              onValueChange={(v) => set("grade", v)}
              options={[
                { value: "all", label: t("buyer.buy.filtersSheet.anyGrade") },
                { value: "A", label: t("buyer.gradeShort.A") },
                { value: "B", label: t("buyer.gradeShort.B") },
                { value: "C", label: t("buyer.gradeShort.C") },
                { value: UNGRADED, label: t("common.grade.ungradedShort") },
              ]}
            />
          </Field>
          <Field>
            <FieldLabel>{t("buyer.buyMore.county")}</FieldLabel>
            <OptionSelect
              value={draft.countyId || "any"}
              onValueChange={(v) => {
                const c = counties.find((x) => x.id === v);
                setDraft((d) => ({ ...d, countyId: c?.id ?? "", county: c?.name ?? "", subCounty: "" }));
              }}
              options={[{ value: "any", label: t("buyer.buyMore.anyCounty") }, ...counties.map((c) => ({ value: c.id, label: c.name }))]}
            />
          </Field>
          {draft.countyId && subCounties.length > 0 && (
            <Field>
              <FieldLabel>{t("buyer.buyMore.subCounty")}</FieldLabel>
              <OptionSelect
                value={draft.subCounty || "any"}
                onValueChange={(v) => set("subCounty", v === "any" ? "" : v)}
                options={[{ value: "any", label: t("buyer.buyMore.anySubCounty") }, ...subCounties.map((s) => ({ value: s.name, label: s.name }))]}
              />
            </Field>
          )}
          <Field>
            <FieldLabel>{t("buyer.buyMore.minPrice")}</FieldLabel>
            <Input inputMode="decimal" value={draft.minPrice} onChange={(e) => set("minPrice", e.target.value.replace(/[^\d.]/g, ""))} />
          </Field>
          <Field>
            <FieldLabel>{t("buyer.buy.filtersSheet.maxPrice")}</FieldLabel>
            <Input inputMode="decimal" value={draft.maxPrice} onChange={(e) => set("maxPrice", e.target.value.replace(/[^\d.]/g, ""))} />
          </Field>
          <Field>
            <FieldLabel>{t("buyer.buy.filtersSheet.minKg")}</FieldLabel>
            <Input inputMode="decimal" value={draft.minKg} onChange={(e) => set("minKg", e.target.value.replace(/[^\d.]/g, ""))} />
          </Field>
          <Field>
            <FieldLabel>{t("buyer.buy.filtersSheet.sort")}</FieldLabel>
            <OptionSelect<Sort>
              value={draft.sort}
              onValueChange={(v) => set("sort", v)}
              options={SORTS.map((s) => ({
                value: s,
                label:
                  s === "newest"
                    ? t("buyer.buy.filtersSheet.sortNewest")
                    : s === "priceLow"
                      ? t("buyer.buy.filtersSheet.sortPriceLow")
                      : s === "kgHigh"
                        ? t("buyer.buy.filtersSheet.sortKgHigh")
                        : s === "priceHigh"
                          ? t("buyer.buyMore.sortPriceHigh")
                          : t("buyer.buyMore.sortRating"),
              }))}
            />
          </Field>
        </div>
        <div className="sticky bottom-0 flex flex-col gap-2 border-t border-border bg-card p-4 sm:flex-row-reverse">
          <Button type="submit" className="w-full sm:flex-1">
            {t("buyer.buy.filtersSheet.apply")}
          </Button>
          <Button type="button" variant="outline" className="w-full sm:flex-1" onClick={() => setDraft(NO_FILTERS)}>
            {t("buyer.buy.filtersSheet.clear")}
          </Button>
        </div>
      </form>
  );
}

export default BuyerMarketplace;

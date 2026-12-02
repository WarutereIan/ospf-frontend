/**
 * "Sell produce": a full-screen step form — what (product type, variety) → kg
 * → grade and price (with today's average) → dates (harvested on, ready from)
 * → collection centre → photos (up to 6), description and a final check.
 * Validation runs only when the farmer tries to continue.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { IconArrowLeft, IconArrowRight, IconCamera, IconCheck, IconLoader2, IconTrash } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/error-state";
import { useCatalog } from "@/contexts/CatalogContext";
import { useAuth } from "@/contexts/AuthContext";
import { useFormat, useT } from "@/i18n";
import { PATHS } from "@/lib/navigation";
import { nairobiToday } from "@/lib/format";
import { showError, showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { cn } from "@/lib/utils";
import { uploadImage } from "@/services/uploadService";
import { createListing, getCollectionCentres, getFarmerHome, getMyAccount } from "@/services/farmerService";
import { Textarea } from "@/components/ui/textarea";
import { actionError, averagePrice, nairobiDate, parsePositive, useLoad, useVarietyLabel, markFarmerActionDone } from "@/components/farmer/farmer-utils";
import { priceGap } from "@/components/farmer/prices";
import { HowDoI } from "@/help/HowDoI";
import "@/i18n/ns/farmer";

const STEPS = ["variety", "kg", "price", "ready", "centre", "photo"] as const;
type Step = (typeof STEPS)[number];
/** "CENTRE" = let the collection centre grade it (sent without a grade; the default). */
const GRADES = ["CENTRE", "A", "B", "C"] as const;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_PHOTOS = 6;
const SELL_PRODUCT_TYPES = ["FRESH_ROOTS", "PROCESS_GRADE", "PLANTING_VINES"] as const;

function ChoiceList<V extends string>({
  name,
  legend,
  hint,
  options,
  value,
  onChange,
  error,
  hideLegend = false,
}: {
  name: string;
  legend: string;
  hideLegend?: boolean;
  hint?: string;
  options: ReadonlyArray<{ value: V; label: ReactNode }>;
  value: V | null;
  onChange: (v: V) => void;
  error?: string | null;
}) {
  const errorId = `${name}-error`;
  const hintId = `${name}-hint`;
  return (
    <fieldset aria-describedby={[hint ? hintId : "", error ? errorId : ""].filter(Boolean).join(" ") || undefined} className="flex flex-col gap-2">
      <legend className={hideLegend ? "sr-only" : "mb-1 text-base font-semibold"}>{legend}</legend>
      {hint && (
        <p id={hintId} className="mb-1 text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {options.map((o) => (
        <label
          key={o.value}
          className={cn(
            "flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-3 text-base font-semibold",
            value === o.value ? "border-primary bg-brand-orange-tint" : "border-input/40 bg-card hover:bg-accent",
          )}
        >
          <input
            type="radio"
            name={name}
            value={o.value}
            checked={value === o.value}
            onChange={() => onChange(o.value)}
            aria-invalid={error ? true : undefined}
            className="size-5 shrink-0 accent-[var(--primary)]"
          />
          <span className="min-w-0">{o.label}</span>
        </label>
      ))}
      {error && (
        <p id={errorId} className="text-sm font-semibold text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}

function ReviewRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <dt className="text-base text-muted-foreground">{label}</dt>
      <dd className="text-right text-base font-semibold">{children}</dd>
    </div>
  );
}

export function SellProduce() {
  const t = useT();
  const f = useFormat();
  const navigate = useNavigate();
  const { role } = useAuth();
  const variety = useVarietyLabel();
  const { varieties, productTypes } = useCatalog();
  const home = useLoad((signal) => getFarmerHome(signal), []);
  const account = useLoad((signal) => getMyAccount(signal), []);
  const centres = useLoad((signal) => getCollectionCentres(signal).catch(() => []), []);

  const [step, setStep] = useState<Step>("variety");
  const [tried, setTried] = useState<Partial<Record<Step, boolean>>>({});
  const [varietyCode, setVarietyCode] = useState<string | null>(null);
  const [productType, setProductType] = useState<string>("FRESH_ROOTS");
  const [harvested, setHarvested] = useState("");
  const [centreId, setCentreId] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [kg, setKg] = useState("");
  const [grade, setGrade] = useState<(typeof GRADES)[number] | null>("CENTRE");
  const [price, setPrice] = useState("");
  const [ready, setReady] = useState("");
  const [photos, setPhotos] = useState<Array<{ file: File; url: string }>>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const firstRender = useRef(true);

  const index = STEPS.indexOf(step);
  const today = nairobiToday();

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  const photosRef = useRef(photos);
  photosRef.current = photos;
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  // Prefill the centre from the farmer's profile (or the only centre there is).
  const assignedCentre = account.data?.profile?.aggregationCenterId ?? null;
  useEffect(() => {
    if (centreId || !centres.data) return;
    const pick = centres.data.find((c) => c.id === assignedCentre)?.id ?? (centres.data.length === 1 ? centres.data[0].id : null);
    if (pick) setCentreId(pick);
  }, [centres.data, assignedCentre, centreId]);

  const kgNum = parsePositive(kg);
  const priceNum = parsePositive(price);
  const byCentre = grade === "CENTRE";
  const avg = varietyCode && grade && !byCentre ? averagePrice(home.data?.prices, varietyCode, grade) : null;
  // Letting the centre grade it: the average over the variety's graded listings (weighted).
  const avgAny = useMemo(() => {
    if (!varietyCode || !byCentre) return null;
    const rows = (home.data?.prices ?? []).filter((p) => p.variety.toUpperCase() === varietyCode.toUpperCase());
    const n = rows.reduce((sum, p) => sum + (p.listings || 1), 0);
    return n ? Math.round((rows.reduce((sum, p) => sum + p.avgPricePerKg * (p.listings || 1), 0) / n) * 100) / 100 || null : null;
  }, [home.data?.prices, varietyCode, byCentre]);

  const usual = avg ?? avgAny;
  const gap = priceGap(priceNum, usual);
  const errors: Record<Step, string | null> = {
    variety: varietyCode ? null : t("farmer.common.required"),
    kg: kgNum ? null : t("farmer.common.numberRequired"),
    price: !grade ? t("farmer.common.required") : !priceNum ? t("farmer.common.numberRequired") : null,
    ready: !harvested
      ? t("farmer.sellMore.harvestedRequired")
      : harvested > today
        ? t("farmer.sellMore.harvestedFuture")
        : ready && ready < today
          ? t("farmer.sellForm.readyPast")
          : null,
    centre: (centres.data?.length ?? 0) > 0 && !centreId ? t("farmer.sellMore.centreRequired") : null,
    photo: null,
  };
  const show = (s: Step) => (tried[s] ? errors[s] : null);

  const next = () => {
    setTried((p) => ({ ...p, [step]: true }));
    if (errors[step]) {
      announce(errors[step]!, "assertive");
      return;
    }
    setStep(STEPS[index + 1]);
  };
  const back = () => (index === 0 ? navigate(PATHS.farmerSell) : setStep(STEPS[index - 1]));

  const pickPhotos = (list: FileList | null) => {
    setPhotoError(null);
    if (!list) return;
    const room = MAX_PHOTOS - photos.length;
    const files = Array.from(list);
    const tooBig = files.filter((file) => file.size > MAX_PHOTO_BYTES);
    const ok = files.filter((file) => file.size <= MAX_PHOTO_BYTES && file.type.startsWith("image/"));
    if (tooBig.length) setPhotoError(t("farmer.sellForm.photoTooBig"));
    else if (ok.length > room) setPhotoError(t("farmer.sellMore.photosMax", { count: MAX_PHOTOS }));
    setPhotos((prev) => [...prev, ...ok.slice(0, Math.max(0, room)).map((file) => ({ file, url: URL.createObjectURL(file) }))]);
    if (fileRef.current) fileRef.current.value = "";
  };
  const removePhoto = (url: string) => {
    URL.revokeObjectURL(url);
    setPhotos((prev) => prev.filter((p) => p.url !== url));
  };

  const county = account.data?.profile?.county ?? account.data?.county ?? null;

  const submit = async () => {
    const firstBad = STEPS.find((s) => errors[s]);
    if (firstBad) {
      setTried((p) => ({ ...p, [firstBad]: true }));
      setStep(firstBad);
      return;
    }
    if (!county) {
      showError(t("farmer.sellForm.needCounty"));
      return;
    }
    setBusy(true);
    let photoUrls: string[] | undefined;
    if (photos.length) {
      try {
        photoUrls = (await Promise.all(photos.map((p) => uploadImage(p.file)))).map((r) => r.url);
      } catch {
        setBusy(false);
        setPhotoError(t("farmer.sellForm.uploadFailed"));
        return;
      }
    }
    try {
      const p = account.data?.profile;
      await createListing({
        variety: varietyCode!,
        quantity: kgNum!,
        ...(grade && grade !== "CENTRE" ? { qualityGrade: grade } : {}),
        pricePerKg: priceNum!,
        county,
        subcounty: p?.subCounty ?? undefined,
        ward: p?.ward ?? undefined,
        village: p?.village ?? undefined,
        location: p?.village || p?.ward || p?.subCounty || county,
        harvestedAt: nairobiDate(harvested).toISOString(),
        ...(ready ? { readyFrom: nairobiDate(ready).toISOString() } : {}),
        productType,
        ...(centreId ? { aggregationCenterId: centreId } : {}),
        ...(description.trim() ? { description: description.trim() } : {}),
        photos: photoUrls,
      });
      markFarmerActionDone();
      showSuccess(t("farmer.sellForm.created"));
      announce(t("farmer.sellForm.created"));
      navigate(`${PATHS.farmerSell}#my-produce`);
    } catch (e) {
      showError(actionError(t, e, "farmer.sellForm.failed"));
    } finally {
      setBusy(false);
    }
  };

  // Produce types in the farmer's language, with the same words buyers see; no "general"/"other" catalog rows.
  const known = new Set<string>(SELL_PRODUCT_TYPES);
  const fromCatalog = productTypes.filter((p) => p.isActive !== false && known.has(String(p.code).toUpperCase())).map((p) => String(p.code).toUpperCase());
  const productOptions = (fromCatalog.length ? fromCatalog : [...SELL_PRODUCT_TYPES]).map((code) => ({
    value: code,
    label: t(`farmer.a3.productTypes.${code as (typeof SELL_PRODUCT_TYPES)[number]}`),
  }));
  const centreName = centres.data?.find((c) => c.id === centreId)?.name ?? "";
  const stepTitle = (s: Step) => (s === "ready" || s === "centre" || s === "photo" || s === "variety" ? t(`farmer.sellMore.steps.${s}`) : t(`farmer.sellForm.steps.${s}`));

  // Translated names, no codes ("Kakamega", never "SPK004"); one row per name (aliases merged).
  const varietyOptions = varieties
    .filter((v) => v.isActive !== false)
    .map((v) => ({ value: v.code, label: variety(v.code).replace(/\s*\([A-Z0-9-]+\)\s*$/, "") }))
    .filter((o, i, all) => all.findIndex((x) => x.label.toLowerCase() === o.label.toLowerCase()) === i);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col">
      <PageHeader title={t("farmer.sellForm.title")} back={{ to: PATHS.farmerSell, label: t("farmer.sellForm.back") }} />
      <HowDoI guides={["sell-produce", "my-produce"]} />

      <div className="mb-4">
        <p className="text-sm font-semibold text-muted-foreground">{t("farmer.common.stepOf", { current: index + 1, total: STEPS.length })}</p>
        <div className="mt-2 grid grid-cols-6 gap-1" aria-hidden="true">
          {STEPS.map((s, i) => (
            <span key={s} className={cn("h-1.5 rounded-full", i <= index ? "bg-primary" : "bg-border")} />
          ))}
        </div>
        <h2 ref={headingRef} tabIndex={-1} className="mt-3 text-2xl font-bold outline-none">
          {stepTitle(step)}
        </h2>
      </div>

      <div className="flex flex-col gap-5">
        {step === "variety" && productOptions.length > 1 && (
          <ChoiceList
            name="product-type"
            legend={t("farmer.sellMore.productType")}
            options={productOptions}
            value={productType}
            onChange={setProductType}
          />
        )}

        {step === "variety" && (
          <ChoiceList
            name="variety"
            hideLegend={productOptions.length <= 1}
            legend={t("farmer.sellForm.steps.variety")}
            hint={t("farmer.sellForm.varietyHint")}
            options={varietyOptions}
            value={varietyCode}
            onChange={setVarietyCode}
            error={show("variety")}
          />
        )}

        {step === "kg" && (
          <Field>
            <FieldLabel>{t("farmer.sellForm.kgLabel")}</FieldLabel>
            <Input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} className="text-xl" />
            <FieldDescription>{t("farmer.sellForm.kgHint")}</FieldDescription>
            {show("kg") && <FieldError>{show("kg")}</FieldError>}
          </Field>
        )}

        {step === "price" && (
          <>
            <ChoiceList<(typeof GRADES)[number]>
              name="grade"
              legend={t("farmer.sellForm.gradeLabel")}
              hint={t("farmer.sellForm.gradeHint")}
              options={GRADES.map((g) => ({ value: g, label: t(`farmer.sellForm.grades.${g}`) }))}
              value={grade}
              onChange={setGrade}
              error={tried.price && !grade ? t("farmer.common.required") : null}
            />
            <Field>
              <FieldLabel>{t("farmer.sellForm.priceLabel")}</FieldLabel>
              <Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className="text-xl" />
              <FieldDescription>
                {avg && varietyCode && grade
                  ? t("farmer.sellForm.priceAverage", { variety: variety(varietyCode), grade, price: f.pricePerKg(avg) })
                  : avgAny && varietyCode
                    ? t("farmer.sellForm.priceAverageAny", { variety: variety(varietyCode), price: f.pricePerKg(avgAny) })
                    : t("farmer.sellForm.priceNoAverage")}
              </FieldDescription>
              {tried.price && grade && !priceNum && <FieldError>{t("farmer.common.numberRequired")}</FieldError>}
            </Field>
            {gap && usual && (
              <p role="status" className="rounded-lg bg-warning-tint px-3 py-2 text-base text-warning-ink">
                {t(gap.dir === "high" ? "farmer.a3.prices.warnHigh" : "farmer.a3.prices.warnLow", { percent: gap.percent, price: f.pricePerKg(usual) })}
              </p>
            )}
          </>
        )}

        {step === "ready" && (
          <>
            <Field>
              <FieldLabel>{t("farmer.sellMore.harvestedLabel")}</FieldLabel>
              <Input type="date" max={today} value={harvested} onChange={(e) => setHarvested(e.target.value)} />
              <FieldDescription>{t("farmer.sellMore.harvestedHint")}</FieldDescription>
              {tried.ready && (errors.ready === t("farmer.sellMore.harvestedRequired") || errors.ready === t("farmer.sellMore.harvestedFuture")) && (
                <FieldError>{errors.ready}</FieldError>
              )}
            </Field>
            <Field>
              <FieldLabel>{t("farmer.sellMore.readyLabel")}</FieldLabel>
              <Input type="date" min={today} value={ready} onChange={(e) => setReady(e.target.value)} />
              <FieldDescription>{t("farmer.sellMore.readyHint")}</FieldDescription>
              {tried.ready && errors.ready === t("farmer.sellForm.readyPast") && <FieldError>{errors.ready}</FieldError>}
            </Field>
          </>
        )}

        {step === "centre" &&
          (centres.data === undefined ? (
            <p className="text-base text-muted-foreground">{t("common.states.loading")}</p>
          ) : centres.data.length === 0 ? (
            <p className="rounded-xl border border-border bg-card p-4 text-base">{t("farmer.sellMore.noCentres")}</p>
          ) : (
            <ChoiceList
              name="centre"
              legend={t("farmer.sellMore.centreLabel")}
              hint={assignedCentre ? t("farmer.sellMore.centreHintAssigned") : t("farmer.sellMore.centreHint")}
              options={centres.data.map((c) => ({
                value: c.id,
                label: (
                  <span className="flex flex-col">
                    <span>{c.name}</span>
                    {(c.subCounty || c.county || c.location) && (
                      <span className="text-sm font-normal text-muted-foreground">{[c.location, c.subCounty, c.county].filter(Boolean).join(", ")}</span>
                    )}
                  </span>
                ),
              }))}
              value={centreId}
              onChange={setCentreId}
              error={show("centre")}
            />
          ))}

        {step === "photo" && (
          <>
            <div className="flex flex-col gap-2">
              <label htmlFor="sell-photo" className="text-base font-semibold">
                {t("farmer.sellMore.photosLabel")}
              </label>
              <p id="sell-photo-hint" className="text-sm text-muted-foreground">
                {t("farmer.sellMore.photosHint", { count: MAX_PHOTOS })}
              </p>
              <input
                ref={fileRef}
                id="sell-photo"
                type="file"
                accept="image/*"
                multiple
                aria-describedby="sell-photo-hint"
                className="sr-only"
                onChange={(e) => pickPhotos(e.target.files)}
              />
              {photos.length > 0 && (
                <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label={t("farmer.sellMore.photosLabel")}>
                  {photos.map((p, i) => (
                    <li key={p.url} className="flex flex-col gap-1">
                      <img src={p.url} alt={t("farmer.sellMore.photoAlt", { n: i + 1 })} className="aspect-square w-full rounded-xl object-cover" />
                      <Button type="button" variant="ghost" className="w-full" onClick={() => removePhoto(p.url)} aria-label={t("farmer.sellMore.photoRemove", { n: i + 1 })}>
                        <IconTrash aria-hidden="true" />
                        {t("common.actions.remove")}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              {photos.length < MAX_PHOTOS && (
                <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => fileRef.current?.click()}>
                  <IconCamera aria-hidden="true" />
                  {photos.length ? t("farmer.sellMore.photoAdd") : t("farmer.sellForm.photoChoose")}
                </Button>
              )}
              {photoError && (
                <p role="alert" className="text-sm font-semibold text-destructive">
                  {photoError}
                </p>
              )}
            </div>

            <Field>
              <FieldLabel>{t("farmer.sellMore.descriptionLabel")}</FieldLabel>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={1000} />
              <FieldDescription>{t("farmer.sellMore.descriptionHint")}</FieldDescription>
            </Field>

            <section aria-labelledby="sell-review" className="rounded-xl border border-border bg-card p-4">
              <h3 id="sell-review" className="text-lg font-bold">
                {t("farmer.sellForm.reviewTitle")}
              </h3>
              <dl className="mt-2 divide-y divide-border">
                <ReviewRow label={t("farmer.sellForm.reviewVariety")}>{variety(varietyCode)}</ReviewRow>
                <ReviewRow label={t("farmer.sellForm.reviewKg")}>{f.kg(kgNum)}</ReviewRow>
                <ReviewRow label={t("farmer.sellForm.reviewGrade")}>{grade === "CENTRE" ? t("common.grade.ungraded") : grade ? t("farmer.common.grade", { grade }) : ""}</ReviewRow>
                <ReviewRow label={t("farmer.sellForm.reviewPrice")}>
                  {f.pricePerKg(priceNum)}
                  {gap && (
                    <span className="block text-sm font-semibold text-warning-ink">
                      {t(gap.dir === "high" ? "farmer.a3.prices.reviewPriceWarn" : "farmer.a3.prices.reviewPriceWarnLow", { percent: gap.percent })}
                    </span>
                  )}
                </ReviewRow>
                <ReviewRow label={t("farmer.sellForm.reviewTotal")}>{kgNum && priceNum ? f.money(kgNum * priceNum) : ""}</ReviewRow>
                <ReviewRow label={t("farmer.sellMore.reviewHarvested")}>{harvested ? f.date(nairobiDate(harvested)) : ""}</ReviewRow>
                <ReviewRow label={t("farmer.sellForm.reviewReady")}>{ready ? f.date(nairobiDate(ready)) : t("farmer.sellMore.reviewReadyNow")}</ReviewRow>
                {centreName && <ReviewRow label={t("farmer.sellMore.reviewCentre")}>{centreName}</ReviewRow>}
                <ReviewRow label={t("farmer.sellForm.reviewPhoto")}>{photos.length ? t("farmer.sellMore.photoCount", { count: photos.length }) : t("farmer.sellForm.reviewNoPhoto")}</ReviewRow>
              </dl>
              <p className="mt-3 text-base text-muted-foreground">{role === "lead_farmer" ? t("farmer.a3.lead.reviewNote") : t("farmer.sellForm.approvalNote")}</p>
            </section>
            {account.error && !account.data && <ErrorState error={account.error} message={t("farmer.common.loadFailed")} onRetry={account.reload} />}
          </>
        )}
      </div>

      <div
        className="sticky z-30 -mx-4 mt-6 flex flex-wrap gap-2 border-t border-border bg-card px-4 py-3 md:static md:mx-0 md:border-0 md:bg-transparent md:px-0"
        style={{ bottom: "var(--shell-bottom-offset, 0px)" }}
      >
        <Button type="button" variant="outline" className="flex-1 md:flex-none" onClick={back} disabled={busy}>
          <IconArrowLeft aria-hidden="true" />
          {index === 0 ? t("farmer.sellForm.cancel") : t("farmer.sellForm.previous")}
        </Button>
        {step !== "photo" ? (
          <Button type="button" className="flex-[2] md:flex-none" onClick={next}>
            {t("farmer.sellForm.next")}
            <IconArrowRight aria-hidden="true" />
          </Button>
        ) : (
          <Button type="button" variant="success" className="flex-[2] md:flex-none" onClick={submit} disabled={busy || !account.data}>
            {busy ? <IconLoader2 aria-hidden="true" className="animate-spin" /> : <IconCheck aria-hidden="true" />}
            {busy ? t("farmer.sellForm.submitting") : t("farmer.sellForm.submit")}
          </Button>
        )}
      </div>
    </div>
  );
}

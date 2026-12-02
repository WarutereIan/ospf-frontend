/**
 * New request — ONE flow for both kinds of buyer request (audit 3, decision 2).
 * Step 1 asks "Do you need documents or a formal quote?":
 *   - No  → a bulk request (sourcing request): what, where/when, price + repeat; farmers send offers.
 *   - Yes → a request for quotes (small tender): adds a closing date and a documents + check step;
 *           saved as a draft, documents uploaded with progress, then sent to farmers (publish).
 * Repeating works for both. `?formal=1` (old "New request for quotes" links) starts on Yes.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { IconArrowLeft, IconArrowRight, IconCheck, IconLoader2 } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { OptionSelect } from "@/components/ui/select";
import { useFormat, useT } from "@/i18n";
import { nairobiToday } from "@/lib/format";
import { announce } from "@/lib/announce";
import { focusFirstError } from "@/lib/focus-first-error";
import { showSuccess } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { getCounties } from "@/services/locationsService";
import { createRfq, publishRfq, uploadRfqDocument, type RecurringFrequency, type Rfq } from "@/services/rfqService";
import { createSourcingRequest } from "@/services/buyerService";
import { DocumentPicker } from "@/components/tender/Documents";
import { uploadPicked, type PickedFile } from "@/components/tender/upload";
import { ChoiceGroup } from "./shared/ChoiceGroup";
import { DateWords, errorText, useBuyerLabels } from "./shared/ui";
import { BUYER_RFQS, rfqPath } from "./shared/rfq";
import "@/i18n/ns/buyer";

const FORMAL_STEPS = ["what", "where", "price", "docs"] as const;
const BULK_STEPS = ["what", "where", "price"] as const;
type Step = (typeof FORMAL_STEPS)[number];
const VARIETIES = ["KENYA", "KABODE", "KAKAMEGA", "SPK004", "OTHER"] as const;
const PRODUCT_TYPES = ["FRESH_ROOTS", "PROCESS_GRADE", "PLANTING_VINES"] as const;
const GRADES = ["ANY", "A", "B", "C"] as const;
type Repeat = "NONE" | RecurringFrequency;
const REPEATS: Repeat[] = ["NONE", "WEEKLY", "FORTNIGHTLY", "MONTHLY"];
const MAX_DOCS = 5;

function addDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T12:00:00+03:00`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function ReviewRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2">
      <dt className="text-base text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right text-base font-semibold break-words">{children}</dd>
    </div>
  );
}

export function BuyerRfqNew() {
  const t = useT();
  const f = useFormat();
  const labels = useBuyerLabels();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const today = nairobiToday();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  const [formal, setFormal] = useState<"yes" | "no">(params.get("formal") === "1" ? "yes" : "no");
  const isFormal = formal === "yes";
  const STEPS: readonly Step[] = isFormal ? FORMAL_STEPS : BULK_STEPS;
  const [step, setStep] = useState<Step>("what");
  const [productType, setProductType] = useState<string>("FRESH_ROOTS");
  const [repeat, setRepeat] = useState<Repeat>("NONE");
  const [until, setUntil] = useState("");
  const [tried, setTried] = useState<Partial<Record<Step, boolean>>>({});
  const [variety, setVariety] = useState<string>("KABODE");
  const [grade, setGrade] = useState<(typeof GRADES)[number]>("ANY");
  const [kg, setKg] = useState("");
  const [county, setCounty] = useState("");
  const [counties, setCounties] = useState<string[]>([]);
  const [place, setPlace] = useState("");
  const [neededBy, setNeededBy] = useState("");
  const [closesOn, setClosesOn] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Saved as a draft but some files were not sent: let the buyer retry or send without them. */
  const [draft, setDraft] = useState<Rfq | null>(null);

  useEffect(() => {
    let alive = true;
    getCounties().then(
      (list) => alive && setCounties(list.map((c) => c.name).sort((a, b) => a.localeCompare(b))),
      () => undefined, // county is optional; the field simply stays free of choices
    );
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  const index = STEPS.indexOf(step);
  const kgNum = Number(kg);
  const priceNum = Number(price);
  // A bulk request can be needed from tomorrow; a formal quote needs time to collect quotes first.
  const minNeeded = addDays(today, isFormal ? 2 : 1);
  const errors: Record<Step, string | null> = {
    what: kgNum > 0 ? null : t("buyer.rfq.form.kgRequired"),
    where: !place.trim()
      ? t("buyer.rfq.form.placeRequired")
      : !neededBy || neededBy < minNeeded
        ? isFormal
          ? t("buyer.rfq.form.neededRequired")
          : t("buyer.requests.form.dateRequired")
        : !isFormal
          ? null
          : !closesOn || closesOn < today
            ? t("buyer.rfq.form.closesRequired")
            : closesOn >= neededBy
              ? t("buyer.rfq.form.closesBeforeNeeded")
              : null,
    price:
      price && !(priceNum > 0)
        ? t("buyer.rfq.form.priceInvalid")
        : repeat !== "NONE" && (!until || !neededBy || until <= neededBy)
          ? t("buyer.recurring.untilRequired")
          : null,
    docs: null,
  };
  // Built only when sending (the end date is checked first): an empty date must never reach toISOString().
  const recurringFields = () =>
    repeat !== "NONE" && /^\d{4}-\d{2}-\d{2}$/.test(until)
      ? { isRecurring: true, recurringFrequency: repeat, recurringEndDate: new Date(`${until}T12:00:00+03:00`).toISOString() }
      : {};
  const show = (s: Step) => (tried[s] ? errors[s] : null);

  const formRef = useRef<HTMLDivElement>(null);
  const next = () => {
    setTried((p) => ({ ...p, [step]: true }));
    if (errors[step]) {
      announce(errors[step]!, "assertive");
      focusFirstError(formRef.current);
      return;
    }
    setStep(STEPS[index + 1]);
  };
  const back = () => (index === 0 ? navigate(BUYER_RFQS) : setStep(STEPS[index - 1]));

  const finish = async (rfq: Rfq) => {
    await publishRfq(rfq.id);
    showSuccess(t("buyer.rfq.form.sent"));
    announce(t("buyer.rfq.form.sent"));
    navigate(rfqPath(rfq.id), { replace: true });
  };

  const sendFiles = async (rfq: Rfq, list: PickedFile[]) => uploadPicked(list, setFiles, (file, onProgress) => uploadRfqDocument(rfq.id, file, onProgress), t);

  const submitBulk = async () => {
    const bad = STEPS.find((s) => errors[s]);
    if (bad) {
      setTried((p) => ({ ...p, [bad]: true }));
      setStep(bad);
      focusFirstError(formRef.current);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await createSourcingRequest({
        productType,
        variety,
        qualityGrade: grade === "ANY" ? "A" : grade,
        quantity: kgNum,
        deliveryDate: neededBy,
        deliveryLocation: place.trim(),
        pricePerUnit: price ? priceNum : undefined,
        description: description.trim() || undefined,
        ...recurringFields(),
      });
      const msg = repeat !== "NONE" ? t("buyer.recurring.posted") : t("buyer.requests.form.posted");
      showSuccess(msg);
      announce(msg);
      navigate(BUYER_RFQS, { replace: true });
    } catch (e) {
      setError(errorText(t, e, "buyer.requests.form.failed"));
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    const bad = STEPS.find((s) => errors[s]);
    if (bad) {
      setTried((p) => ({ ...p, [bad]: true }));
      setStep(bad);
      focusFirstError(formRef.current);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const rfq =
        draft ??
        (await createRfq({
          variety,
          quantityKg: kgNum,
          ...(grade !== "ANY" ? { qualityGrade: grade } : {}),
          neededBy: new Date(`${neededBy}T12:00:00+03:00`).toISOString(),
          closesAt: new Date(`${closesOn}T23:59:00+03:00`).toISOString(),
          county: county || undefined,
          deliveryPlace: place.trim(),
          targetPricePerKg: price ? priceNum : undefined,
          description: description.trim() || undefined,
          title: `${f.kg(kgNum)} ${labels.variety(variety)}`,
          productType,
          publish: false,
          ...recurringFields(),
        }));
      setDraft(rfq);
      const ok = await sendFiles(rfq, files);
      if (!ok) {
        setError(t("buyer.rfq.form.filesFailed"));
        announce(t("buyer.rfq.form.filesFailed"), "assertive");
        return;
      }
      await finish(rfq);
    } catch (e) {
      setError(errorText(t, e, draft ? "buyer.rfq.form.publishFailed" : "buyer.rfq.form.failed"));
    } finally {
      setBusy(false);
    }
  };

  const sendWithout = async () => {
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      await finish(draft);
    } catch (e) {
      setError(errorText(t, e, "buyer.rfq.form.publishFailed"));
    } finally {
      setBusy(false);
    }
  };

  const retryOne = async (p: PickedFile) => {
    if (!draft) return;
    setBusy(true);
    const reset = files.map((x) => (x.key === p.key ? { ...x, state: "waiting" as const, error: null } : x));
    setFiles(reset);
    const ok = await sendFiles(draft, reset.filter((x) => x.key === p.key));
    setBusy(false);
    if (ok && reset.every((x) => x.key === p.key || x.problem || x.state === "done")) setError(null);
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col">
      <PageHeader title={t("buyer.requests.form.title")} back={{ to: BUYER_RFQS, label: t("buyer.requests.title") }} />

      <div className="mb-4">
        <p className="text-sm font-semibold text-muted-foreground">{t("buyer.rfq.form.stepOf", { current: index + 1, total: STEPS.length })}</p>
        <div className={cn("mt-2 grid gap-1", STEPS.length === 4 ? "grid-cols-4" : "grid-cols-3")} aria-hidden="true">
          {STEPS.map((s, i) => (
            <span key={s} className={cn("h-1.5 rounded-full", i <= index ? "bg-primary" : "bg-border")} />
          ))}
        </div>
        <h2 ref={headingRef} tabIndex={-1} className="mt-3 text-2xl font-bold outline-none">
          {t(`buyer.rfq.form.steps.${step}`)}
        </h2>
      </div>

      <div ref={formRef} className="flex flex-col gap-5">
        {step === "what" && (
          <>
            <ChoiceGroup<"no" | "yes">
              legend={t("buyer.a3.requests.formalQuestion")}
              value={formal}
              onChange={(v) => {
                setFormal(v);
                if (v === "no" && grade === "ANY") setGrade("A");
              }}
              choices={[
                { value: "no", label: t("buyer.a3.requests.formalNo"), hint: t("buyer.a3.requests.formalNoHint") },
                { value: "yes", label: t("buyer.a3.requests.formalYes"), hint: t("buyer.a3.requests.formalYesHint") },
              ]}
            />
            <ChoiceGroup
              legend={t("buyer.a3.requests.productType")}
              value={productType}
              onChange={setProductType}
              choices={PRODUCT_TYPES.map((p) => ({ value: p, label: labels.productType(p) }))}
            />
            <Field>
              <FieldLabel>{t("buyer.rfq.form.variety")}</FieldLabel>
              <OptionSelect value={variety} onValueChange={setVariety} options={VARIETIES.map((v) => ({ value: v, label: labels.variety(v) }))} />
            </Field>
            <ChoiceGroup<(typeof GRADES)[number]>
              legend={t("buyer.rfq.form.grade")}
              value={grade}
              onChange={setGrade}
              columns={2}
              choices={GRADES.filter((g) => isFormal || g !== "ANY").map((g) => ({ value: g, label: g === "ANY" ? t("buyer.rfq.form.anyGrade") : t(`buyer.gradeShort.${g}`) }))}
            />
            <Field>
              <FieldLabel>{t("buyer.rfq.form.kg")}</FieldLabel>
              <Input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value.replace(/[^\d.]/g, ""))} className="text-xl font-bold tabular-nums" />
              {show("what") && <FieldError>{show("what")}</FieldError>}
            </Field>
          </>
        )}

        {step === "where" && (
          <>
            <Field>
              <FieldLabel>{t("buyer.rfq.form.place")}</FieldLabel>
              <Input value={place} onChange={(e) => setPlace(e.target.value)} maxLength={200} />
              <FieldDescription>{t("buyer.rfq.form.placeHint")}</FieldDescription>
              {show("where") === t("buyer.rfq.form.placeRequired") && <FieldError>{show("where")}</FieldError>}
            </Field>
            {isFormal && counties.length > 0 && (
              <Field>
                <FieldLabel>{t("buyer.rfq.form.county")}</FieldLabel>
                <OptionSelect
                  value={county || "any"}
                  onValueChange={(v) => setCounty(v === "any" ? "" : v)}
                  options={[{ value: "any", label: t("buyer.rfq.form.countyAny") }, ...counties.map((c) => ({ value: c, label: c }))]}
                />
                <FieldDescription>{t("buyer.rfq.form.countyHint")}</FieldDescription>
              </Field>
            )}
            <Field>
              <FieldLabel>{t("buyer.rfq.form.neededBy")}</FieldLabel>
              <Input
                type="date"
                min={minNeeded}
                value={neededBy}
                onChange={(e) => {
                  setNeededBy(e.target.value);
                  if (isFormal && e.target.value && (!closesOn || closesOn >= e.target.value)) {
                    const suggested = addDays(e.target.value, -2);
                    setClosesOn(suggested < today ? today : suggested);
                  }
                }}
              />
              <DateWords value={neededBy} />
              {(show("where") === t("buyer.rfq.form.neededRequired") || show("where") === t("buyer.requests.form.dateRequired")) && (
                <FieldError>{show("where")}</FieldError>
              )}
            </Field>
            {isFormal && (
              <Field>
                <FieldLabel>{t("buyer.rfq.form.closesOn")}</FieldLabel>
                <Input type="date" min={today} max={neededBy ? addDays(neededBy, -1) : undefined} value={closesOn} onChange={(e) => setClosesOn(e.target.value)} />
                <DateWords value={closesOn} />
                <FieldDescription>{t("buyer.rfq.form.closesHint")}</FieldDescription>
                {(show("where") === t("buyer.rfq.form.closesRequired") || show("where") === t("buyer.rfq.form.closesBeforeNeeded")) && (
                  <FieldError>{show("where")}</FieldError>
                )}
              </Field>
            )}
          </>
        )}

        {step === "price" && (
          <>
            <Field>
              <FieldLabel>{t("buyer.rfq.form.price")}</FieldLabel>
              <Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))} />
              <FieldDescription>{t("buyer.rfq.form.priceHint")}</FieldDescription>
              {show("price") === t("buyer.rfq.form.priceInvalid") && <FieldError>{show("price")}</FieldError>}
            </Field>
            <Field>
              <FieldLabel>{t("buyer.rfq.form.description")}</FieldLabel>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} maxLength={2000} />
              <FieldDescription>{t("buyer.rfq.form.descriptionHint")}</FieldDescription>
            </Field>
            <ChoiceGroup<Repeat>
              legend={t("buyer.recurring.legend")}
              value={repeat}
              onChange={setRepeat}
              columns={2}
              choices={REPEATS.map((r) => ({ value: r, label: t(`buyer.recurring.choices.${r}`) }))}
            />
            {repeat !== "NONE" && (
              <Field>
                <FieldLabel>{t("buyer.recurring.until")}</FieldLabel>
                <Input type="date" min={neededBy || minNeeded} value={until} onChange={(e) => setUntil(e.target.value)} />
                <DateWords value={until} />
                <FieldDescription>{t("buyer.recurring.untilHint")}</FieldDescription>
                {show("price") === t("buyer.recurring.untilRequired") && <FieldError>{show("price")}</FieldError>}
              </Field>
            )}
          </>
        )}

        {step === "docs" && (
          <>
            <DocumentPicker
              files={files}
              onChange={setFiles}
              max={MAX_DOCS}
              disabled={busy}
              onRetry={draft ? retryOne : undefined}
              legend={t("buyer.rfq.form.docs")}
              hint={t("buyer.rfq.form.docsHint")}
            />
            <section aria-labelledby="rfq-review" className="rounded-xl border border-border bg-card p-4">
              <h3 id="rfq-review" className="text-lg font-bold">
                {t("buyer.rfq.form.reviewTitle")}
              </h3>
              <dl className="mt-2 divide-y divide-border">
                <ReviewRow label={t("buyer.rfq.form.reviewWhat")}>
                  {f.kg(kgNum)} · {labels.variety(variety)}
                  {grade !== "ANY" ? ` · ${t(`buyer.gradeShort.${grade}`)}` : ""}
                </ReviewRow>
                <ReviewRow label={t("buyer.rfq.form.reviewWhere")}>{[place.trim(), county].filter(Boolean).join(", ")}</ReviewRow>
                <ReviewRow label={t("buyer.rfq.form.reviewNeeded")}>{neededBy ? f.date(`${neededBy}T12:00:00+03:00`) : ""}</ReviewRow>
                <ReviewRow label={t("buyer.rfq.form.reviewCloses")}>{closesOn ? f.date(`${closesOn}T12:00:00+03:00`) : ""}</ReviewRow>
                <ReviewRow label={t("buyer.rfq.form.reviewPrice")}>{price ? f.pricePerKg(priceNum) : t("buyer.rfq.form.reviewNoPrice")}</ReviewRow>
                {repeat !== "NONE" && (
                  <ReviewRow label={t("buyer.recurring.column")}>
                    {t(`buyer.recurring.choices.${repeat}`)}
                    {until ? ` · ${t("buyer.recurring.untilShort", { date: f.date(`${until}T12:00:00+03:00`) })}` : ""}
                  </ReviewRow>
                )}
                <ReviewRow label={t("buyer.rfq.form.reviewDocs")}>
                  {t("buyer.rfq.docCount", { count: files.filter((x) => !x.problem && x.state !== "failed").length })}
                </ReviewRow>
              </dl>
              <p className="mt-3 text-base text-muted-foreground">{t("buyer.rfq.form.reviewNote")}</p>
            </section>
          </>
        )}

        <div role="alert" aria-live="assertive">
          {error && (
            <div className="flex flex-col gap-2 rounded-lg bg-destructive-tint p-3">
              <p className="text-base font-semibold text-destructive-ink">{error}</p>
              {draft && (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button variant="outline" className="w-full sm:w-auto" onClick={sendWithout} disabled={busy}>
                    {t("buyer.rfq.form.sendWithout")}
                  </Button>
                  <Link to={rfqPath(draft.id)} className={cn(buttonVariants({ variant: "ghost" }), "w-full sm:w-auto")}>
                    {t("buyer.rfq.form.openDraft")}
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div
        className="sticky z-30 -mx-4 mt-6 flex flex-wrap gap-2 border-t border-border bg-card px-4 py-3 md:static md:mx-0 md:border-0 md:bg-transparent md:px-0"
        style={{ bottom: "var(--shell-bottom-offset, 0px)" }}
      >
        <Button type="button" variant="outline" className="flex-1 md:flex-none" onClick={back} disabled={busy || (!!draft && index === STEPS.length - 1)}>
          <IconArrowLeft aria-hidden="true" />
          {index === 0 ? t("common.actions.cancel") : t("common.actions.back")}
        </Button>
        {!isFormal && step === "price" ? (
          <Button type="button" variant="success" className="flex-[2] md:flex-none" onClick={submitBulk} disabled={busy}>
            {busy ? <IconLoader2 aria-hidden="true" className="animate-spin" /> : <IconCheck aria-hidden="true" />}
            {busy ? t("buyer.a3.requests.posting") : t("buyer.a3.requests.submitBulk")}
          </Button>
        ) : step !== "docs" ? (
          <Button type="button" className="flex-[2] md:flex-none" onClick={next}>
            {t("common.actions.next")}
            <IconArrowRight aria-hidden="true" />
          </Button>
        ) : (
          <Button type="button" variant="success" className="flex-[2] md:flex-none" onClick={submit} disabled={busy}>
            {busy ? <IconLoader2 aria-hidden="true" className="animate-spin" /> : <IconCheck aria-hidden="true" />}
            {busy ? t("buyer.rfq.form.sending") : draft ? t("buyer.rfq.form.retrySend") : t("buyer.rfq.form.submit")}
          </Button>
        )}
      </div>
    </div>
  );
}

export default BuyerRfqNew;

/**
 * New request for quotes (a small tender): full-screen steps — what, where and
 * when, price and details, documents and a final check. Saved as a draft,
 * documents uploaded with progress, then sent to farmers (publish).
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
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
import { showSuccess } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { getCounties } from "@/services/locationsService";
import { createRfq, publishRfq, uploadRfqDocument, type Rfq } from "@/services/rfqService";
import { DocumentPicker } from "@/components/tender/Documents";
import { uploadPicked, type PickedFile } from "@/components/tender/upload";
import { ChoiceGroup } from "./shared/ChoiceGroup";
import { errorText, useBuyerLabels } from "./shared/ui";
import { BUYER_RFQS, rfqPath } from "./shared/rfq";
import "@/i18n/ns/buyer";

const STEPS = ["what", "where", "price", "docs"] as const;
type Step = (typeof STEPS)[number];
const VARIETIES = ["KENYA", "KABODE", "SPK004", "OTHER"] as const;
const GRADES = ["ANY", "A", "B", "C"] as const;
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
  const today = nairobiToday();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  const [step, setStep] = useState<Step>("what");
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
  const minNeeded = addDays(today, 2);
  const errors: Record<Step, string | null> = {
    what: kgNum > 0 ? null : t("buyer.rfq.form.kgRequired"),
    where: !place.trim()
      ? t("buyer.rfq.form.placeRequired")
      : !neededBy || neededBy < minNeeded
        ? t("buyer.rfq.form.neededRequired")
        : !closesOn || closesOn < today
          ? t("buyer.rfq.form.closesRequired")
          : closesOn >= neededBy
            ? t("buyer.rfq.form.closesBeforeNeeded")
            : null,
    price: price && !(priceNum > 0) ? t("buyer.rfq.form.priceInvalid") : null,
    docs: null,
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
  const back = () => (index === 0 ? navigate(BUYER_RFQS) : setStep(STEPS[index - 1]));

  const finish = async (rfq: Rfq) => {
    await publishRfq(rfq.id);
    showSuccess(t("buyer.rfq.form.sent"));
    announce(t("buyer.rfq.form.sent"));
    navigate(rfqPath(rfq.id), { replace: true });
  };

  const sendFiles = async (rfq: Rfq, list: PickedFile[]) => uploadPicked(list, setFiles, (file, onProgress) => uploadRfqDocument(rfq.id, file, onProgress), t);

  const submit = async () => {
    const bad = STEPS.find((s) => errors[s]);
    if (bad) {
      setTried((p) => ({ ...p, [bad]: true }));
      setStep(bad);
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
          productType: "FRESH_ROOTS",
          publish: false,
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
      <PageHeader title={t("buyer.rfq.form.title")} back={{ to: BUYER_RFQS, label: t("buyer.rfq.title") }} />

      <div className="mb-4">
        <p className="text-sm font-semibold text-muted-foreground">{t("buyer.rfq.form.stepOf", { current: index + 1, total: STEPS.length })}</p>
        <div className="mt-2 grid grid-cols-4 gap-1" aria-hidden="true">
          {STEPS.map((s, i) => (
            <span key={s} className={cn("h-1.5 rounded-full", i <= index ? "bg-primary" : "bg-border")} />
          ))}
        </div>
        <h2 ref={headingRef} tabIndex={-1} className="mt-3 text-2xl font-bold outline-none">
          {t(`buyer.rfq.form.steps.${step}`)}
        </h2>
      </div>

      <div className="flex flex-col gap-5">
        {step === "what" && (
          <>
            <Field>
              <FieldLabel>{t("buyer.rfq.form.variety")}</FieldLabel>
              <OptionSelect value={variety} onValueChange={setVariety} options={VARIETIES.map((v) => ({ value: v, label: labels.variety(v) }))} />
            </Field>
            <ChoiceGroup<(typeof GRADES)[number]>
              legend={t("buyer.rfq.form.grade")}
              value={grade}
              onChange={setGrade}
              columns={2}
              choices={GRADES.map((g) => ({ value: g, label: g === "ANY" ? t("buyer.rfq.form.anyGrade") : t(`buyer.gradeShort.${g}`) }))}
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
            {counties.length > 0 && (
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
                  if (e.target.value && (!closesOn || closesOn >= e.target.value)) {
                    const suggested = addDays(e.target.value, -2);
                    setClosesOn(suggested < today ? today : suggested);
                  }
                }}
              />
              {show("where") === t("buyer.rfq.form.neededRequired") && <FieldError>{show("where")}</FieldError>}
            </Field>
            <Field>
              <FieldLabel>{t("buyer.rfq.form.closesOn")}</FieldLabel>
              <Input type="date" min={today} max={neededBy ? addDays(neededBy, -1) : undefined} value={closesOn} onChange={(e) => setClosesOn(e.target.value)} />
              <FieldDescription>{t("buyer.rfq.form.closesHint")}</FieldDescription>
              {(show("where") === t("buyer.rfq.form.closesRequired") || show("where") === t("buyer.rfq.form.closesBeforeNeeded")) && (
                <FieldError>{show("where")}</FieldError>
              )}
            </Field>
          </>
        )}

        {step === "price" && (
          <>
            <Field>
              <FieldLabel>{t("buyer.rfq.form.price")}</FieldLabel>
              <Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))} />
              <FieldDescription>{t("buyer.rfq.form.priceHint")}</FieldDescription>
              {show("price") && <FieldError>{show("price")}</FieldError>}
            </Field>
            <Field>
              <FieldLabel>{t("buyer.rfq.form.description")}</FieldLabel>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} maxLength={2000} />
              <FieldDescription>{t("buyer.rfq.form.descriptionHint")}</FieldDescription>
            </Field>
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
        {step !== "docs" ? (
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

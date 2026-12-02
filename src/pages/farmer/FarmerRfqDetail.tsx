/**
 * One request for quotes (farmer): what the buyer wants, their documents
 * (secure download), and your quote — send, change or withdraw while it is
 * open; see the result after (won → order).
 */
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { IconCalendar, IconClock, IconLoader2, IconMapPin, IconTrophy } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonCard } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { Money } from "@/components/ui/money";
import { Sheet } from "@/components/ui/sheet";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useFormat, useT } from "@/i18n";
import { PATHS } from "@/lib/navigation";
import { nairobiToday } from "@/lib/format";
import { announce } from "@/lib/announce";
import { showError, showSuccess } from "@/lib/toast";
import { personName } from "@/services/farmerService";
import {
  getRfq,
  rfqIsOpen,
  submitQuote,
  updateQuote,
  uploadQuoteDocument,
  withdrawQuote,
  type Quote,
  type Rfq,
} from "@/services/rfqService";
import { DocumentList, DocumentPicker } from "@/components/tender/Documents";
import { uploadPicked, type PickedFile } from "@/components/tender/upload";
import { actionError, markFarmerActionDone, parsePositive, useLoad, useVarietyLabel } from "@/components/farmer/farmer-utils";
import { focusFirstError } from "@/lib/focus-first-error";
import "@/i18n/ns/farmer";

const MAX_QUOTE_DOCS = 3;

export function FarmerRfqDetail() {
  const { id = "" } = useParams();
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const { data: rfq, error, reload } = useLoad((signal) => getRfq(id, signal), [id]);
  const [params, setParams] = useSearchParams();
  // "Send your price" on the list opens this page with ?quote=1: the quote sheet opens once loaded.
  const [autoQuote, setAutoQuote] = useState(() => params.get("quote") === "1");
  const [quoting, setQuoting] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  useEffect(() => {
    if (params.get("quote") !== "1") return;
    const next = new URLSearchParams(params);
    next.delete("quote");
    setParams(next, { replace: true });
  }, [params, setParams]);

  const back = { to: `${PATHS.farmerSell}#sell-requests`, label: t("farmer.a3.looking.title") };
  if (error && !rfq) {
    return (
      <div className="mx-auto w-full max-w-2xl">
        <PageHeader title={t("farmer.rfq.detailTitle")} back={back} />
        <ErrorState error={error} message={t("farmer.common.loadFailed")} onRetry={reload} />
      </div>
    );
  }
  if (!rfq) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-3" aria-busy="true">
        <PageHeader title={t("farmer.rfq.detailTitle")} back={back} />
        <SkeletonCard />
      </div>
    );
  }

  const open = rfqIsOpen(rfq);
  const mine = rfq.myQuote && rfq.myQuote.status !== "WITHDRAWN" ? rfq.myQuote : null;
  const canEdit = open && mine?.status === "SUBMITTED";
  const canQuote = open && !mine;
  const buyer = personName(rfq.buyer) || t("farmer.common.buyer");

  return (
    <div className="mx-auto w-full max-w-2xl pb-28 md:pb-0">
      <PageHeader title={t("farmer.rfq.wants", { name: buyer, kg: f.kg(rfq.quantityKg), variety: variety(rfq.variety) })} back={back} />

      <div className="flex flex-col gap-6">
        <section aria-labelledby="frfq-what" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
          <h2 id="frfq-what" className="sr-only">
            {t("farmer.rfq.detailTitle")}
          </h2>
          <div>
            <StatusChip kind="rfq" status={rfq.status} />
          </div>
          <ul className="flex flex-col gap-1.5 text-base">
            {rfq.qualityGrade && <li>{t("farmer.sell.requestGrade", { grade: rfq.qualityGrade })}</li>}
            {rfq.targetPricePerKg ? <li className="font-semibold">{t("farmer.rfq.target", { price: f.pricePerKg(rfq.targetPricePerKg) })}</li> : null}
            {rfq.closesAt && (
              <li className="flex items-center gap-2">
                <IconClock aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                {open ? t("farmer.rfq.closes", { date: f.date(rfq.closesAt) }) : t("farmer.rfq.closed", { date: f.date(rfq.closesAt) })}
              </li>
            )}
            {rfq.neededBy && (
              <li className="flex items-center gap-2">
                <IconCalendar aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                {t("farmer.rfq.neededBy", { date: f.date(rfq.neededBy) })}
              </li>
            )}
            {(rfq.deliveryPlace || rfq.county) && (
              <li className="flex items-center gap-2">
                <IconMapPin aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 break-words">{[rfq.deliveryPlace, rfq.county].filter(Boolean).join(", ")}</span>
              </li>
            )}
          </ul>
          {rfq.description && (
            <div>
              <h3 className="text-base font-semibold">{t("farmer.rfq.details")}</h3>
              <p className="text-base break-words whitespace-pre-line">{rfq.description}</p>
            </div>
          )}
          {rfq.terms && (
            <div>
              <h3 className="text-base font-semibold">{t("farmer.rfq.terms")}</h3>
              <p className="text-base break-words whitespace-pre-line">{rfq.terms}</p>
            </div>
          )}
        </section>

        <section aria-labelledby="frfq-docs" className="flex flex-col gap-3">
          <h2 id="frfq-docs" className="text-xl font-bold">
            {t("farmer.rfq.docsTitle")}
          </h2>
          <DocumentList label={t("farmer.rfq.docsTitle")} documents={rfq.documents ?? []} emptyText={t("farmer.rfq.noDocs")} />
        </section>

        <section aria-labelledby="frfq-mine" className="flex flex-col gap-3">
          <h2 id="frfq-mine" className="text-xl font-bold">
            {t("farmer.rfq.myQuoteTitle")}
          </h2>
          {mine ? (
            <MyQuote quote={mine} />
          ) : (
            <p className="rounded-xl border border-border bg-card p-4 text-base text-muted-foreground">
              {open ? t("farmer.rfq.noQuoteYet") : t("farmer.rfq.closedNoQuote")}
            </p>
          )}
          {canEdit && (
            <Button variant="destructive-outline" className="w-full sm:w-auto sm:self-start" onClick={() => setWithdrawing(true)}>
              {t("farmer.rfq.withdraw")}
            </Button>
          )}
        </section>
      </div>

      {(canQuote || canEdit) && (
        <div
          className="fixed inset-x-0 z-30 border-t border-border bg-card px-4 py-3 md:static md:mt-6 md:border-0 md:bg-transparent md:px-0"
          style={{ bottom: "var(--shell-bottom-offset, 0px)" }}
        >
          <div className="mx-auto max-w-2xl">
            <Button size="lg" className="w-full md:w-auto" onClick={() => setQuoting(true)}>
              {canEdit ? t("farmer.rfq.change") : t("farmer.a3.looking.sendPrice")}
            </Button>
          </div>
        </div>
      )}

      {(quoting || (autoQuote && canQuote)) && (
        <QuoteSheet
          rfq={rfq}
          quote={canEdit ? mine : null}
          onClose={() => {
            setQuoting(false);
            setAutoQuote(false);
          }}
          onSaved={() => {
            // Keep the sheet that opened from ?quote=1 (e.g. to retry a file) once the quote exists.
            if (autoQuote) {
              setQuoting(true);
              setAutoQuote(false);
            }
            reload();
          }}
        />
      )}
      {withdrawing && mine && <WithdrawSheet quote={mine} onClose={() => setWithdrawing(false)} onDone={reload} />}
    </div>
  );
}

function MyQuote({ quote }: { quote: Quote }) {
  const t = useT();
  const f = useFormat();
  const total = quote.totalAmount ?? Math.round(quote.pricePerKg * quote.quantityKg * 100) / 100;
  return (
    <div className={quote.status === "AWARDED" ? "flex flex-col gap-3 rounded-xl border-2 border-success bg-card p-4" : "flex flex-col gap-3 rounded-xl border border-border bg-card p-4"}>
      <div>
        <StatusChip kind="quote" status={quote.status} />
      </div>
      <dl className="grid grid-cols-2 gap-3">
        <div>
          <dt className="text-sm text-muted-foreground">{t("farmer.rfq.quotePrice")}</dt>
          <dd>
            <Money amount={quote.pricePerKg} perKg size="md" />
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">{t("farmer.rfq.quoteKg")}</dt>
          <dd className="text-xl font-bold tabular-nums">{f.kg(quote.quantityKg)}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">{t("farmer.order.total")}</dt>
          <dd>
            <Money amount={total} size="md" />
          </dd>
        </div>
        {quote.availableDate && (
          <div>
            <dt className="text-sm text-muted-foreground">{t("farmer.rfq.quoteReady")}</dt>
            <dd className="text-base font-semibold">{f.date(quote.availableDate)}</dd>
          </div>
        )}
        {quote.notes && (
          <div className="col-span-2">
            <dt className="text-sm text-muted-foreground">{t("farmer.rfq.quoteNote")}</dt>
            <dd className="text-base break-words whitespace-pre-line">{quote.notes}</dd>
          </div>
        )}
      </dl>
      {(quote.documents?.length ?? 0) > 0 && <DocumentList label={t("farmer.rfq.myDocs")} documents={quote.documents ?? []} />}
      {quote.status === "AWARDED" && (
        <div className="flex flex-col gap-2 rounded-lg bg-success-tint p-3">
          <p className="flex items-center gap-2 text-base font-bold text-success-ink">
            <IconTrophy aria-hidden="true" className="size-5 shrink-0" />
            {t("farmer.rfq.won", { kg: f.kg(quote.awardedQuantityKg ?? quote.quantityKg) })}
          </p>
          {quote.orderId && (
            <Button className="w-full sm:w-auto sm:self-start" nativeButton={false} render={<Link to={`${PATHS.farmerOrders}/${encodeURIComponent(quote.orderId)}`} />}>
              {t("farmer.rfq.openOrder")}
            </Button>
          )}
        </div>
      )}
      {quote.status === "REJECTED" && <p className="text-base text-muted-foreground">{t("farmer.rfq.notChosen")}</p>}
    </div>
  );
}

function QuoteSheet({ rfq, quote, onClose, onSaved }: { rfq: Rfq; quote: Quote | null; onClose: () => void; onSaved: () => void }) {
  const t = useT();
  const f = useFormat();
  const [price, setPrice] = useState(quote ? String(quote.pricePerKg) : rfq.targetPricePerKg ? String(rfq.targetPricePerKg) : "");
  const [kg, setKg] = useState(quote ? String(quote.quantityKg) : "");
  const [date, setDate] = useState(quote?.availableDate ? quote.availableDate.slice(0, 10) : "");
  const [note, setNote] = useState(quote?.notes ?? "");
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [savedQuote, setSavedQuote] = useState<Quote | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const today = nairobiToday();
  useEffect(() => setFileError(null), [files.length]);

  const priceNum = parsePositive(price);
  const kgNum = parsePositive(kg);
  const priceError = !priceNum ? t("farmer.common.numberRequired") : null;
  const kgError = !kgNum ? t("farmer.common.numberRequired") : kgNum > rfq.quantityKg ? t("farmer.rfq.form.tooMuch", { kg: f.kg(rfq.quantityKg) }) : null;
  const dateError = date && date < today ? t("farmer.sellForm.readyPast") : null;
  const existingDocs = quote?.documents?.length ?? 0;

  const uploadFiles = async (target: Quote) => {
    const ok = await uploadPicked(files, setFiles, (file, onProgress) => uploadQuoteDocument(target.id, file, onProgress), t);
    if (!ok) {
      setFileError(t("farmer.rfq.form.filesFailed"));
      return false;
    }
    return true;
  };

  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setTried(true);
    if (priceError || kgError || dateError) {
      focusFirstError(e.currentTarget);
      return;
    }
    setBusy(true);
    try {
      let target = savedQuote;
      if (!target) {
        const body = {
          pricePerKg: priceNum!,
          quantityKg: kgNum!,
          availableDate: date ? new Date(`${date}T12:00:00+03:00`).toISOString() : undefined,
          notes: note.trim() || undefined,
        };
        target = quote ? await updateQuote(quote.id, body) : await submitQuote(rfq.id, body);
        setSavedQuote(target);
      }
      if (!(await uploadFiles(target))) return;
      const msg = quote ? t("farmer.rfq.form.changed") : t("farmer.rfq.form.sent");
      showSuccess(msg);
      announce(msg);
      markFarmerActionDone();
      onSaved();
      onClose();
    } catch (err) {
      showError(actionError(t, err, "farmer.rfq.form.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onOpenChange={(o) => !o && !busy && onClose()} title={quote ? t("farmer.rfq.form.changeTitle") : t("farmer.rfq.form.title")}>
      <form onSubmit={save} noValidate className="flex flex-col gap-4 p-4">
        <p className="text-base">{t("farmer.rfq.form.intro", { kg: f.kg(rfq.quantityKg) })}</p>
        <Field>
          <FieldLabel>{t("farmer.rfq.form.price")}</FieldLabel>
          <Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} disabled={!!savedQuote} className="text-xl" />
          {rfq.targetPricePerKg ? <FieldDescription>{t("farmer.rfq.target", { price: f.pricePerKg(rfq.targetPricePerKg) })}</FieldDescription> : null}
          {tried && priceError && <FieldError>{priceError}</FieldError>}
        </Field>
        <Field>
          <FieldLabel>{t("farmer.rfq.form.kg")}</FieldLabel>
          <Input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} disabled={!!savedQuote} className="text-xl" />
          <FieldDescription>{t("farmer.rfq.form.kgHint", { kg: f.kg(rfq.quantityKg) })}</FieldDescription>
          {tried && kgError && <FieldError>{kgError}</FieldError>}
        </Field>
        <Field>
          <FieldLabel>{t("farmer.rfq.form.date")}</FieldLabel>
          <Input type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} disabled={!!savedQuote} />
          <FieldDescription>{t("farmer.rfq.form.dateHint")}</FieldDescription>
          {tried && dateError && <FieldError>{dateError}</FieldError>}
        </Field>
        <Field>
          <FieldLabel>{t("farmer.rfq.form.note")}</FieldLabel>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={1000} disabled={!!savedQuote} />
        </Field>
        {existingDocs < MAX_QUOTE_DOCS && (
          <DocumentPicker
            files={files}
            onChange={setFiles}
            max={MAX_QUOTE_DOCS}
            already={existingDocs}
            disabled={busy}
            legend={t("farmer.rfq.form.docs")}
            hint={t("farmer.rfq.form.docsHint")}
          />
        )}
        {priceNum && kgNum && !kgError ? (
          <p className="text-base font-semibold">{t("farmer.rfq.form.total", { total: f.money(Math.round(priceNum * kgNum * 100) / 100) })}</p>
        ) : null}
        {fileError && (
          <p role="alert" className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">
            {fileError}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy && <IconLoader2 aria-hidden="true" className="animate-spin" />}
          {savedQuote ? t("farmer.rfq.form.retryFiles") : quote ? t("farmer.rfq.form.saveChange") : t("farmer.rfq.form.submit")}
        </Button>
        {savedQuote && (
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => {
              onSaved();
              onClose();
            }}
          >
            {t("farmer.rfq.form.finishWithout")}
          </Button>
        )}
      </form>
    </Sheet>
  );
}

function WithdrawSheet({ quote, onClose, onDone }: { quote: Quote; onClose: () => void; onDone: () => void }) {
  const t = useT();
  const f = useFormat();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      await withdrawQuote(quote.id);
      showSuccess(t("farmer.rfq.withdrawn"));
      announce(t("farmer.rfq.withdrawn"));
      onDone();
      onClose();
    } catch (e) {
      showError(actionError(t, e, "farmer.rfq.withdrawFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open onOpenChange={(o) => !o && !busy && onClose()} title={t("farmer.rfq.withdrawTitle")}>
      <div className="flex flex-col gap-4 p-4">
        <p className="text-base">{t("farmer.rfq.withdrawBody", { kg: f.kg(quote.quantityKg), price: f.pricePerKg(quote.pricePerKg) })}</p>
        <Button variant="destructive" size="lg" className="w-full" onClick={run} disabled={busy}>
          {busy && <IconLoader2 aria-hidden="true" className="animate-spin" />}
          {t("farmer.rfq.withdrawConfirm")}
        </Button>
        <Button variant="outline" className="w-full" onClick={onClose} disabled={busy}>
          {t("farmer.rfq.keepQuote")}
        </Button>
      </div>
    </Sheet>
  );
}

export default FarmerRfqDetail;

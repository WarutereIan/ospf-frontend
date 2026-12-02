/**
 * One request for quotes (buyer): details and documents, quotes compared as
 * cards (sort by price, rating, kg, newest), award one or more farmers (part
 * of their kg allowed) with a confirm sheet → orders. Close / cancel / send.
 */
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { IconCalendar, IconClock, IconMapPin, IconStarFilled, IconUser } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonCard } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { Money } from "@/components/ui/money";
import { Sheet } from "@/components/ui/sheet";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useLoad } from "@/hooks/useLoad";
import { useFormat, useT } from "@/i18n";
import { announce } from "@/lib/announce";
import { showSuccess } from "@/lib/toast";
import { cn } from "@/lib/utils";
import {
  awardRfq,
  cancelRfq,
  closeRfq,
  finishAward,
  deleteDocument,
  getQuotes,
  getRfq,
  isMissingEndpoint,
  publishRfq,
  quoteIsLive,
  rfqCanAward,
  rfqClosedEarly,
  rfqIsOpen,
  uploadRfqDocument,
  type Quote,
  type QuoteSort,
  type Rfq,
} from "@/services/rfqService";
import { DocumentList, DocumentPicker } from "@/components/tender/Documents";
import { uploadPicked, type PickedFile } from "@/components/tender/upload";
import { ChoiceGroup } from "./shared/ChoiceGroup";
import { errorText, useBuyerLabels } from "./shared/ui";
import { orderPath } from "./shared/stage";
import { BUYER_RFQS } from "./shared/rfq";
import { serverErrorText } from "@/lib/server-errors";
import "@/i18n/ns/buyer";

const SHEET_CLASS = "md:mx-auto md:max-w-xl md:rounded-xl md:bottom-4";
const SORTS: QuoteSort[] = ["price", "rating", "kg", "newest"];
const MAX_DOCS = 5;
const round2 = (n: number) => Math.round(n * 100) / 100;

function sortQuotes(list: Quote[], sort: QuoteSort): Quote[] {
  const out = [...list];
  if (sort === "price") out.sort((a, b) => a.pricePerKg - b.pricePerKg);
  else if (sort === "rating") out.sort((a, b) => Number(b.farmer?.rating ?? 0) - Number(a.farmer?.rating ?? 0));
  else if (sort === "kg") out.sort((a, b) => b.quantityKg - a.quantityKg);
  else out.sort((a, b) => Date.parse(b.createdAt ?? "") - Date.parse(a.createdAt ?? ""));
  return out;
}

export function BuyerRfqDetail() {
  const { id = "" } = useParams();
  const t = useT();
  const f = useFormat();
  const labels = useBuyerLabels();
  const rfq = useLoad(() => getRfq(id), [id]);
  const [sort, setSort] = useState<QuoteSort>("price");
  const quotes = useLoad(async () => {
    try {
      return await getQuotes(id, sort);
    } catch (e) {
      if (!isMissingEndpoint(e)) throw e;
      return null; // older backend: use the quotes embedded in the request
    }
  }, [id, sort]);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState(false);
  const [sheet, setSheet] = useState<"close" | "cancel" | "publish" | "finish" | null>(null);
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [madeOrders, setMadeOrders] = useState<Array<{ id: string; orderNumber: string }>>([]);

  const reloadAll = () => {
    rfq.reload();
    quotes.reload();
  };

  const r = rfq.data;
  const quoteList = useMemo(() => sortQuotes(quotes.data ?? r?.responses ?? [], sort), [quotes.data, r?.responses, sort]);
  const canAward = !!r && rfqCanAward(r);
  const awardable = quoteList.filter((q) => quoteIsLive(q) && q.status !== "AWARDED");
  const chosen = awardable.filter((q) => picked[q.id] !== undefined);
  const chosenKg = chosen.reduce((s, q) => s + (Number(picked[q.id]) || 0), 0);

  if (rfq.error && !r) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <PageHeader title={t("buyer.rfq.detail.title")} back={{ to: BUYER_RFQS, label: t("buyer.requests.title") }} />
        <ErrorState error={rfq.error} message={t("buyer.rfq.detail.loadFailed")} onRetry={rfq.reload} />
      </div>
    );
  }
  if (!r) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3" aria-busy="true">
        <PageHeader title={t("buyer.rfq.detail.title")} back={{ to: BUYER_RFQS, label: t("buyer.requests.title") }} />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  const title = `${f.kg(r.quantityKg)} · ${labels.variety(r.variety)}${r.qualityGrade ? ` · ${labels.grade(r.qualityGrade)}` : ""}`;
  const editableDocs = r.status === "DRAFT" || r.status === "PUBLISHED";
  const docCount = r.documents?.length ?? 0;
  const open = rfqIsOpen(r);

  const uploadNew = async (list: PickedFile[]) => {
    setUploading(true);
    const ok = await uploadPicked(list, setFiles, (file, onProgress) => uploadRfqDocument(r.id, file, onProgress), t);
    setUploading(false);
    if (ok) {
      setFiles([]);
      showSuccess(t("buyer.rfq.detail.docsAdded"));
    }
    rfq.reload();
  };

  return (
    <div className="mx-auto w-full max-w-3xl pb-28 md:pb-0">
      <PageHeader title={title} description={r.rfqNumber ?? undefined} back={{ to: BUYER_RFQS, label: t("buyer.requests.title") }} />

      <div className="flex flex-col gap-6">
        <section aria-labelledby="rfq-summary" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
          <h2 id="rfq-summary" className="sr-only">
            {t("buyer.rfq.detail.summary")}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <StatusChip kind="rfq" status={r.status} />
          </div>
          <ul className="flex flex-col gap-1.5 text-base">
            {r.closesAt && (
              <li className="flex items-center gap-2">
                <IconClock aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                {open
                  ? t("buyer.rfq.closesOn", { date: f.date(r.closesAt) })
                  : rfqClosedEarly(r)
                    ? t("buyer.a3.requests.closedEarly")
                    : t("buyer.rfq.closedOn", { date: f.date(r.closesAt) })}
              </li>
            )}
            {(r.awardedKg ?? 0) > 0 && (
              <li className="font-semibold">
                {t("buyer.a3.requests.awardedOf", { kg: f.kg(r.awardedKg ?? 0), total: f.kg(r.quantityKg) })}
                {(r.awardedKg ?? 0) < r.quantityKg && ` · ${t("buyer.a3.requests.stillNeeded", { kg: f.kg(r.quantityKg - (r.awardedKg ?? 0)) })}`}
              </li>
            )}
            {r.neededBy && (
              <li className="flex items-center gap-2">
                <IconCalendar aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                {t("buyer.rfq.neededBy", { date: f.date(r.neededBy) })}
              </li>
            )}
            {(r.deliveryPlace || r.county) && (
              <li className="flex items-center gap-2">
                <IconMapPin aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 break-words">{[r.deliveryPlace, r.county].filter(Boolean).join(", ")}</span>
              </li>
            )}
            {r.targetPricePerKg ? <li className="font-semibold">{t("buyer.rfq.targetPrice", { price: f.pricePerKg(r.targetPricePerKg) })}</li> : null}
          </ul>
          {r.description && (
            <div>
              <h3 className="text-base font-semibold">{t("buyer.rfq.detail.description")}</h3>
              <p className="text-base break-words whitespace-pre-line">{r.description}</p>
            </div>
          )}
          {r.status === "DRAFT" && (
            <div className="flex flex-col gap-2 rounded-lg bg-warning-tint p-3">
              <p className="text-base font-semibold text-warning-ink">{t("buyer.rfq.detail.draftNote")}</p>
              <Button className="w-full sm:w-auto sm:self-start" onClick={() => setSheet("publish")}>
                {t("buyer.rfq.detail.publish")}
              </Button>
            </div>
          )}
        </section>

        <section aria-labelledby="rfq-docs" className="flex flex-col gap-3">
          <h2 id="rfq-docs" className="text-xl font-bold">
            {t("buyer.rfq.detail.docsTitle")}
          </h2>
          <DocumentList
            label={t("buyer.rfq.detail.docsTitle")}
            documents={r.documents ?? []}
            emptyText={t("buyer.rfq.detail.noDocs")}
            onRemove={
              editableDocs
                ? async (doc) => {
                    try {
                      await deleteDocument(doc.id);
                      showSuccess(t("buyer.rfq.detail.docRemoved"));
                      rfq.reload();
                    } catch (e) {
                      announce(errorText(t, e, "buyer.rfq.detail.docRemoveFailed"), "assertive");
                    }
                  }
                : undefined
            }
          />
          {editableDocs && docCount < MAX_DOCS && (
            <div className="flex flex-col gap-2">
              <DocumentPicker files={files} onChange={setFiles} max={MAX_DOCS} already={docCount} disabled={uploading} legend={t("buyer.rfq.detail.addDocs")} onRetry={() => uploadNew(files)} />
              {files.some((x) => !x.problem && x.state !== "done") && (
                <Button className="w-full sm:w-auto sm:self-start" onClick={() => uploadNew(files)} disabled={uploading}>
                  {uploading ? t("buyer.rfq.detail.uploading") : t("buyer.rfq.detail.uploadDocs")}
                </Button>
              )}
            </div>
          )}
        </section>

        {madeOrders.length > 0 && (
          <section aria-labelledby="rfq-made" className="flex flex-col gap-2 rounded-xl border-2 border-success bg-success-tint p-4">
            <h2 id="rfq-made" className="text-lg font-bold text-success-ink">
              {t("buyer.rfq.award.doneTitle", { count: madeOrders.length })}
            </h2>
            <p className="text-base">{t("buyer.rfq.award.doneBody")}</p>
            <ul className="flex flex-wrap gap-2">
              {madeOrders.map((o) => (
                <li key={o.id}>
                  <Link to={orderPath(o.id)} className={cn(buttonVariants({ variant: "outline" }))}>
                    {o.orderNumber}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {r.status !== "DRAFT" && (
          <section aria-labelledby="rfq-quotes" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="rfq-quotes" className="text-xl font-bold">
                {t("buyer.rfq.detail.quotesTitle", { count: quoteList.length })}
              </h2>
            </div>
            {quoteList.length > 1 && (
              <div role="group" aria-label={t("buyer.rfq.detail.sortLabel")} className="flex flex-wrap gap-2">
                {SORTS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={s === sort}
                    onClick={() => setSort(s)}
                    className={cn(
                      "min-h-12 rounded-full border px-4 text-base font-semibold",
                      s === sort ? "border-primary bg-primary text-primary-foreground" : "border-input/60 bg-card hover:bg-accent",
                    )}
                  >
                    {t(`buyer.rfq.detail.sort.${s}`)}
                  </button>
                ))}
              </div>
            )}
            {canAward && awardable.length > 0 && <p className="text-base text-muted-foreground">{open ? t("buyer.rfq.detail.awardHintOpen") : t("buyer.rfq.detail.awardHint")}</p>}
            {quotes.error && !quotes.data && !r.responses ? (
              <ErrorState error={quotes.error} message={t("buyer.rfq.detail.quotesFailed")} onRetry={quotes.reload} />
            ) : quoteList.length === 0 ? (
              <EmptyState title={t("buyer.rfq.detail.noQuotes")} description={open ? t("buyer.rfq.detail.noQuotesOpen") : undefined} offlineAware={false} />
            ) : (
              <ul className="flex flex-col gap-3">
                {quoteList.map((q) => (
                  <li key={q.id}>
                    <QuoteCard
                      quote={q}
                      target={r.targetPricePerKg ?? null}
                      selectable={canAward && quoteIsLive(q) && q.status !== "AWARDED"}
                      kg={picked[q.id]}
                      onToggle={(on) =>
                        setPicked((p) => {
                          const next = { ...p };
                          if (on) next[q.id] = String(q.quantityKg);
                          else delete next[q.id];
                          return next;
                        })
                      }
                      onKg={(v) => setPicked((p) => ({ ...p, [q.id]: v }))}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {(r.status === "PUBLISHED" || (r.status !== "AWARDED" && r.status !== "CANCELLED")) && (
          <section aria-labelledby="rfq-manage" className="flex flex-col gap-2 border-t border-border pt-4">
            <h2 id="rfq-manage" className="text-base font-semibold">
              {t("buyer.rfq.detail.manage")}
            </h2>
            <div className="flex flex-col gap-2 sm:flex-row">
              {(r.awardedKg ?? 0) > 0 && (r.awardedKg ?? 0) < r.quantityKg && rfqCanAward(r) && (
                <Button className="w-full sm:w-auto" onClick={() => setSheet("finish")}>
                  {t("buyer.a3.finish.button")}
                </Button>
              )}
              {r.status === "PUBLISHED" && (
                <Button variant="outline" className="w-full sm:w-auto" onClick={() => setSheet("close")}>
                  {t("buyer.rfq.detail.close")}
                </Button>
              )}
              <Button variant="destructive-outline" className="w-full sm:w-auto" onClick={() => setSheet("cancel")}>
                {t("buyer.rfq.detail.cancel")}
              </Button>
            </div>
          </section>
        )}
      </div>

      {chosen.length > 0 && (
        <div
          className="fixed inset-x-0 z-30 border-t border-border bg-card px-4 py-3 md:static md:mt-6 md:border-0 md:bg-transparent md:px-0"
          style={{ bottom: "var(--shell-bottom-offset, 0px)" }}
        >
          <div className="mx-auto flex max-w-3xl flex-col gap-1">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {t("buyer.rfq.award.selected", { count: chosen.length, kg: f.kg(chosenKg), total: f.kg(r.quantityKg) })}
            </p>
            <Button className="w-full md:w-auto" onClick={() => setConfirming(true)}>
              {t("buyer.rfq.award.open", { count: chosen.length })}
            </Button>
          </div>
        </div>
      )}

      {confirming && (
        <AwardSheet
          rfq={r}
          quotes={chosen}
          kgs={picked}
          onClose={() => setConfirming(false)}
          onDone={(orders) => {
            setConfirming(false);
            setPicked({});
            setMadeOrders(orders);
            reloadAll();
          }}
        />
      )}
      <ManageSheet rfq={r} kind={sheet} onClose={() => setSheet(null)} onDone={reloadAll} />
    </div>
  );
}

function QuoteCard({
  quote,
  target,
  selectable,
  kg,
  onToggle,
  onKg,
}: {
  quote: Quote;
  target: number | null;
  selectable: boolean;
  kg: string | undefined;
  onToggle: (on: boolean) => void;
  onKg: (v: string) => void;
}) {
  const t = useT();
  const f = useFormat();
  const chosen = kg !== undefined;
  const farmer = quote.farmer?.name || t("buyer.stage.theFarmer");
  const rating = Number(quote.farmer?.rating ?? 0);
  const ratings = Number(quote.farmer?.totalRatings ?? 0);
  // "Kangundo, Machakos", not "Kangundo, Kangundo, Machakos" (ward and sub-county often share a name).
  const place = [...new Set([quote.farmer?.ward, quote.farmer?.subCounty, quote.farmer?.county].filter(Boolean).map((s) => String(s).trim()))].join(", ");
  const kgNum = Number(kg);
  const kgError = chosen && !(kgNum > 0 && kgNum <= quote.quantityKg) ? t("buyer.rfq.award.kgRange", { kg: f.kg(quote.quantityKg) }) : null;
  const total = quote.totalAmount ?? round2(quote.pricePerKg * quote.quantityKg);
  const checkId = `pick-${quote.id}`;

  return (
    <article className={cn("flex flex-col gap-3 rounded-xl bg-card p-4", chosen ? "border-2 border-primary" : "border border-border")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-lg leading-tight font-bold break-words">
            <IconUser aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            {farmer}
          </h3>
          <p className="text-sm text-muted-foreground">
            {ratings > 0 ? (
              <span className="inline-flex items-center gap-1">
                <IconStarFilled aria-hidden="true" className="size-4 text-primary" />
                {t("buyer.buy.ratingCount", { count: ratings, rating: f.number(rating, 1) })}
              </span>
            ) : (
              t("buyer.buy.noRatings")
            )}
            {place && ` · ${place}`}
          </p>
        </div>
        <StatusChip kind="quote" status={quote.status} />
      </div>
      <dl className="grid grid-cols-2 gap-3">
        <div>
          <dt className="text-sm text-muted-foreground">{t("buyer.rfq.quote.price")}</dt>
          <dd>
            <Money amount={quote.pricePerKg} perKg size="md" />
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">{t("buyer.rfq.quote.kg")}</dt>
          <dd className="text-xl font-bold tabular-nums">{f.kg(quote.quantityKg)}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">{t("buyer.rfq.quote.total")}</dt>
          <dd>
            <Money amount={total} size="md" />
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">{t("buyer.rfq.quote.available")}</dt>
          <dd className="text-base font-semibold">{quote.availableDate ? f.date(quote.availableDate) : t("buyer.rfq.quote.availableNow")}</dd>
        </div>
        {quote.notes && (
          <div className="col-span-2">
            <dt className="text-sm text-muted-foreground">{t("buyer.rfq.quote.notes")}</dt>
            <dd className="text-base break-words whitespace-pre-line">{quote.notes}</dd>
          </div>
        )}
      </dl>
      {target ? (
        <p className={cn("text-base font-semibold", quote.pricePerKg > target ? "text-warning-ink" : "text-success-ink")}>
          {quote.pricePerKg > target
            ? t("buyer.requests.offerList.overBudget", { amount: f.money(round2(quote.pricePerKg - target)) })
            : t("buyer.requests.offerList.withinBudget")}
        </p>
      ) : null}
      {(quote.documents?.length ?? 0) > 0 && <DocumentList label={t("buyer.rfq.quote.docs", { farmer })} documents={quote.documents ?? []} />}
      {quote.status === "AWARDED" && (
        <p className="text-base font-semibold text-success-ink">
          {t("buyer.rfq.quote.awardedKg", { kg: f.kg(quote.awardedQuantityKg ?? quote.quantityKg) })}
        </p>
      )}
      {quote.orderId && (
        <Link to={orderPath(quote.orderId)} className={cn(buttonVariants({ variant: "outline" }), "w-full sm:w-auto sm:self-start")}>
          {t("buyer.orderSheet.viewOrder")}
        </Link>
      )}
      {selectable && (
        <div className="flex flex-col gap-3 border-t border-border pt-3">
          <label htmlFor={checkId} className="flex min-h-12 cursor-pointer items-center gap-3 text-base font-semibold">
            <input id={checkId} type="checkbox" className="size-6 accent-[var(--primary)]" checked={chosen} onChange={(e) => onToggle(e.target.checked)} />
            {t("buyer.rfq.award.choose", { farmer })}
          </label>
          {chosen && (
            <Field>
              <FieldLabel>{t("buyer.rfq.award.kgLabel")}</FieldLabel>
              <Input inputMode="decimal" value={kg} onChange={(e) => onKg(e.target.value.replace(/[^\d.]/g, ""))} className="text-lg font-bold tabular-nums" />
              {kgError && <FieldError>{kgError}</FieldError>}
            </Field>
          )}
        </div>
      )}
    </article>
  );
}

function AwardSheet({
  rfq,
  quotes,
  kgs,
  onClose,
  onDone,
}: {
  rfq: Rfq;
  quotes: Quote[];
  kgs: Record<string, string>;
  onClose: () => void;
  onDone: (orders: Array<{ id: string; orderNumber: string }>) => void;
}) {
  const t = useT();
  const f = useFormat();
  const [how, setHow] = useState<"self_pickup" | "request_transport">("self_pickup");
  const [address, setAddress] = useState(rfq.deliveryPlace ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rows = quotes.map((q) => {
    const kg = Number(kgs[q.id]);
    return { q, kg, total: round2(kg * q.pricePerKg), bad: !(kg > 0 && kg <= q.quantityKg) };
  });
  const totalKg = rows.reduce((s, x) => s + (x.kg || 0), 0);
  const totalMoney = round2(rows.reduce((s, x) => s + (x.total || 0), 0));
  const already = rfq.awardedKg ?? 0;
  const tooMuch = totalKg + already > rfq.quantityKg + 1e-9;
  const invalid = rows.some((x) => x.bad) || tooMuch || (how === "request_transport" && !address.trim());

  const award = async () => {
    if (invalid) return;
    setBusy(true);
    setError(null);
    try {
      const res = await awardRfq(rfq.id, {
        awards: rows.map((x) => ({ responseId: x.q.id, quantityKg: x.kg })),
        fulfillmentType: how,
        deliveryAddress: how === "request_transport" ? address.trim() : undefined,
        deliveryCounty: how === "request_transport" ? (rfq.county ?? undefined) : undefined,
      });
      showSuccess(t("buyer.rfq.award.doneTitle", { count: res.orders.length || rows.length }));
      announce(t("buyer.rfq.award.doneTitle", { count: res.orders.length || rows.length }));
      onDone(res.orders);
    } catch (e) {
      setError(errorText(t, e, "buyer.rfq.award.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onOpenChange={(o) => !o && !busy && onClose()} title={t("buyer.rfq.award.title")} className={SHEET_CLASS}>
      <div className="flex flex-col gap-4 p-4">
        <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
          {rows.map(({ q, kg, total, bad }) => (
            <li key={q.id} className="flex flex-col gap-1 p-3">
              <p className="text-base font-bold break-words">{q.farmer?.name || t("buyer.stage.theFarmer")}</p>
              <p className="text-base">{t("buyer.rfq.award.row", { kg: f.kg(kg), price: f.pricePerKg(q.pricePerKg), total: f.money(total) })}</p>
              {bad && <p className="text-sm font-semibold text-destructive">{t("buyer.rfq.award.kgRange", { kg: f.kg(q.quantityKg) })}</p>}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-base text-muted-foreground">{t("buyer.rfq.award.totalLabel", { kg: f.kg(totalKg) })}</span>
          <Money amount={totalMoney} size="lg" />
        </div>
        {tooMuch && <p className="text-base font-semibold text-destructive">{t("buyer.rfq.award.tooMuch", { kg: f.kg(rfq.quantityKg - already) })}</p>}
        <ChoiceGroup<"self_pickup" | "request_transport">
          legend={t("buyer.rfq.award.howLabel")}
          value={how}
          onChange={setHow}
          choices={[
            { value: "self_pickup", label: t("buyer.rfq.award.collect") },
            { value: "request_transport", label: t("buyer.rfq.award.transport") },
          ]}
        />
        {how === "request_transport" && (
          <Field>
            <FieldLabel>{t("buyer.rfq.award.address")}</FieldLabel>
            <Input value={address} onChange={(e) => setAddress(e.target.value)} maxLength={200} />
            {!address.trim() && <FieldError>{t("buyer.rfq.form.placeRequired")}</FieldError>}
          </Field>
        )}
        <p className="text-base text-muted-foreground">{t("buyer.rfq.award.note")}</p>
        <div role="alert" aria-live="assertive">
          {error && <p className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">{error}</p>}
        </div>
        <Button className="w-full" onClick={award} disabled={busy || invalid}>
          {busy ? t("common.states.saving") : t("buyer.rfq.award.confirm", { count: rows.length })}
        </Button>
        <Button variant="outline" className="w-full" onClick={onClose} disabled={busy}>
          {t("common.actions.cancel")}
        </Button>
      </div>
    </Sheet>
  );
}

function ManageSheet({ rfq, kind, onClose, onDone }: { rfq: Rfq; kind: "close" | "cancel" | "publish" | "finish" | null; onClose: () => void; onDone: () => void }) {
  const t = useT();
  const f = useFormat();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!kind) return null;
  // "I have enough" (AUDIT3 §4): its words live in buyer.a3.finish.
  const words = (k: "title" | "body" | "confirm" | "done" | "failed") =>
    kind === "finish"
      ? t(`buyer.a3.finish.${k}`, { kg: f.kg(rfq.awardedKg ?? 0), total: f.kg(rfq.quantityKg) })
      : t(`buyer.rfq.manage.${kind}.${k}`);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      if (kind === "finish") await finishAward(rfq.id);
      else if (kind === "close") await closeRfq(rfq.id);
      else if (kind === "cancel") await cancelRfq(rfq.id, reason.trim());
      else await publishRfq(rfq.id);
      showSuccess(words("done"));
      announce(words("done"));
      onClose();
      onDone();
    } catch (e) {
      setError(kind === "finish" ? (serverErrorText(t, e) ?? words("failed")) : errorText(t, e, `buyer.rfq.manage.${kind}.failed`));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onOpenChange={(o) => !o && !busy && onClose()} title={words("title")} className={SHEET_CLASS}>
      <div className="flex flex-col gap-4 p-4">
        <p className="text-base">{words("body")}</p>
        {kind === "cancel" && (
          <Field>
            <FieldLabel>{t("buyer.rfq.manage.cancel.reason")}</FieldLabel>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500} />
          </Field>
        )}
        <div role="alert" aria-live="assertive">
          {error && <p className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">{error}</p>}
        </div>
        <Button variant={kind === "cancel" ? "destructive" : "default"} className="w-full" onClick={run} disabled={busy}>
          {busy ? t("common.states.saving") : words("confirm")}
        </Button>
        <Button variant="outline" className="w-full" onClick={onClose} disabled={busy}>
          {t("buyer.rfq.manage.keep")}
        </Button>
      </div>
    </Sheet>
  );
}

export default BuyerRfqDetail;

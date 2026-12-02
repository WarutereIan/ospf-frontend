import { useCallback, useEffect, useMemo, useState } from "react";
import { useLoad } from "@/hooks/useLoad";
import { Link, useSearchParams } from "react-router-dom";
import { IconCalendar, IconClock, IconFileInvoice, IconMapPin, IconPaperclip, IconPlus, IconRepeat, IconUsers } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusChip } from "@/components/ui/status-chip";
import { Sheet } from "@/components/ui/sheet";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { Money } from "@/components/ui/money";
import { useFormat, useT } from "@/i18n";
import { translateIn } from "@/i18n/core";
import { cn } from "@/lib/utils";
import { nairobiToday } from "@/lib/format";
import type { StatusTone } from "@/lib/status";
import { normalizeStatus } from "@/lib/status";
import { showInfo, showSuccess } from "@/lib/toast";
import { useAuth } from "@/contexts/AuthContext";
import {
  acceptOffer,
  closeSourcingRequest,
  createSourcingRequest,
  getSourcingRequests,
  personName,
  rejectOffer,
  type SourcingRequest,
  type SupplierOffer,
} from "@/services/buyerService";
import { getMyRfqs, isMissingEndpoint, rfqCanAward, rfqIsOpen, setSourcingRecurring, type RecurringAction, type Rfq } from "@/services/rfqService";
import { BUYER_REQUEST_NEW, rfqPath } from "./shared/rfq";
import { ChoiceGroup } from "./shared/ChoiceGroup";
import { errorText, useBuyerLabels } from "./shared/ui";
import { firstName, gradeLetter, orderPath } from "./shared/stage";
import "@/i18n/ns/buyer";

const SHEET_CLASS = "md:mx-auto md:max-w-xl md:rounded-xl md:bottom-4";
const REQUEST_TONE: Record<string, StatusTone> = { DRAFT: "neutral", OPEN: "info", URGENT: "warning", CLOSED: "neutral", FULFILLED: "success" };
const OFFER_TONE: Record<string, StatusTone> = { pending: "warning", accepted: "success", converted: "success", rejected: "neutral" };
const isOpen = (r: SourcingRequest) => ["OPEN", "URGENT"].includes(normalizeStatus(r.status));
const offerStatus = (o: SupplierOffer) => String(o.status ?? "pending").toLowerCase();
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

type Group = "active" | "finished";
const GROUPS: Group[] = ["active", "finished"];
/** One row of the Requests list: a bulk request (offers) or a formal quote request (RFQ, tender steps). */
type ReqItem = { kind: "bulk"; id: string; createdAt: number; r: SourcingRequest } | { kind: "formal"; id: string; createdAt: number; q: Rfq };
const groupOf = (i: ReqItem): Group =>
  i.kind === "bulk"
    ? isOpen(i.r) || normalizeStatus(i.r.status) === "DRAFT"
      ? "active"
      : "finished"
    : ["CANCELLED"].includes(i.q.status) || (i.q.status === "AWARDED" && (i.q.awardedKg ?? 0) >= i.q.quantityKg)
      ? "finished"
      : "active";

/**
 * Requests (audit round 3, decision 2): ONE list of what the buyer asked for —
 * bulk requests (farmers send offers; accept makes an order) and formal quote
 * requests (documents, closing date, compare and award kg per quote). "New
 * request" opens one step form that asks whether documents / a formal quote
 * are needed.
 */
export function SourcingRequests() {
  const t = useT();
  const f = useFormat();
  const labels = useBuyerLabels();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const group: Group = params.get("show") === "finished" ? "finished" : "active";
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [closing, setClosing] = useState<SourcingRequest | null>(null);
  const [repeating, setRepeating] = useState<SourcingRequest | null>(null);

  const { data, error, loading, reload: load } = useLoad(async () => {
    const [requests, rfqs] = await Promise.all([
      getSourcingRequests(user?.id),
      // Formal quote requests are optional: a failure must not hide the bulk requests.
      getMyRfqs().catch(() => [] as Rfq[]),
    ]);
    return { requests, rfqs };
  }, [user?.id]);
  const all = useMemo<ReqItem[]>(() => {
    if (!data) return [];
    const rows: ReqItem[] = [
      ...data.requests.map((r) => ({ kind: "bulk" as const, id: r.id, createdAt: Date.parse(r.createdAt) || 0, r })),
      ...data.rfqs.map((q) => ({ kind: "formal" as const, id: q.id, createdAt: Date.parse(q.createdAt) || 0, q })),
    ];
    return rows.sort((a, b) => b.createdAt - a.createdAt);
  }, [data]);
  const items = all.filter((i) => groupOf(i) === group);
  const counts = { active: all.filter((i) => groupOf(i) === "active").length, finished: all.filter((i) => groupOf(i) === "finished").length };

  const viewing = data?.requests.find((r) => r.id === viewingId) ?? null;
  const requestTitle = useCallback(
    (r: SourcingRequest) => {
      const parts = [f.kg(r.quantity), labels.variety(r.variety)];
      const g = labels.grade(r.qualityGrade);
      return `${parts.join(" · ")}${g ? ` · ${g}` : ""}`;
    },
    [f, labels],
  );
  const rfqTitle = (q: Rfq) => `${f.kg(q.quantityKg)} · ${labels.variety(q.variety)}${q.qualityGrade ? ` · ${labels.grade(q.qualityGrade)}` : ""}`;
  const statusChip = (r: SourcingRequest) => {
    const s = normalizeStatus(r.status);
    return <StatusChip tone={REQUEST_TONE[s] ?? "info"} label={t.dynamic(`buyer.requests.statusLabels.${s}`, undefined, t("status.unknown"))} />;
  };
  const offersLine = (r: SourcingRequest) => {
    const all = r.offers ?? [];
    const pending = all.filter((o) => offerStatus(o) === "pending").length;
    return pending > 0 ? t("buyer.requests.newOffers", { count: pending }) : t("buyer.requests.offers", { count: all.length });
  };
  /** Formal quote request: "200 of 500 kg chosen" once part is awarded, else the quote count. */
  const quotesLine = (q: Rfq) =>
    (q.awardedKg ?? 0) > 0
      ? t("buyer.a3.requests.awardedOf", { kg: f.kg(q.awardedKg ?? 0), total: f.kg(q.quantityKg) })
      : t("buyer.rfq.quoteCount", { count: q.quoteCount ?? 0 });
  const rfqNext = (q: Rfq): string | null => {
    if (q.status === "DRAFT") return t("buyer.rfq.list.draftNext");
    if (rfqCanAward(q) && (q.quoteCount ?? 0) > 0 && !rfqIsOpen(q)) return t("buyer.rfq.list.chooseNext", { count: q.quoteCount ?? 0 });
    return null;
  };
  const kindTag = (i: ReqItem) =>
    i.kind === "formal" ? (
      <StatusChip tone="neutral" icon={IconFileInvoice} label={t("buyer.a3.requests.formal")} size="sm" />
    ) : (
      <StatusChip tone="neutral" icon={IconUsers} label={t("buyer.a3.requests.bulk")} size="sm" />
    );

  const newButton = (
    <Link to={BUYER_REQUEST_NEW} className={cn(buttonVariants(), "w-full md:w-auto")}>
      <IconPlus aria-hidden="true" />
      {t("buyer.requests.new")}
    </Link>
  );

  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader title={t("buyer.requests.title")} description={t("buyer.a3.requests.description")} actions={newButton} />
      <div role="group" aria-label={t("buyer.rfq.list.groupsLabel")} className="mb-4 flex flex-wrap gap-2">
        {GROUPS.map((g) => (
          <button
            key={g}
            type="button"
            aria-pressed={g === group}
            onClick={() => setParams(g === "active" ? {} : { show: g }, { replace: true })}
            className={cn(
              "min-h-12 rounded-full border px-4 text-base font-semibold",
              g === group ? "border-primary bg-primary text-primary-foreground" : "border-input/60 bg-card text-foreground hover:bg-accent",
            )}
          >
            {t(`buyer.rfq.list.groups.${g}`)}
            {!loading && <span className={cn("ml-1.5 tabular-nums", g === group ? "" : "text-muted-foreground")}>{counts[g]}</span>}
          </button>
        ))}
      </div>
      <DataList<ReqItem>
        label={t("buyer.requests.listLabel")}
        items={items}
        getKey={(i) => `${i.kind}-${i.id}`}
        loading={loading}
        error={error}
        onRetry={load}
        empty={
          all.length === 0 ? (
            <EmptyState title={t("buyer.requests.emptyTitle")} description={t("buyer.requests.emptyBody")} action={newButton} />
          ) : (
            <EmptyState title={t("buyer.rfq.list.emptyGroup")} offlineAware={false} />
          )
        }
        columns={[
          {
            id: "what",
            header: t("buyer.requests.form.what"),
            cell: (i) =>
              i.kind === "bulk" ? (
                <span className="font-semibold">{requestTitle(i.r)}</span>
              ) : (
                <Link to={rfqPath(i.q.id)} className="font-semibold text-primary underline-offset-4 hover:underline">
                  {rfqTitle(i.q)}
                </Link>
              ),
          },
          { id: "kind", header: t("buyer.a3.requests.kind"), cell: kindTag, priority: 2 },
          { id: "by", header: t("buyer.requests.form.date"), cell: (i) => f.date(i.kind === "bulk" ? i.r.deadline : i.q.neededBy) },
          { id: "status", header: t("buyer.orders.columns.status"), cell: (i) => (i.kind === "bulk" ? statusChip(i.r) : <StatusChip kind="rfq" status={i.q.status} />) },
          { id: "offers", header: t("buyer.a3.requests.answers"), cell: (i) => (i.kind === "bulk" ? offersLine(i.r) : quotesLine(i.q)), priority: 2 },
          {
            id: "repeat",
            header: t("buyer.recurring.column"),
            cell: (i) => (i.kind === "bulk" && i.r.isRecurring ? <RepeatLine request={i.r} /> : i.kind === "formal" && i.q.isRecurring ? <RepeatLine request={i.q} /> : "—"),
            priority: 3,
          },
          {
            id: "actions",
            header: <span className="sr-only">{t("buyer.requests.seeOffers")}</span>,
            align: "right",
            cell: (i) =>
              i.kind === "formal" ? (
                <div className="flex justify-end">
                  <Link to={rfqPath(i.q.id)} className={buttonVariants({ variant: "outline" })}>
                    {t("buyer.a3.requests.seeQuotes")}
                  </Link>
                </div>
              ) : (
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setViewingId(i.r.id)}>
                    {t("buyer.requests.seeOffers")}
                  </Button>
                  {i.r.isRecurring && i.r.recurringStatus !== "STOPPED" && (
                    <Button variant="outline" onClick={() => setRepeating(i.r)}>
                      {t("buyer.recurring.manage")}
                    </Button>
                  )}
                  {isOpen(i.r) && (
                    <Button variant="ghost" onClick={() => setClosing(i.r)}>
                      {t("buyer.requests.close")}
                    </Button>
                  )}
                </div>
              ),
          },
        ]}
        renderCard={(i) => {
          if (i.kind === "formal") {
            const q = i.q;
            const step = rfqNext(q);
            return (
              <article className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
                <div className="flex flex-col gap-1">
                  <h2 className="text-lg leading-tight font-bold break-words">{rfqTitle(q)}</h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  <StatusChip kind="rfq" status={q.status} />
                  {kindTag(i)}
                </div>
                <ul className="flex flex-col gap-1.5 text-base">
                  {q.closesAt && q.status !== "AWARDED" && q.status !== "CANCELLED" && (
                    <li className="flex items-center gap-2">
                      <IconClock aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                      {rfqIsOpen(q)
                        ? t("buyer.rfq.closesOn", { date: f.date(q.closesAt) })
                        : Date.parse(q.closesAt) > Date.now()
                          ? t("buyer.a3.requests.closedEarly")
                          : t("buyer.rfq.closedOn", { date: f.date(q.closesAt) })}
                    </li>
                  )}
                  {q.neededBy && (
                    <li className="flex items-center gap-2">
                      <IconCalendar aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                      {t("buyer.requests.needBy", { date: f.date(q.neededBy) })}
                    </li>
                  )}
                  {(q.documents?.length ?? 0) > 0 && (
                    <li className="flex items-center gap-2">
                      <IconPaperclip aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                      {t("buyer.rfq.docCount", { count: q.documents?.length ?? 0 })}
                    </li>
                  )}
                  <li className="font-semibold">{quotesLine(q)}</li>
                  {q.isRecurring && (
                    <li className="flex items-center gap-2">
                      <IconRepeat aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                      <RepeatLine request={q} />
                    </li>
                  )}
                </ul>
                {step && <p className="rounded-lg bg-warning-tint px-3 py-2 text-base font-semibold text-warning-ink">{step}</p>}
                <Link to={rfqPath(q.id)} className={cn(buttonVariants({ variant: step ? "default" : "outline" }), "w-full")}>
                  {t("buyer.a3.requests.seeQuotes")}
                </Link>
              </article>
            );
          }
          const r = i.r;
          const pending = (r.offers ?? []).some((o) => offerStatus(o) === "pending");
          return (
            <article className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
              <div className="flex flex-col gap-1">
                <h2 className="text-lg leading-tight font-bold break-words">{requestTitle(r)}</h2>
                <p className="text-sm text-muted-foreground">{labels.productType(r.productType)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {statusChip(r)}
                {kindTag(i)}
              </div>
              <ul className="flex flex-col gap-1.5 text-base">
                <li className="flex items-center gap-2">
                  <IconCalendar aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                  {t("buyer.requests.needBy", { date: f.date(r.deadline) })}
                </li>
                {(r.deliveryLocation || r.deliveryRegion) && (
                  <li className="flex items-center gap-2">
                    <IconMapPin aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 break-words">{r.deliveryLocation || r.deliveryRegion}</span>
                  </li>
                )}
                {num(r.pricePerUnit) > 0 && <li>{t("buyer.requests.targetPrice", { price: f.pricePerKg(r.pricePerUnit) })}</li>}
                <li className={cn("font-semibold", pending ? "text-warning-ink" : "text-foreground")}>{offersLine(r)}</li>
                {r.isRecurring && (
                  <li className="flex items-center gap-2">
                    <IconRepeat aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                    <RepeatLine request={r} />
                  </li>
                )}
              </ul>
              <div className="flex flex-col gap-2">
                <Button variant={pending ? "default" : "outline"} className="w-full" onClick={() => setViewingId(r.id)}>
                  {t("buyer.requests.seeOffers")}
                </Button>
                {r.isRecurring && r.recurringStatus !== "STOPPED" && (
                  <Button variant="outline" className="w-full" onClick={() => setRepeating(r)}>
                    {t("buyer.recurring.manage")}
                  </Button>
                )}
                {isOpen(r) && (
                  <Button variant="ghost" className="w-full" onClick={() => setClosing(r)}>
                    {t("buyer.requests.close")}
                  </Button>
                )}
              </div>
            </article>
          );
        }}
      />

      <OffersSheet request={viewing} title={viewing ? requestTitle(viewing) : ""} onClose={() => setViewingId(null)} onChanged={load} />
      <CloseRequestSheet request={closing} onClose={() => setClosing(null)} onClosed={load} />
      <RepeatSheet request={repeating} onClose={() => setRepeating(null)} onDone={load} />
    </div>
  );
}

// ---------------------------------------------------------------- Recurring requests

type Repeat = "NONE" | "WEEKLY" | "FORTNIGHTLY" | "MONTHLY";
const REPEATS: Repeat[] = ["NONE", "WEEKLY", "FORTNIGHTLY", "MONTHLY"];

/** "Repeats weekly · next 9 Dec" / "Paused" / "Stopped". */
function RepeatLine({ request }: { request: Pick<SourcingRequest, "recurringFrequency" | "recurringStatus" | "nextCycleAt" | "recurringEndDate"> }) {
  const t = useT();
  const f = useFormat();
  const freq = request.recurringFrequency ?? "WEEKLY";
  const status = request.recurringStatus ?? "ACTIVE";
  if (status === "STOPPED") return <span>{t("buyer.recurring.stopped")}</span>;
  if (status === "PAUSED") return <span>{t("buyer.recurring.paused", { freq: t(`buyer.recurring.freq.${freq}`) })}</span>;
  return (
    <span>
      {request.nextCycleAt
        ? t("buyer.recurring.activeNext", { freq: t(`buyer.recurring.freq.${freq}`), date: f.date(request.nextCycleAt) })
        : t("buyer.recurring.active", { freq: t(`buyer.recurring.freq.${freq}`) })}
      {request.recurringEndDate ? ` · ${t("buyer.recurring.untilShort", { date: f.date(request.recurringEndDate) })}` : ""}
    </span>
  );
}

function RepeatSheet({ request, onClose, onDone }: { request: SourcingRequest | null; onClose: () => void; onDone: () => void }) {
  const t = useT();
  const [busy, setBusy] = useState<RecurringAction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmStop, setConfirmStop] = useState(false);
  useEffect(() => {
    setError(null);
    setConfirmStop(false);
  }, [request?.id]);
  if (!request) return null;
  const paused = request.recurringStatus === "PAUSED";

  const run = async (action: RecurringAction) => {
    setBusy(action);
    setError(null);
    try {
      await setSourcingRecurring(request.id, action);
      showSuccess(t(`buyer.recurring.done.${action}`));
      onClose();
      onDone();
    } catch (e) {
      setError(isMissingEndpoint(e) ? t("buyer.recurring.notAvailable") : errorText(t, e, "buyer.recurring.failed"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Sheet open onOpenChange={(o) => !o && !busy && onClose()} title={t("buyer.recurring.sheetTitle")} className={SHEET_CLASS}>
      <div className="flex flex-col gap-4 p-4">
        <p className="text-base">
          <RepeatLine request={request} />
        </p>
        <p className="text-base text-muted-foreground">{t("buyer.recurring.sheetBody")}</p>
        <div role="alert" aria-live="assertive">
          {error && <p className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">{error}</p>}
        </div>
        {confirmStop ? (
          <>
            <p className="text-base font-semibold">{t("buyer.recurring.stopConfirmBody")}</p>
            <Button variant="destructive" className="w-full" disabled={!!busy} onClick={() => run("stop")}>
              {busy === "stop" ? t("common.states.saving") : t("buyer.recurring.stopConfirm")}
            </Button>
            <Button variant="outline" className="w-full" disabled={!!busy} onClick={() => setConfirmStop(false)}>
              {t("buyer.recurring.keep")}
            </Button>
          </>
        ) : (
          <>
            <Button className="w-full" disabled={!!busy} onClick={() => run(paused ? "resume" : "pause")}>
              {busy ? t("common.states.saving") : paused ? t("buyer.recurring.resume") : t("buyer.recurring.pause")}
            </Button>
            <Button variant="destructive-outline" className="w-full" disabled={!!busy} onClick={() => setConfirmStop(true)}>
              {t("buyer.recurring.stop")}
            </Button>
          </>
        )}
      </div>
    </Sheet>
  );
}

// ---------------------------------------------------------------- Offers

function OffersSheet({ request, title, onClose, onChanged }: { request: SourcingRequest | null; title: string; onClose: () => void; onChanged: () => void }) {
  const t = useT();
  const [accepting, setAccepting] = useState<SupplierOffer | null>(null);
  const [rejecting, setRejecting] = useState<SupplierOffer | null>(null);
  const offers = useMemo(() => {
    const order: Record<string, number> = { pending: 0, accepted: 1, converted: 1, rejected: 2 };
    return [...(request?.offers ?? [])].sort((a, b) => (order[offerStatus(a)] ?? 3) - (order[offerStatus(b)] ?? 3));
  }, [request?.offers]);

  return (
    <>
      <Sheet open={!!request && !accepting && !rejecting} onOpenChange={(o) => !o && onClose()} title={t("buyer.requests.offerList.title", { title })} className={SHEET_CLASS}>
        {request && (
          <div className="flex flex-col gap-3 p-4">
            {offers.length === 0 ? (
              <EmptyState title={t("buyer.requests.offers", { count: 0 })} description={t("buyer.requests.offerList.empty")} offlineAware={false} />
            ) : (
              <ul className="flex flex-col gap-3">
                {offers.map((o) => (
                  <li key={o.id}>
                    <OfferCard offer={o} request={request} canDecide={isOpen(request)} onAccept={() => setAccepting(o)} onReject={() => setRejecting(o)} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Sheet>
      {request && (
        <AcceptOfferSheet
          offer={accepting}
          onClose={() => setAccepting(null)}
          onDone={() => {
            setAccepting(null);
            onClose();
            onChanged();
          }}
        />
      )}
      {request && (
        <RejectOfferSheet
          offer={rejecting}
          onClose={() => setRejecting(null)}
          onDone={() => {
            setRejecting(null);
            onChanged();
          }}
        />
      )}
    </>
  );
}

function OfferCard({
  offer,
  request,
  canDecide,
  onAccept,
  onReject,
}: {
  offer: SupplierOffer;
  request: SourcingRequest;
  canDecide: boolean;
  onAccept: () => void;
  onReject: () => void;
}) {
  const t = useT();
  const f = useFormat();
  const labels = useBuyerLabels();
  const farmer = personName(offer.farmer) || t("buyer.stage.theFarmer");
  const status = offerStatus(offer);
  const price = num(offer.pricePerKg);
  const qty = num(offer.quantity);
  const target = num(request.pricePerUnit) || num(request.priceRangeMax);
  const over = target > 0 ? Math.round((price - target) * 100) / 100 : 0;
  const rating = num(offer.farmer?.profile?.rating);
  const ratings = num(offer.farmer?.profile?.totalRatings);

  return (
    <article className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-lg leading-tight font-bold break-words">{farmer}</h3>
          <p className="text-sm text-muted-foreground">{ratings > 0 ? t("buyer.buy.ratingCount", { count: ratings, rating: f.number(rating, 1) }) : t("buyer.buy.noRatings")}</p>
        </div>
        <StatusChip tone={OFFER_TONE[status] ?? "info"} label={t.dynamic(`buyer.requests.offerList.statuses.${status}`, undefined, t("status.unknown"))} />
      </div>
      <dl className="grid grid-cols-2 gap-3">
        <div>
          <dt className="text-sm text-muted-foreground">{t("buyer.requests.offerList.quantity")}</dt>
          <dd className="text-xl font-bold tabular-nums">{f.kg(qty)}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">{t("buyer.requests.offerList.price")}</dt>
          <dd>
            <Money amount={price} perKg size="md" />
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">{t("buyer.requests.offerList.total")}</dt>
          <dd>
            <Money amount={Math.round(price * qty * 100) / 100} size="md" />
          </dd>
        </div>
        {gradeLetter(offer.qualityGrade) && (
          <div>
            <dt className="text-sm text-muted-foreground">{t("buyer.requests.offerList.grade")}</dt>
            <dd className="text-base font-semibold">{labels.grade(offer.qualityGrade)}</dd>
          </div>
        )}
        {offer.deliveryDate && (
          <div className="col-span-2">
            <dt className="text-sm text-muted-foreground">{t("buyer.requests.offerList.delivery")}</dt>
            <dd className="text-base font-semibold">{f.date(offer.deliveryDate)}</dd>
          </div>
        )}
        <div className="col-span-2">
          <dt className="text-sm text-muted-foreground">{t("buyer.requests.offerList.notes")}</dt>
          <dd className={cn("text-base break-words", !offer.notes && "text-muted-foreground")}>{offer.notes || t("buyer.requests.offerList.noNotes")}</dd>
        </div>
      </dl>
      {target > 0 && (
        <p className={cn("text-base font-semibold", over > 0 ? "text-warning-ink" : "text-success-ink")}>
          {over > 0 ? t("buyer.requests.offerList.overBudget", { amount: f.money(over) }) : t("buyer.requests.offerList.withinBudget")}
        </p>
      )}
      {status === "rejected" && offer.rejectionReason && <p className="text-base text-muted-foreground">{t("buyer.requests.offerList.rejectedWhy", { reason: offer.rejectionReason })}</p>}
      {(status === "converted" || status === "accepted") && offer.orderId && (
        <Link to={orderPath(offer.orderId)} className={cn(buttonVariants({ variant: "outline" }), "w-full sm:w-auto")}>
          {t("buyer.orderSheet.viewOrder")}
        </Link>
      )}
      {status === "pending" && canDecide && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button className="w-full sm:flex-1" onClick={onAccept}>
            {t("buyer.requests.offerList.accept")}
          </Button>
          <Button variant="destructive-outline" className="w-full sm:flex-1" onClick={onReject}>
            {t("buyer.requests.offerList.reject")}
          </Button>
        </div>
      )}
    </article>
  );
}

function AcceptOfferSheet({ offer, onClose, onDone }: { offer: SupplierOffer | null; onClose: () => void; onDone: () => void }) {
  const t = useT();
  const f = useFormat();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setError(null), [offer?.id]);
  if (!offer) return null;
  const farmer = firstName(personName(offer.farmer)) || t("buyer.stage.theFarmer");
  const qty = num(offer.quantity);
  const price = num(offer.pricePerKg);

  const accept = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = (await acceptOffer(offer.id)) as { order?: { orderNumber?: string } | null } | null;
      const ref = res?.order?.orderNumber;
      showSuccess(ref ? t("buyer.requests.accept.done", { ref }) : t("buyer.requests.accept.doneNoRef"));
      onDone();
    } catch (err) {
      setError(errorText(t, err, "buyer.requests.accept.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={t("buyer.requests.accept.title", { farmer })} className={SHEET_CLASS}>
      <div className="flex flex-col gap-4 p-4">
        <p className="text-base">
          {t("buyer.requests.accept.body", { farmer, kg: f.kg(qty), price: f.money(price), total: f.money(Math.round(qty * price * 100) / 100) })}
        </p>
        <div role="alert" aria-live="assertive">
          {error && <p className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">{error}</p>}
        </div>
        <Button disabled={busy} onClick={accept} className="w-full">
          {busy ? t("common.states.saving") : t("buyer.requests.accept.confirm")}
        </Button>
        <Button variant="outline" onClick={onClose} className="w-full">
          {t("common.actions.cancel")}
        </Button>
      </div>
    </Sheet>
  );
}

type RejectReason = "price" | "quantity" | "date" | "grade" | "other";

function RejectOfferSheet({ offer, onClose, onDone }: { offer: SupplierOffer | null; onClose: () => void; onDone: () => void }) {
  const t = useT();
  const [reason, setReason] = useState<RejectReason | null>(null);
  const [other, setOther] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setReason(null);
    setOther("");
    setError(null);
  }, [offer?.id]);
  if (!offer) return null;
  const farmer = firstName(personName(offer.farmer)) || t("buyer.stage.theFarmer");

  const reject = async () => {
    setBusy(true);
    setError(null);
    try {
      // Stored for the farmer and the team in plain English; the farmer's SMS is rendered by the backend.
      const text = reason === "other" ? other.trim() : reason ? translateIn("en", `buyer.requests.reject.reasons.${reason}`) : "";
      const result = await rejectOffer(offer.id, text);
      if (result === "unsupported") {
        showInfo(t("buyer.requests.reject.unsupported"));
        onClose();
        return;
      }
      showSuccess(t("buyer.requests.reject.done", { farmer }));
      onDone();
    } catch (err) {
      setError(errorText(t, err, "buyer.requests.reject.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={t("buyer.requests.reject.title", { farmer })} className={SHEET_CLASS}>
      <div className="flex flex-col gap-4 p-4">
        <ChoiceGroup<RejectReason>
          legend={t("buyer.requests.reject.reason", { farmer })}
          value={reason}
          onChange={setReason}
          choices={(["price", "quantity", "date", "grade", "other"] as const).map((r) => ({ value: r, label: t(`buyer.requests.reject.reasons.${r}`) }))}
        />
        {reason === "other" && (
          <Field>
            <FieldLabel>{t("buyer.cancel.otherReason")}</FieldLabel>
            <Textarea value={other} onChange={(e) => setOther(e.target.value)} rows={2} maxLength={500} />
          </Field>
        )}
        <div role="alert" aria-live="assertive">
          {error && <p className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">{error}</p>}
        </div>
        <Button variant="destructive" disabled={busy} onClick={reject} className="w-full">
          {busy ? t("common.states.saving") : t("buyer.requests.reject.confirm")}
        </Button>
        <Button variant="outline" onClick={onClose} className="w-full">
          {t("common.actions.cancel")}
        </Button>
      </div>
    </Sheet>
  );
}

function CloseRequestSheet({ request, onClose, onClosed }: { request: SourcingRequest | null; onClose: () => void; onClosed: () => void }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setError(null), [request?.id]);
  return (
    <Sheet open={!!request} onOpenChange={(o) => !o && onClose()} title={t("buyer.requests.closeTitle")} className={SHEET_CLASS}>
      <div className="flex flex-col gap-4 p-4">
        <p className="text-base">{t("buyer.requests.closeBody")}</p>
        <div role="alert" aria-live="assertive">
          {error && <p className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">{error}</p>}
        </div>
        <Button
          variant="destructive"
          disabled={busy}
          className="w-full"
          onClick={async () => {
            if (!request) return;
            setBusy(true);
            setError(null);
            try {
              await closeSourcingRequest(request.id);
              showSuccess(t("buyer.requests.closed"));
              onClose();
              onClosed();
            } catch (err) {
              setError(errorText(t, err, "buyer.requests.closeFailed"));
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? t("common.states.saving") : t("buyer.requests.closeConfirm")}
        </Button>
        <Button variant="outline" onClick={onClose} className="w-full">
          {t("common.actions.cancel")}
        </Button>
      </div>
    </Sheet>
  );
}

export default SourcingRequests;

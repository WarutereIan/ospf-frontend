import { useCallback, useEffect, useMemo, useState } from "react";
import { useLoad } from "@/hooks/useLoad";
import { Link } from "react-router-dom";
import { IconCalendar, IconMapPin, IconPlus, IconRepeat } from "@tabler/icons-react";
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
import { isMissingEndpoint, setSourcingRecurring, type RecurringAction } from "@/services/rfqService";
import { ChoiceGroup } from "./shared/ChoiceGroup";
import { errorText, useBuyerLabels } from "./shared/ui";
import { firstName, gradeLetter, orderPath } from "./shared/stage";
import { HowDoI } from "@/help/HowDoI";
import "@/i18n/ns/buyer";

const SHEET_CLASS = "md:mx-auto md:max-w-xl md:rounded-xl md:bottom-4";
const REQUEST_TONE: Record<string, StatusTone> = { DRAFT: "neutral", OPEN: "info", URGENT: "warning", CLOSED: "neutral", FULFILLED: "success" };
const OFFER_TONE: Record<string, StatusTone> = { pending: "warning", accepted: "success", converted: "success", rejected: "neutral" };
const isOpen = (r: SourcingRequest) => ["OPEN", "URGENT"].includes(normalizeStatus(r.status));
const offerStatus = (o: SupplierOffer) => String(o.status ?? "pending").toLowerCase();
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** Requests: post what you need, see farmers' offers, accept (creates an order) or reject with a reason. */
export function SourcingRequests() {
  const t = useT();
  const f = useFormat();
  const labels = useBuyerLabels();
  const { user } = useAuth();
  const [creating, setCreating] = useState(false);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [closing, setClosing] = useState<SourcingRequest | null>(null);
  const [repeating, setRepeating] = useState<SourcingRequest | null>(null);

  const { data, error, loading, reload: load } = useLoad(() => getSourcingRequests(user?.id), [user?.id]);
  const requests = useMemo(() => [...(data ?? [])].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)), [data]);

  const viewing = requests.find((r) => r.id === viewingId) ?? null;
  const requestTitle = useCallback(
    (r: SourcingRequest) => {
      const parts = [f.kg(r.quantity), labels.variety(r.variety)];
      const g = labels.grade(r.qualityGrade);
      return `${parts.join(" · ")}${g ? ` · ${g}` : ""}`;
    },
    [f, labels],
  );
  const statusChip = (r: SourcingRequest) => {
    const s = normalizeStatus(r.status);
    return <StatusChip tone={REQUEST_TONE[s] ?? "info"} label={t.dynamic(`buyer.requests.statusLabels.${s}`, undefined, t("status.unknown"))} />;
  };
  const offersLine = (r: SourcingRequest) => {
    const all = r.offers ?? [];
    const pending = all.filter((o) => offerStatus(o) === "pending").length;
    return pending > 0 ? t("buyer.requests.newOffers", { count: pending }) : t("buyer.requests.offers", { count: all.length });
  };

  const newButton = (
    <Button onClick={() => setCreating(true)} className="w-full md:w-auto">
      <IconPlus aria-hidden="true" />
      {t("buyer.requests.new")}
    </Button>
  );

  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader title={t("buyer.requests.title")} description={t("buyer.requests.description")} actions={newButton} />
      <HowDoI guides={["buyer-request", "buyer-choose"]} />
      <DataList<SourcingRequest>
        label={t("buyer.requests.listLabel")}
        items={requests}
        getKey={(r) => r.id}
        loading={loading}
        error={error}
        onRetry={load}
        empty={<EmptyState title={t("buyer.requests.emptyTitle")} description={t("buyer.requests.emptyBody")} action={newButton} />}
        columns={[
          { id: "what", header: t("buyer.requests.form.what"), cell: (r) => <span className="font-semibold">{requestTitle(r)}</span> },
          { id: "by", header: t("buyer.requests.form.date"), cell: (r) => f.date(r.deadline) },
          { id: "status", header: t("buyer.orders.columns.status"), cell: statusChip },
          { id: "offers", header: t("buyer.requests.seeOffers"), cell: (r) => offersLine(r), priority: 2 },
          { id: "repeat", header: t("buyer.recurring.column"), cell: (r) => (r.isRecurring ? <RepeatLine request={r} /> : "—"), priority: 3 },
          {
            id: "actions",
            header: <span className="sr-only">{t("buyer.requests.seeOffers")}</span>,
            align: "right",
            cell: (r) => (
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setViewingId(r.id)}>
                  {t("buyer.requests.seeOffers")}
                </Button>
                {r.isRecurring && r.recurringStatus !== "STOPPED" && (
                  <Button variant="outline" onClick={() => setRepeating(r)}>
                    {t("buyer.recurring.manage")}
                  </Button>
                )}
                {isOpen(r) && (
                  <Button variant="ghost" onClick={() => setClosing(r)}>
                    {t("buyer.requests.close")}
                  </Button>
                )}
              </div>
            ),
          },
        ]}
        renderCard={(r) => {
          const pending = (r.offers ?? []).some((o) => offerStatus(o) === "pending");
          return (
            <article className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
              <div className="flex flex-col gap-1">
                <h2 className="text-lg leading-tight font-bold break-words">{requestTitle(r)}</h2>
                <p className="text-sm text-muted-foreground">{labels.productType(r.productType)}</p>
              </div>
              <div>{statusChip(r)}</div>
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

      <NewRequestSheet
        open={creating}
        onOpenChange={setCreating}
        onCreated={() => {
          setCreating(false);
          load();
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
function RepeatLine({ request }: { request: SourcingRequest }) {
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

// ---------------------------------------------------------------- New request

const VARIETIES = ["KENYA", "KABODE", "KAKAMEGA", "SPK004", "OTHER"] as const;
const PRODUCT_TYPES = ["FRESH_ROOTS", "PROCESS_GRADE", "PLANTING_VINES"] as const;

function tomorrow(): string {
  const d = new Date(`${nairobiToday()}T12:00:00+03:00`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** Two short steps: what (type, variety, grade, kg), then when/where/price. */
function NewRequestSheet({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: () => void }) {
  const t = useT();
  const f = useFormat();
  const labels = useBuyerLabels();
  const [step, setStep] = useState<1 | 2>(1);
  const [productType, setProductType] = useState<string>("FRESH_ROOTS");
  const [variety, setVariety] = useState<string>("KABODE");
  const [grade, setGrade] = useState<string>("A");
  const [kg, setKg] = useState("");
  const [date, setDate] = useState("");
  const [place, setPlace] = useState("");
  const [price, setPrice] = useState("");
  const [notes, setNotes] = useState("");
  const [repeat, setRepeat] = useState<Repeat>("NONE");
  const [until, setUntil] = useState("");
  const [tried1, setTried1] = useState(false);
  const [tried2, setTried2] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setTried1(false);
    setTried2(false);
    setError(null);
  }, [open]);

  const minDate = tomorrow();
  const kgNum = Number(kg);
  const priceNum = Number(price);
  const kgError = tried1 && !(kgNum > 0) ? t("buyer.requests.form.quantityRequired") : null;
  const dateError = tried2 && (!date || date < minDate) ? t("buyer.requests.form.dateRequired") : null;
  const placeError = tried2 && !place.trim() ? t("buyer.requests.form.placeRequired") : null;
  const priceError = tried2 && price && !(priceNum > 0) ? t("buyer.requests.form.priceInvalid") : null;
  const untilError = tried2 && repeat !== "NONE" && (!until || !date || until <= date) ? t("buyer.recurring.untilRequired") : null;

  const next = (e: React.FormEvent) => {
    e.preventDefault();
    setTried1(true);
    if (kgNum > 0) setStep(2);
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried2(true);
    setError(null);
    if (!date || date < minDate || !place.trim() || (price && !(priceNum > 0))) return;
    if (repeat !== "NONE" && (!until || until <= date)) return;
    setBusy(true);
    try {
      await createSourcingRequest({
        productType,
        variety,
        qualityGrade: grade,
        quantity: kgNum,
        deliveryDate: date,
        deliveryLocation: place.trim(),
        pricePerUnit: price ? priceNum : undefined,
        description: notes.trim() || undefined,
        ...(repeat !== "NONE"
          ? { isRecurring: true, recurringFrequency: repeat, recurringEndDate: new Date(`${until}T12:00:00+03:00`).toISOString() }
          : {}),
      });
      showSuccess(repeat !== "NONE" ? t("buyer.recurring.posted") : t("buyer.requests.form.posted"));
      setRepeat("NONE");
      setUntil("");
      setKg("");
      setDate("");
      setPlace("");
      setPrice("");
      setNotes("");
      onCreated();
    } catch (err) {
      setError(errorText(t, err, "buyer.requests.form.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t("buyer.requests.form.title")} className={SHEET_CLASS}>
      {step === 1 ? (
        <form onSubmit={next} noValidate className="flex flex-col">
          <div className="flex flex-col gap-5 p-4">
            <p className="text-sm font-semibold text-muted-foreground">{t("buyer.requests.form.what")} (1/2)</p>
            <ChoiceGroup
              legend={t("buyer.requests.form.productType")}
              value={productType}
              onChange={setProductType}
              choices={PRODUCT_TYPES.map((p) => ({ value: p, label: labels.productType(p) }))}
            />
            <Field>
              <FieldLabel>{t("buyer.requests.form.variety")}</FieldLabel>
              <OptionSelect value={variety} onValueChange={setVariety} options={VARIETIES.map((v) => ({ value: v, label: labels.variety(v) }))} />
            </Field>
            <ChoiceGroup
              legend={t("buyer.requests.form.grade")}
              value={grade}
              onChange={setGrade}
              columns={2}
              choices={(["A", "B", "C"] as const).map((g) => ({ value: g, label: t(`buyer.gradeShort.${g}`) }))}
            />
            <Field>
              <FieldLabel>{t("buyer.requests.form.quantity")}</FieldLabel>
              <Input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value.replace(/[^\d.]/g, ""))} className="text-xl font-bold tabular-nums" />
              {kgError && <FieldError>{kgError}</FieldError>}
            </Field>
          </div>
          <div className="sticky bottom-0 border-t border-border bg-card p-4">
            <Button type="submit" className="w-full">
              {t("common.actions.next")}
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={submit} noValidate className="flex flex-col">
          <div className="flex flex-col gap-5 p-4">
            <p className="text-sm font-semibold text-muted-foreground">
              {f.kg(kgNum)} · {labels.variety(variety)} · {t(`buyer.gradeShort.${grade as "A" | "B" | "C"}`)} (2/2)
            </p>
            <Field>
              <FieldLabel>{t("buyer.requests.form.date")}</FieldLabel>
              <Input type="date" min={minDate} value={date} onChange={(e) => setDate(e.target.value)} />
              {dateError && <FieldError>{dateError}</FieldError>}
            </Field>
            <Field>
              <FieldLabel>{t("buyer.requests.form.place")}</FieldLabel>
              <Input value={place} onChange={(e) => setPlace(e.target.value)} maxLength={200} />
              {placeError ? <FieldError>{placeError}</FieldError> : <FieldDescription>{t("buyer.requests.form.placeHint")}</FieldDescription>}
            </Field>
            <Field>
              <FieldLabel>{t("buyer.requests.form.price")}</FieldLabel>
              <Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))} />
              {priceError ? <FieldError>{priceError}</FieldError> : <FieldDescription>{t("buyer.requests.form.priceHint")}</FieldDescription>}
            </Field>
            <Field>
              <FieldLabel>{t("buyer.requests.form.notes")}</FieldLabel>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={1000} />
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
                <Input type="date" min={date || minDate} value={until} onChange={(e) => setUntil(e.target.value)} />
                {untilError ? <FieldError>{untilError}</FieldError> : <FieldDescription>{t("buyer.recurring.untilHint")}</FieldDescription>}
              </Field>
            )}
          </div>
          <div className="sticky bottom-0 flex flex-col gap-2 border-t border-border bg-card p-4">
            <div role="alert" aria-live="assertive">
              {error && <p className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">{error}</p>}
            </div>
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? t("buyer.requests.form.posting") : t("buyer.requests.form.submit")}
            </Button>
            <Button type="button" variant="outline" className="w-full" onClick={() => setStep(1)}>
              {t("common.actions.back")}
            </Button>
          </div>
        </form>
      )}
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

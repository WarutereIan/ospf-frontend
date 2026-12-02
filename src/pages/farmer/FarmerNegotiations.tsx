/**
 * Price offers (farmer, under "More"; Home shows the ones waiting): buyers
 * offering a price on your produce. Accept (makes the order), offer another
 * price, or decline. `/dashboard/farmer/negotiations/:id` opens one offer.
 */
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { IconArrowsExchange, IconChevronRight, IconClock, IconLoader2 } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonCard, SkeletonList } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { Money } from "@/components/ui/money";
import { Sheet } from "@/components/ui/sheet";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { useFormat, useT } from "@/i18n";
import { PATHS } from "@/lib/navigation";
import { announce } from "@/lib/announce";
import { showError, showSuccess } from "@/lib/toast";
import { personName } from "@/services/farmerService";
import {
  acceptNegotiation,
  counterOffer,
  declineNegotiation,
  getNegotiation,
  getNegotiations,
  OPEN_NEGOTIATION,
  type Negotiation,
} from "@/services/negotiationService";
import { actionError, markFarmerActionDone, parsePositive, useLoad, useVarietyLabel } from "@/components/farmer/farmer-utils";
import "@/i18n/ns/farmer";

const offerPath = (id: string) => `${PATHS.farmerOffers}/${encodeURIComponent(id)}`;

export function FarmerNegotiations() {
  const { id } = useParams();
  return id ? <OfferDetail id={id} /> : <OfferList />;
}

function OfferList() {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const { user } = useAuth();
  const { data, error, reload } = useLoad((signal) => getNegotiations(user?.id, signal), [user?.id]);
  const items = [...(data ?? [])].sort(
    (a, b) => Number(b.canAccept) - Number(a.canAccept) || Number(OPEN_NEGOTIATION.has(b.status)) - Number(OPEN_NEGOTIATION.has(a.status)) || Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col">
      <PageHeader title={t("farmer.offers.title")} description={t("farmer.offers.description")} />
      {error && !data ? (
        <ErrorState error={error} message={t("farmer.common.loadFailed")} onRetry={reload} />
      ) : !data ? (
        <SkeletonList count={2} />
      ) : items.length === 0 ? (
        <EmptyState icon={IconArrowsExchange} title={t("farmer.offers.empty")} description={t("farmer.offers.emptyBody")} />
      ) : (
        <ul aria-label={t("farmer.offers.title")} className="flex flex-col gap-3">
          {items.map((n) => (
            <li key={n.id}>
              <Link
                to={offerPath(n.id)}
                className={
                  n.canAccept
                    ? "flex flex-col gap-2 rounded-xl border-2 border-warning bg-card p-4 hover:bg-accent"
                    : "flex flex-col gap-2 rounded-xl border border-border bg-card p-4 hover:bg-accent"
                }
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 text-lg leading-snug font-bold break-words">
                    {t("farmer.offers.line", { name: personName(n.buyer) || t("farmer.common.buyer"), variety: variety(n.listing?.variety ?? "") })}
                  </p>
                  <IconChevronRight aria-hidden="true" className="mt-1 size-6 shrink-0 text-muted-foreground" />
                </div>
                <div className="flex flex-wrap gap-2">
                  <OfferChip n={n} />
                </div>
                <p className="text-base">{t("farmer.offers.current", { kg: f.kg(n.quantityKg), price: f.pricePerKg(n.pricePerKg) })}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * ONE chip, from the farmer's side (audit round 3): "Your answer is needed — answer by 4 Dec"
 * or "Waiting for Sarah", never "Waiting for an answer" next to "Your answer is needed".
 */
function OfferChip({ n }: { n: { status: string; canAccept?: boolean; expiresAt?: string | null; buyer?: Parameters<typeof personName>[0] } }) {
  const t = useT();
  const f = useFormat();
  if (!OPEN_NEGOTIATION.has(n.status)) return <StatusChip kind="negotiation" status={n.status} />;
  if (n.canAccept)
    return (
      <StatusChip
        tone="warning"
        label={n.expiresAt ? t("farmer.a3.offers.answerBy", { date: f.date(n.expiresAt) }) : t("farmer.offers.yourTurn")}
      />
    );
  return <StatusChip tone="info" label={t("farmer.a3.offers.waitingFor", { name: personName(n.buyer).split(" ")[0] || t("farmer.common.buyer") })} />;
}

function OfferDetail({ id }: { id: string }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const { user } = useAuth();
  const { data: n, error, reload } = useLoad((signal) => getNegotiation(id, user?.id, signal), [id, user?.id]);
  const [sheet, setSheet] = useState<"accept" | "counter" | "decline" | null>(null);
  const back = { to: PATHS.farmerOffers, label: t("farmer.offers.title") };

  if (error && !n) {
    return (
      <div className="mx-auto w-full max-w-2xl">
        <PageHeader title={t("farmer.offers.detailTitle")} back={back} />
        <ErrorState error={error} message={t("farmer.common.loadFailed")} onRetry={reload} />
      </div>
    );
  }
  if (!n) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-3" aria-busy="true">
        <PageHeader title={t("farmer.offers.detailTitle")} back={back} />
        <SkeletonCard />
      </div>
    );
  }

  const buyer = personName(n.buyer) || t("farmer.common.buyer");
  const open = OPEN_NEGOTIATION.has(n.status);
  const listPrice = n.listing?.pricePerKg ?? n.originalPricePerKg;

  return (
    <div className="mx-auto w-full max-w-2xl pb-28 md:pb-0">
      <PageHeader title={t("farmer.offers.line", { name: buyer, variety: variety(n.listing?.variety ?? "") })} description={n.negotiationNumber ?? undefined} back={back} />
      <div className="flex flex-col gap-6">
        <section aria-labelledby="offer-now" className={open && n.canAccept ? "flex flex-col gap-3 rounded-xl border-2 border-warning bg-card p-4" : "flex flex-col gap-3 rounded-xl border border-border bg-card p-4"}>
          <h2 id="offer-now" className="text-lg font-bold">
            {open ? (n.currentOfferBy === "BUYER" ? t("farmer.offers.buyerOffers", { name: buyer }) : t("farmer.offers.youOffered")) : t("farmer.offers.lastOffer")}
          </h2>
          <div>
            <OfferChip n={n} />
          </div>
          <dl className="grid grid-cols-2 gap-3">
            <div>
              <dt className="text-sm text-muted-foreground">{t("farmer.offers.price")}</dt>
              <dd>
                <Money amount={n.pricePerKg} perKg size="md" />
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{t("farmer.offers.kg")}</dt>
              <dd className="text-xl font-bold tabular-nums">{f.kg(n.quantityKg)}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{t("farmer.order.total")}</dt>
              <dd>
                <Money amount={Math.round(n.pricePerKg * n.quantityKg * 100) / 100} size="md" />
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{t("farmer.offers.yourPrice")}</dt>
              <dd>
                <Money amount={listPrice} perKg size="md" />
              </dd>
            </div>
          </dl>
          {open && n.canAccept && n.expiresAt && (
            <p className="flex items-center gap-2 text-base text-muted-foreground">
              <IconClock aria-hidden="true" className="size-5 shrink-0" />
              {t("farmer.offers.expires", { date: f.date(n.expiresAt), time: f.time(n.expiresAt) })}
            </p>
          )}
          {open && !n.canAccept && <p className="text-base">{t("farmer.offers.waitingBuyer", { name: buyer })}</p>}
          {n.orderId && <p className="rounded-lg bg-success-tint px-3 py-2 text-base font-semibold text-success-ink">{t("farmer.a3.offers.orderMade")}</p>}
          {n.orderId && (
            <Button className="w-full sm:w-auto sm:self-start" nativeButton={false} render={<Link to={`${PATHS.farmerOrders}/${encodeURIComponent(n.orderId)}`} />}>
              {t("farmer.offers.openOrder")}
            </Button>
          )}
        </section>

        {n.messages.length > 0 && (
          <section aria-labelledby="offer-history" className="flex flex-col gap-3">
            <h2 id="offer-history" className="text-xl font-bold">
              {t("farmer.offers.history")}
            </h2>
            <ol className="flex flex-col gap-2">
              {n.messages.map((m) => {
                const fromBuyer = String(m.senderType).toUpperCase() !== "FARMER";
                return (
                  <li key={m.id} className={fromBuyer ? "mr-8 rounded-xl bg-muted p-3" : "ml-8 rounded-xl bg-brand-orange-tint p-3"}>
                    <p className="text-sm font-semibold text-muted-foreground">
                      {fromBuyer ? buyer : t("farmer.offers.you")} · {f.date(m.createdAt)} {f.time(m.createdAt)}
                    </p>
                    {m.pricePerKg != null && (
                      <p className="text-base font-bold">{t("farmer.offers.current", { kg: f.kg(m.quantity ?? n.quantityKg), price: f.pricePerKg(m.pricePerKg) })}</p>
                    )}
                    {m.message && !/^KSh [\d.]+\/kg$/.test(m.message) && <p className="text-base break-words">{m.message}</p>}
                  </li>
                );
              })}
            </ol>
          </section>
        )}
      </div>

      {n.canAccept && (
        <div
          className="fixed inset-x-0 z-30 border-t border-border bg-card px-4 py-3 md:static md:mt-6 md:border-0 md:bg-transparent md:px-0"
          style={{ bottom: "var(--shell-bottom-offset, 0px)" }}
        >
          <div className="mx-auto flex max-w-2xl flex-col gap-2 sm:flex-row">
            <Button size="lg" variant="success" className="w-full sm:flex-1" onClick={() => setSheet("accept")}>
              {t("farmer.offers.accept", { price: f.pricePerKg(n.pricePerKg) })}
            </Button>
            {n.canCounter && (
              <Button size="lg" variant="outline" className="w-full sm:flex-1" onClick={() => setSheet("counter")}>
                {t("farmer.offers.counter")}
              </Button>
            )}
            <Button size="lg" variant="ghost" className="w-full text-destructive sm:flex-1" onClick={() => setSheet("decline")}>
              {t("farmer.offers.decline")}
            </Button>
          </div>
        </div>
      )}
      {sheet && <ActionSheet negotiation={n} kind={sheet} onClose={() => setSheet(null)} onDone={reload} />}
    </div>
  );
}

function ActionSheet({ negotiation: n, kind, onClose, onDone }: { negotiation: Negotiation; kind: "accept" | "counter" | "decline"; onClose: () => void; onDone: () => void }) {
  const t = useT();
  const f = useFormat();
  const navigate = useNavigate();
  const [price, setPrice] = useState(String(n.listing?.pricePerKg ?? n.originalPricePerKg));
  const [kg, setKg] = useState(String(n.quantityKg));
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const max = n.listing?.availableQuantity ?? n.originalQuantity;
  const priceNum = parsePositive(price);
  const kgNum = parsePositive(kg);
  const kgError = !kgNum ? t("farmer.common.numberRequired") : max && kgNum > max ? t("farmer.offers.tooMuch", { kg: f.kg(max) }) : null;

  const run = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (kind === "counter") {
      setTried(true);
      if (!priceNum || kgError) return;
    }
    setBusy(true);
    try {
      if (kind === "accept") {
        const res = await acceptNegotiation(n.id);
        markFarmerActionDone();
        showSuccess(t("farmer.offers.accepted"));
        announce(t("farmer.offers.accepted"));
        onClose();
        if (res.orderId) navigate(`${PATHS.farmerOrders}/${encodeURIComponent(res.orderId)}`);
        else onDone();
        return;
      }
      if (kind === "counter") {
        await counterOffer(n.id, { pricePerKg: priceNum!, quantityKg: kgNum!, message: note });
        showSuccess(t("farmer.offers.countered"));
        announce(t("farmer.offers.countered"));
      } else {
        await declineNegotiation(n.id);
        showSuccess(t("farmer.offers.declined"));
        announce(t("farmer.offers.declined"));
      }
      onClose();
      onDone();
    } catch (err) {
      showError(actionError(t, err, "farmer.offers.failed"));
    } finally {
      setBusy(false);
    }
  };

  const total = f.money(Math.round(n.pricePerKg * n.quantityKg * 100) / 100);
  return (
    <Sheet open onOpenChange={(o) => !o && !busy && onClose()} title={t(`farmer.offers.sheet.${kind}`)}>
      {kind === "counter" ? (
        <form onSubmit={run} noValidate className="flex flex-col gap-4 p-4">
          <p className="text-base">{t("farmer.offers.counterIntro", { price: f.pricePerKg(n.pricePerKg), left: n.offersLeft ?? 0 })}</p>
          <Field>
            <FieldLabel>{t("farmer.offers.counterPrice")}</FieldLabel>
            <Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className="text-xl" />
            {tried && !priceNum && <FieldError>{t("farmer.common.numberRequired")}</FieldError>}
          </Field>
          <Field>
            <FieldLabel>{t("farmer.offers.counterKg")}</FieldLabel>
            <Input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} />
            {max ? <FieldDescription>{t("farmer.offers.kgHint", { kg: f.kg(max) })}</FieldDescription> : null}
            {tried && kgError && <FieldError>{kgError}</FieldError>}
          </Field>
          <Field>
            <FieldLabel>{t("farmer.offers.note")}</FieldLabel>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} />
          </Field>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy && <IconLoader2 aria-hidden="true" className="animate-spin" />}
            {t("farmer.offers.sendCounter")}
          </Button>
        </form>
      ) : (
        <div className="flex flex-col gap-4 p-4">
          <p className="text-base">
            {kind === "accept"
              ? t("farmer.offers.acceptBody", { kg: f.kg(n.quantityKg), price: f.pricePerKg(n.pricePerKg), total })
              : t("farmer.offers.declineBody")}
          </p>
          <Button size="lg" variant={kind === "accept" ? "success" : "destructive"} className="w-full" onClick={() => run()} disabled={busy}>
            {busy && <IconLoader2 aria-hidden="true" className="animate-spin" />}
            {kind === "accept" ? t("farmer.offers.acceptConfirm") : t("farmer.offers.declineConfirm")}
          </Button>
          <Button variant="outline" className="w-full" onClick={onClose} disabled={busy}>
            {t("farmer.offers.notNow")}
          </Button>
        </div>
      )}
    </Sheet>
  );
}

export default FarmerNegotiations;

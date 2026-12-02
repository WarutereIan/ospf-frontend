/**
 * Price offers (buyer, under "More"): the prices you offered on listings and
 * the farmers' answers. When the farmer offers another price you accept
 * (makes the order — choose collect or delivery), counter or decline.
 */
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { IconArrowsExchange, IconChevronRight, IconClock } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonCard, SkeletonList } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { Money } from "@/components/ui/money";
import { Sheet } from "@/components/ui/sheet";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { useLoad } from "@/hooks/useLoad";
import { useFormat, useT } from "@/i18n";
import { announce } from "@/lib/announce";
import { showSuccess } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { PATHS } from "@/lib/navigation";
import {
  acceptNegotiation,
  counterOffer,
  declineNegotiation,
  getNegotiation,
  getNegotiations,
  OPEN_NEGOTIATION,
  type Negotiation,
  type NegotiationParty,
} from "@/services/negotiationService";
import { ChoiceGroup } from "./shared/ChoiceGroup";
import { errorText, useBuyerLabels } from "./shared/ui";
import { orderPath } from "./shared/stage";
import { BUYER_OFFERS, negotiationPath } from "./shared/rfq";
import "@/i18n/ns/buyer";

const SHEET_CLASS = "md:mx-auto md:max-w-xl md:rounded-xl md:bottom-4";

function partyName(p: NegotiationParty | null | undefined): string {
  const prof = p?.profile;
  return [prof?.firstName, prof?.lastName].filter(Boolean).join(" ").trim() || prof?.businessName || "";
}

export function BuyerNegotiations() {
  const { id } = useParams();
  return id ? <OfferDetail id={id} /> : <OfferList />;
}

function OfferList() {
  const t = useT();
  const f = useFormat();
  const labels = useBuyerLabels();
  const { user } = useAuth();
  const { data, error, loading, reload } = useLoad(() => getNegotiations(user?.id), [user?.id]);
  const items = [...(data ?? [])].sort(
    (a, b) => Number(b.canAccept) - Number(a.canAccept) || Number(OPEN_NEGOTIATION.has(b.status)) - Number(OPEN_NEGOTIATION.has(a.status)) || Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader title={t("buyer.offers.title")} description={t("buyer.offers.description")} />
      {error !== undefined && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <SkeletonList count={2} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={IconArrowsExchange}
          title={t("buyer.offers.empty")}
          description={t("buyer.offers.emptyBody")}
          action={
            <Link to={PATHS.buyerBuy} className={cn(buttonVariants(), "w-full sm:w-auto")}>
              {t("buyer.orders.goBuy")}
            </Link>
          }
        />
      ) : (
        <ul aria-label={t("buyer.offers.title")} className="flex flex-col gap-3">
          {items.map((n) => (
            <li key={n.id}>
              <Link
                to={negotiationPath(n.id)}
                className={cn("flex flex-col gap-2 rounded-xl bg-card p-4 hover:bg-accent", n.canAccept ? "border-2 border-warning" : "border border-border")}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 text-lg leading-snug font-bold break-words">
                    {t("buyer.offers.line", { farmer: partyName(n.farmer) || t("buyer.stage.theFarmer"), variety: labels.variety(n.listing?.variety) })}
                  </p>
                  <IconChevronRight aria-hidden="true" className="mt-1 size-6 shrink-0 text-muted-foreground" />
                </div>
                <div>
                  <StatusChip kind="negotiation" status={n.status} />
                </div>
                <p className="text-base">{t("buyer.offers.current", { kg: f.kg(n.quantityKg), price: f.pricePerKg(n.pricePerKg) })}</p>
                {n.canAccept && <p className="text-base font-semibold text-warning-ink">{t("buyer.offers.yourTurn")}</p>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function OfferDetail({ id }: { id: string }) {
  const t = useT();
  const f = useFormat();
  const labels = useBuyerLabels();
  const { user } = useAuth();
  const { data: n, error, reload } = useLoad(() => getNegotiation(id, user?.id), [id, user?.id]);
  const [sheet, setSheet] = useState<"accept" | "counter" | "decline" | null>(null);
  const back = { to: BUYER_OFFERS, label: t("buyer.offers.title") };

  if (error !== undefined && !n) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <PageHeader title={t("buyer.offers.detailTitle")} back={back} />
        <ErrorState error={error} onRetry={reload} />
      </div>
    );
  }
  if (!n) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3" aria-busy="true">
        <PageHeader title={t("buyer.offers.detailTitle")} back={back} />
        <SkeletonCard />
      </div>
    );
  }
  const farmer = partyName(n.farmer) || t("buyer.stage.theFarmer");
  const open = OPEN_NEGOTIATION.has(n.status);

  return (
    <div className="mx-auto w-full max-w-3xl pb-28 md:pb-0">
      <PageHeader title={t("buyer.offers.line", { farmer, variety: labels.variety(n.listing?.variety) })} description={n.negotiationNumber ?? undefined} back={back} />
      <div className="flex flex-col gap-6">
        <section aria-labelledby="boffer-now" className={cn("flex flex-col gap-3 rounded-xl bg-card p-4", open && n.canAccept ? "border-2 border-warning" : "border border-border")}>
          <h2 id="boffer-now" className="text-lg font-bold">
            {open ? (n.currentOfferBy === "FARMER" ? t("buyer.offers.farmerOffers", { farmer }) : t("buyer.offers.youOffered")) : t("buyer.offers.lastOffer")}
          </h2>
          <div>
            <StatusChip kind="negotiation" status={n.status} />
          </div>
          <dl className="grid grid-cols-2 gap-3">
            <div>
              <dt className="text-sm text-muted-foreground">{t("buyer.offers.price")}</dt>
              <dd>
                <Money amount={n.pricePerKg} perKg size="md" />
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{t("buyer.offers.kg")}</dt>
              <dd className="text-xl font-bold tabular-nums">{f.kg(n.quantityKg)}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{t("buyer.offers.total")}</dt>
              <dd>
                <Money amount={Math.round(n.pricePerKg * n.quantityKg * 100) / 100} size="md" />
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{t("buyer.offers.listedAt")}</dt>
              <dd>
                <Money amount={n.listing?.pricePerKg ?? n.originalPricePerKg} perKg size="md" />
              </dd>
            </div>
          </dl>
          {open && n.canAccept && n.expiresAt && (
            <p className="flex items-center gap-2 text-base text-muted-foreground">
              <IconClock aria-hidden="true" className="size-5 shrink-0" />
              {t("buyer.offers.expires", { date: f.date(n.expiresAt), time: f.time(n.expiresAt) })}
            </p>
          )}
          {open && !n.canAccept && <p className="text-base">{t("buyer.offers.waitingFarmer", { farmer })}</p>}
          {n.orderId && <p className="rounded-lg bg-success-tint px-3 py-2 text-base font-semibold text-success-ink">{t("buyer.a3.offers.orderMade")}</p>}
          {n.orderId && (
            <Link to={orderPath(n.orderId)} className={cn(buttonVariants(), "w-full sm:w-auto sm:self-start")}>
              {t("buyer.orderSheet.viewOrder")}
            </Link>
          )}
        </section>

        {n.messages.length > 0 && (
          <section aria-labelledby="boffer-history" className="flex flex-col gap-3">
            <h2 id="boffer-history" className="text-xl font-bold">
              {t("buyer.offers.history")}
            </h2>
            <ol className="flex flex-col gap-2">
              {n.messages.map((m) => {
                const fromFarmer = String(m.senderType).toUpperCase() === "FARMER";
                return (
                  <li key={m.id} className={fromFarmer ? "mr-8 rounded-xl bg-muted p-3" : "ml-8 rounded-xl bg-brand-orange-tint p-3"}>
                    <p className="text-sm font-semibold text-muted-foreground">
                      {fromFarmer ? farmer : t("buyer.offers.you")} · {f.date(m.createdAt)} {f.time(m.createdAt)}
                    </p>
                    {m.pricePerKg != null && <p className="text-base font-bold">{t("buyer.offers.current", { kg: f.kg(m.quantity ?? n.quantityKg), price: f.pricePerKg(m.pricePerKg) })}</p>}
                    {m.message && !/^KSh [\d.]+\/kg$/.test(m.message) && <p className="text-base break-words">{m.message}</p>}
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {open && !n.canAccept && (
          <Button variant="ghost" className="w-full text-destructive sm:w-auto sm:self-start" onClick={() => setSheet("decline")}>
            {t("buyer.offers.withdraw")}
          </Button>
        )}
      </div>

      {n.canAccept && (
        <div
          className="fixed inset-x-0 z-30 border-t border-border bg-card px-4 py-3 md:static md:mt-6 md:border-0 md:bg-transparent md:px-0"
          style={{ bottom: "var(--shell-bottom-offset, 0px)" }}
        >
          <div className="mx-auto flex max-w-3xl flex-col gap-2 sm:flex-row">
            <Button variant="success" className="w-full sm:flex-1" onClick={() => setSheet("accept")}>
              {t("buyer.offers.accept", { price: f.pricePerKg(n.pricePerKg) })}
            </Button>
            {n.canCounter && (
              <Button variant="outline" className="w-full sm:flex-1" onClick={() => setSheet("counter")}>
                {t("buyer.offers.counter")}
              </Button>
            )}
            <Button variant="ghost" className="w-full text-destructive sm:flex-1" onClick={() => setSheet("decline")}>
              {t("buyer.offers.decline")}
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
  const [how, setHow] = useState<"self_pickup" | "request_transport">("self_pickup");
  const [address, setAddress] = useState("");
  const [price, setPrice] = useState(String(n.pricePerKg));
  const [kg, setKg] = useState(String(n.quantityKg));
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const max = n.listing?.availableQuantity ?? n.originalQuantity;
  const priceNum = Number(price);
  const kgNum = Number(kg);

  const run = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setTried(true);
    setError(null);
    if (kind === "accept" && how === "request_transport" && !address.trim()) return;
    if (kind === "counter" && (!(priceNum > 0) || !(kgNum > 0) || (max && kgNum > max))) return;
    setBusy(true);
    try {
      if (kind === "accept") {
        const res = await acceptNegotiation(n.id, { fulfillmentType: how, deliveryAddress: how === "request_transport" ? address.trim() : undefined });
        showSuccess(res.orderNumber ? t("buyer.offers.acceptedRef", { ref: res.orderNumber }) : t("buyer.offers.accepted"));
        announce(t("buyer.offers.accepted"));
        onClose();
        if (res.orderId) navigate(orderPath(res.orderId));
        else onDone();
        return;
      }
      if (kind === "counter") await counterOffer(n.id, { pricePerKg: priceNum, quantityKg: kgNum, message: note });
      else await declineNegotiation(n.id);
      const msg = kind === "counter" ? t("buyer.offers.countered") : t("buyer.offers.declined");
      showSuccess(msg);
      announce(msg);
      onClose();
      onDone();
    } catch (err) {
      setError(errorText(t, err, "buyer.offers.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onOpenChange={(o) => !o && !busy && onClose()} title={t(`buyer.offers.sheet.${kind}`)} className={SHEET_CLASS}>
      <form onSubmit={run} noValidate className="flex flex-col gap-4 p-4">
        {kind === "accept" && (
          <>
            <p className="text-base">{t("buyer.offers.acceptBody", { kg: f.kg(n.quantityKg), price: f.pricePerKg(n.pricePerKg), total: f.money(Math.round(n.pricePerKg * n.quantityKg * 100) / 100) })}</p>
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
                {tried && !address.trim() && <FieldError>{t("buyer.rfq.form.placeRequired")}</FieldError>}
              </Field>
            )}
          </>
        )}
        {kind === "counter" && (
          <>
            <p className="text-base">{t("buyer.offers.counterIntro", { price: f.pricePerKg(n.pricePerKg), left: n.offersLeft ?? 0 })}</p>
            <Field>
              <FieldLabel>{t("buyer.offers.form.price")}</FieldLabel>
              <Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))} className="text-xl font-bold tabular-nums" />
              {tried && !(priceNum > 0) && <FieldError>{t("buyer.offers.form.priceRequired")}</FieldError>}
            </Field>
            <Field>
              <FieldLabel>{t("buyer.offers.form.kg")}</FieldLabel>
              <Input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value.replace(/[^\d.]/g, ""))} />
              {tried && (!(kgNum > 0) || (max > 0 && kgNum > max)) && <FieldError>{t("buyer.offers.form.kgRange", { kg: f.kg(max) })}</FieldError>}
            </Field>
            <Field>
              <FieldLabel>{t("buyer.offers.form.note")}</FieldLabel>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} />
            </Field>
          </>
        )}
        {kind === "decline" && <p className="text-base">{n.canAccept ? t("buyer.offers.declineBody") : t("buyer.offers.withdrawBody")}</p>}
        <div role="alert" aria-live="assertive">
          {error && <p className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">{error}</p>}
        </div>
        <Button type="submit" variant={kind === "decline" ? "destructive" : kind === "accept" ? "success" : "default"} className="w-full" disabled={busy}>
          {busy ? t("common.states.saving") : t(`buyer.offers.confirm.${kind}`)}
        </Button>
        <Button type="button" variant="outline" className="w-full" onClick={onClose} disabled={busy}>
          {t("common.actions.cancel")}
        </Button>
      </form>
    </Sheet>
  );
}

export default BuyerNegotiations;

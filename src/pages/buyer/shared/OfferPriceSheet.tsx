import { useState } from "react";
import { Link } from "react-router-dom";
import { Sheet } from "@/components/ui/sheet";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api-client";
import { useFormat, useT } from "@/i18n";
import { announce } from "@/lib/announce";
import { showSuccess } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { personName, type Listing } from "@/services/buyerService";
import { startNegotiation } from "@/services/negotiationService";
import { errorText, useBuyerLabels } from "./ui";
import { BUYER_OFFERS } from "./rfq";
import "@/i18n/ns/buyer";

/** "Offer a price" on a listing: price per kg, kg and an optional message. The farmer answers within 48 hours. */
export function OfferPriceSheet({ listing, onClose }: { listing: Listing | null; onClose: () => void }) {
  return listing ? <OfferForm listing={listing} onClose={onClose} /> : null;
}

function OfferForm({ listing, onClose }: { listing: Listing; onClose: () => void }) {
  const t = useT();
  const f = useFormat();
  const labels = useBuyerLabels();
  const [price, setPrice] = useState("");
  const [kg, setKg] = useState(String(listing.availableQuantity));
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [existing, setExisting] = useState(false);
  const priceNum = Number(price);
  const kgNum = Number(kg);
  const priceError = !(priceNum > 0) ? t("buyer.offers.form.priceRequired") : null;
  const kgError = !(kgNum > 0) || kgNum > listing.availableQuantity ? t("buyer.offers.form.kgRange", { kg: f.kg(listing.availableQuantity) }) : null;
  const farmer = personName(listing.farmer) || t("buyer.stage.theFarmer");

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    setError(null);
    if (priceError || kgError) return;
    setBusy(true);
    try {
      await startNegotiation({ listingId: listing.id, proposedPrice: priceNum, proposedQuantity: kgNum, message: note.trim() || undefined });
      showSuccess(t("buyer.offers.form.sent", { farmer }));
      announce(t("buyer.offers.form.sent", { farmer }));
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setExisting(true);
      else setError(errorText(t, err, "buyer.offers.form.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onOpenChange={(o) => !o && !busy && onClose()} title={t("buyer.offers.form.title")} className="md:mx-auto md:max-w-xl md:rounded-xl md:bottom-4">
      <form onSubmit={send} noValidate className="flex flex-col gap-4 p-4">
        <p className="text-base">
          {t("buyer.offers.form.intro", { farmer, kg: f.kg(listing.availableQuantity), variety: labels.variety(listing.variety), price: f.pricePerKg(listing.pricePerKg) })}
        </p>
        <Field>
          <FieldLabel>{t("buyer.offers.form.price")}</FieldLabel>
          <Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))} className="text-xl font-bold tabular-nums" />
          <FieldDescription>{t("buyer.offers.form.priceHint", { price: f.pricePerKg(listing.pricePerKg) })}</FieldDescription>
          {tried && priceError && <FieldError>{priceError}</FieldError>}
        </Field>
        <Field>
          <FieldLabel>{t("buyer.offers.form.kg")}</FieldLabel>
          <Input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value.replace(/[^\d.]/g, ""))} className="tabular-nums" />
          {tried && kgError && <FieldError>{kgError}</FieldError>}
        </Field>
        <Field>
          <FieldLabel>{t("buyer.offers.form.note")}</FieldLabel>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} />
        </Field>
        {priceNum > 0 && kgNum > 0 && !kgError && <p className="text-base font-semibold">{t("buyer.offers.form.total", { total: f.money(Math.round(priceNum * kgNum * 100) / 100) })}</p>}
        <p className="text-base text-muted-foreground">{t("buyer.offers.form.note48")}</p>
        <div role="alert" aria-live="assertive">
          {error && <p className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">{error}</p>}
          {existing && (
            <div className="flex flex-col gap-2 rounded-lg bg-warning-tint p-3">
              <p className="text-base font-semibold text-warning-ink">{t("buyer.offers.form.existing")}</p>
              <Link to={BUYER_OFFERS} className={cn(buttonVariants({ variant: "outline" }), "w-full sm:w-auto")}>
                {t("buyer.offers.form.seeOffers")}
              </Link>
            </div>
          )}
        </div>
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? t("common.states.sending") : t("buyer.offers.form.send")}
        </Button>
      </form>
    </Sheet>
  );
}

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Money } from "@/components/ui/money";
import { useFormat, useT } from "@/i18n";
import { isApiError } from "@/lib/api-client";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { personName, placeOrder, type Listing } from "@/services/buyerService";
import { ChoiceGroup } from "./ChoiceGroup";
import { errorText, useBuyerLabels } from "./ui";
import { firstName } from "./stage";
import "@/i18n/ns/buyer";

type Fulfilment = "self_pickup" | "request_transport";

/** Order sheet: quantity (checked against kg left), how to get it, total, place order. */
export function OrderSheet({ listing, onClose }: { listing: Listing | null; onClose: () => void }) {
  const t = useT();
  return (
    <Sheet
      open={!!listing}
      onOpenChange={(open) => !open && onClose()}
      title={listing ? t("buyer.orderSheet.title", { farmer: personName(listing.farmer) || t("buyer.stage.theFarmer") }) : ""}
      className="md:mx-auto md:max-w-lg md:rounded-xl md:bottom-4"
    >
      {listing && <OrderForm key={listing.id} listing={listing} />}
    </Sheet>
  );
}

function OrderForm({ listing }: { listing: Listing }) {
  const t = useT();
  const f = useFormat();
  const labels = useBuyerLabels();
  const navigate = useNavigate();
  const farmer = personName(listing.farmer);
  const farmerFirst = firstName(farmer) || t("buyer.stage.theFarmer");
  const available = listing.availableQuantity;

  const [qtyText, setQtyText] = useState("");
  const [fulfilment, setFulfilment] = useState<Fulfilment>("self_pickup");
  const [address, setAddress] = useState("");
  const [county, setCounty] = useState("");
  const [notes, setNotes] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const qty = Number(qtyText.replace(",", "."));
  const qtyError = !qtyText.trim()
    ? submitted
      ? t("buyer.orderSheet.quantityRequired")
      : null
    : !Number.isFinite(qty) || qty <= 0
      ? t("buyer.orderSheet.quantityTooSmall")
      : qty > available
        ? t("buyer.orderSheet.quantityTooMuch", { kg: f.kg(available) })
        : null;
  const delivery = fulfilment === "request_transport";
  const addressError = delivery && submitted && !address.trim() ? t("buyer.orderSheet.deliveryAddressRequired") : null;
  const countyError = delivery && submitted && !county.trim() ? t("buyer.orderSheet.deliveryCountyRequired") : null;
  const total = Number.isFinite(qty) && qty > 0 ? Math.round(qty * listing.pricePerKg * 100) / 100 : 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setFormError(null);
    const invalid =
      !qtyText.trim() || !Number.isFinite(qty) || qty <= 0 || qty > available || (delivery && (!address.trim() || !county.trim()));
    if (invalid) {
      announce(t("buyer.orderSheet.failed"), "assertive");
      return;
    }
    setBusy(true);
    try {
      const order = await placeOrder({
        listingId: listing.id,
        quantity: qty,
        fulfillmentType: fulfilment,
        deliveryAddress: delivery ? address.trim() : undefined,
        deliveryCounty: delivery ? county.trim() : undefined,
        notes: notes.trim() || undefined,
      });
      showSuccess(t("buyer.orderSheet.placed", { ref: order.orderNumber, farmer: farmerFirst }));
      navigate(`/dashboard/buyer/orders/${encodeURIComponent(order.id)}`);
    } catch (err) {
      if (isApiError(err) && (err.status === 404 || /not available|insufficient|not active|only/i.test(err.message))) {
        setFormError(t("buyer.orderSheet.notAvailable"));
      } else {
        setFormError(errorText(t, err, "buyer.orderSheet.failed"));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col">
      <div className="flex flex-col gap-5 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-lg bg-muted p-3">
          <p className="text-base font-semibold">
            {t("buyer.sweetPotatoes", { variety: labels.variety(listing.variety) })}
            {labels.grade(listing.qualityGrade) && <span className="font-normal text-muted-foreground"> · {labels.grade(listing.qualityGrade)}</span>}
          </p>
          <p className="text-base">
            <Money amount={listing.pricePerKg} perKg size="sm" label={t("buyer.orderSheet.price")} />
            <span className="text-muted-foreground"> · {t("buyer.buy.kgLeft", { kg: f.kg(available) })}</span>
          </p>
          {listing.description && <p className="w-full text-base break-words">{listing.description}</p>}
        </div>

        <Field data-invalid={!!qtyError || undefined}>
          <FieldLabel>{t("buyer.orderSheet.quantity")}</FieldLabel>
          <Input
            inputMode="decimal"
            autoComplete="off"
            value={qtyText}
            onChange={(e) => setQtyText(e.target.value.replace(/[^\d.,]/g, ""))}
            aria-invalid={!!qtyError || undefined}
            className="text-xl font-bold tabular-nums"
          />
          {qtyError ? <FieldError>{qtyError}</FieldError> : <FieldDescription>{t("buyer.orderSheet.quantityHint", { kg: f.kg(available) })}</FieldDescription>}
        </Field>

        <ChoiceGroup<Fulfilment>
          legend={t("buyer.orderSheet.howToGet")}
          value={fulfilment}
          onChange={setFulfilment}
          choices={[
            { value: "self_pickup", label: t("buyer.fulfilment.self_pickup"), hint: t("buyer.fulfilment.selfPickupHint") },
            { value: "request_transport", label: t("buyer.fulfilment.request_transport"), hint: t("buyer.fulfilment.transportHint") },
          ]}
        />

        {delivery && (
          <>
            <Field data-invalid={!!addressError || undefined}>
              <FieldLabel>{t("buyer.orderSheet.deliveryAddress")}</FieldLabel>
              <Input value={address} onChange={(e) => setAddress(e.target.value)} maxLength={500} autoComplete="street-address" aria-invalid={!!addressError || undefined} />
              {addressError ? <FieldError>{addressError}</FieldError> : <FieldDescription>{t("buyer.orderSheet.deliveryAddressHint")}</FieldDescription>}
            </Field>
            <Field data-invalid={!!countyError || undefined}>
              <FieldLabel>{t("buyer.orderSheet.deliveryCounty")}</FieldLabel>
              <Input value={county} onChange={(e) => setCounty(e.target.value)} maxLength={100} autoComplete="address-level1" aria-invalid={!!countyError || undefined} />
              {countyError && <FieldError>{countyError}</FieldError>}
            </Field>
          </>
        )}

        <Field>
          <FieldLabel>
            {t("buyer.orderSheet.notes")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
          </FieldLabel>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} rows={2} />
        </Field>

        <p className="text-base text-muted-foreground">{t("buyer.orderSheet.afterOrder", { farmer: farmerFirst })}</p>
      </div>

      <div className="sticky bottom-0 flex flex-col gap-3 border-t border-border bg-card p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="text-base text-muted-foreground">{t("buyer.orderSheet.total")}</span>
          <Money amount={total} size="lg" />
        </div>
        <div role="alert" aria-live="assertive">
          {formError && <p className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">{formError}</p>}
        </div>
        {/* No "Place order — KSh 0": the button waits for a quantity. */}
        <Button type="submit" size="lg" disabled={busy || total <= 0} className="w-full">
          {busy ? t("buyer.orderSheet.placing") : t("buyer.orderSheet.submit", { amount: f.money(total) })}
        </Button>
      </div>
    </form>
  );
}

/**
 * Vines and inputs for farmers: product cards with an order sheet (collect or
 * delivery with the transport estimate) and "My input orders" with status.
 */
import { useEffect, useState } from "react";
import { IconLoader2, IconMapPin, IconPackage, IconSeeding, IconUser } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { Money } from "@/components/ui/money";
import { Sheet } from "@/components/ui/sheet";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useFormat, useT } from "@/i18n";
import { showError, showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { cn } from "@/lib/utils";
import { getImageFullUrl } from "@/services/uploadService";
import {
  getInputProducts,
  getMyInputOrders,
  INPUT_TRANSPORT_ESTIMATE_KES,
  orderInput,
  personName,
  type InputOrder,
  type InputProduct,
} from "@/services/farmerService";
import { actionError, useLoad, markFarmerActionDone } from "@/components/farmer/farmer-utils";
import { useUnitLabels } from "@/lib/labels";
import "@/i18n/ns/farmer";

type Tab = "buy" | "mine";

function useCategoryLabel() {
  const t = useT();
  return (c: string) => t.dynamic(`farmer.inputs.categories.${String(c).toUpperCase()}`, undefined, t("farmer.inputs.categories.OTHER"));
}

function ProductCard({ product, onOrder }: { product: InputProduct; onOrder: () => void }) {
  const t = useT();
  const units = useUnitLabels();
  const category = useCategoryLabel();
  const image = product.images?.[0];
  const seller = personName(product.provider);
  const out = product.stock <= 0;
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start gap-3">
        {image ? (
          <img src={getImageFullUrl(image)} alt="" className="size-16 shrink-0 rounded-lg object-cover" loading="lazy" />
        ) : (
          <span className="flex size-16 shrink-0 items-center justify-center rounded-lg bg-brand-orange-tint">
            <IconSeeding aria-hidden="true" className="size-8 text-brand-orange" />
          </span>
        )}
        <div className="min-w-[min(8rem,100%)] flex-1">
          <p className="text-lg leading-snug font-bold break-words">{product.name}</p>
          <p className="text-sm text-muted-foreground">{category(product.category)}</p>
        </div>
      </div>
      <p>
        <Money amount={product.price} size="lg" />
        <span className="text-base text-muted-foreground"> / {units.name(product.unit)}</span>
      </p>
      {product.description && <p className="text-base">{product.description}</p>}
      <ul className="flex flex-col gap-1 text-base">
        {seller && (
          <li className="flex items-start gap-2">
            <IconUser aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
            {t("farmer.inputs.seller", { name: seller })}
          </li>
        )}
        {product.location && (
          <li className="flex items-start gap-2">
            <IconMapPin aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
            {t("farmer.inputs.at", { place: product.location })}
          </li>
        )}
        <li className="flex items-start gap-2">
          <IconPackage aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
          {out ? t("farmer.inputs.outOfStock") : t("farmer.inputs.inStock", { qty: units.qty(product.stock, product.unit) })}
        </li>
      </ul>
      <Button className="w-full sm:w-auto sm:self-start" onClick={onOrder} disabled={out}>
        {t("farmer.inputs.order")}
      </Button>
    </div>
  );
}

function OrderSheet({ product, onClose, onOrdered }: { product: InputProduct | null; onClose: () => void; onOrdered: () => void }) {
  const t = useT();
  const f = useFormat();
  const units = useUnitLabels();
  const [qty, setQty] = useState("");
  const [deliver, setDeliver] = useState(false);
  const [notes, setNotes] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (product) {
      setQty("");
      setDeliver(false);
      setNotes("");
      setTried(false);
    }
  }, [product]);

  if (!product) return null;
  const n = Number(qty.replace(/,/g, "").trim());
  const qtyError =
    !qty.trim() || !Number.isFinite(n) || n <= 0
      ? t("farmer.common.numberRequired")
      : !Number.isInteger(n)
        ? t("farmer.inputs.form.wholeNumber")
        : n > product.stock
          ? t("farmer.inputs.form.tooMany", { count: f.number(product.stock, 0) })
          : null;
  const subtotal = qtyError ? 0 : n * product.price;
  const transport = deliver ? INPUT_TRANSPORT_ESTIMATE_KES : 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (qtyError) return;
    setBusy(true);
    try {
      await orderInput({ inputId: product.id, quantity: n, requiresTransport: deliver, notes: notes.trim() || undefined });
      showSuccess(t("farmer.inputs.form.sent"));
      announce(t("farmer.inputs.form.sent"));
      markFarmerActionDone();
      onOrdered();
      onClose();
    } catch (err) {
      showError(actionError(t, err, "farmer.inputs.form.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onOpenChange={(o) => !o && !busy && onClose()} title={t("farmer.inputs.form.title", { name: product.name })}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4 p-4">
        <p className="text-base font-semibold">{t("farmer.inputs.form.price", { price: f.money(product.price), unit: units.name(product.unit) })}</p>
        <Field>
          <FieldLabel>{t("farmer.inputs.form.qtyLabel", { unit: units.plural(product.unit) })}</FieldLabel>
          <Input inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} />
          <FieldDescription>{t("farmer.inputs.form.qtyHint", { count: f.number(product.stock, 0) })}</FieldDescription>
          {tried && qtyError && <FieldError>{qtyError}</FieldError>}
        </Field>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-base font-semibold">{t("farmer.inputs.form.deliveryLabel")}</legend>
          {[
            { value: false, label: t("farmer.inputs.form.collect") },
            { value: true, label: t("farmer.inputs.form.deliver") },
          ].map((o) => (
            <label
              key={String(o.value)}
              className={cn(
                "flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-4 py-2 text-base",
                deliver === o.value ? "border-primary bg-brand-orange-tint font-semibold" : "border-input/60 bg-card",
              )}
            >
              <input type="radio" name="input-delivery" checked={deliver === o.value} onChange={() => setDeliver(o.value)} className="size-5 accent-[var(--primary)]" />
              {o.label}
            </label>
          ))}
          {deliver && <p className="text-sm text-muted-foreground">{t("farmer.inputs.form.deliverHint", { amount: f.money(INPUT_TRANSPORT_ESTIMATE_KES) })}</p>}
        </fieldset>
        <Field>
          <FieldLabel>{t("farmer.inputs.form.notesLabel")}</FieldLabel>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={1000} />
        </Field>
        <dl className="flex flex-col gap-1 rounded-lg bg-muted px-4 py-3 text-base">
          <div className="flex justify-between gap-2">
            <dt>{t("farmer.inputs.form.subtotal")}</dt>
            <dd className="tabular-nums">{f.money(subtotal)}</dd>
          </div>
          {deliver && (
            <div className="flex justify-between gap-2">
              <dt>{t("farmer.inputs.form.transport")}</dt>
              <dd className="tabular-nums">{f.money(transport)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-2 border-t border-border pt-1 font-bold">
            <dt>{t("farmer.inputs.form.total")}</dt>
            <dd className="text-xl tabular-nums">{f.money(subtotal + transport)}</dd>
          </div>
        </dl>
        <p className="text-sm text-muted-foreground">{t("farmer.inputs.payNote")}</p>
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy && <IconLoader2 aria-hidden="true" className="animate-spin" />}
          {t("farmer.inputs.form.submit")}
        </Button>
      </form>
    </Sheet>
  );
}

function InputOrderCard({ order }: { order: InputOrder }) {
  const t = useT();
  const f = useFormat();
  const units = useUnitLabels();
  const seller = personName(order.input?.provider);
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {order.orderNumber && <span className="text-sm font-semibold text-muted-foreground tabular-nums">{order.orderNumber}</span>}
        <StatusChip kind="inputOrder" status={order.status} />
      </div>
      <p className="text-lg font-bold">{order.input?.name}</p>
      <p className="text-base">{t("farmer.inputs.quantityLine", { qty: units.qty(order.quantity, order.unit ?? order.input?.unit) })}</p>
      <Money amount={order.totalAmount} size="lg" label={t("farmer.inputs.form.total")} />
      {order.transportFee > 0 && <p className="text-sm text-muted-foreground">{t("farmer.inputs.transportLine", { amount: f.money(order.transportFee) })}</p>}
      {seller && <p className="text-base">{t("farmer.inputs.seller", { name: seller })}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <StatusChip kind="inputPayment" status={order.paymentStatus} size="sm" />
        <span className="text-sm text-muted-foreground">{f.date(order.createdAt)}</span>
      </div>
    </div>
  );
}

export function FarmerInputs() {
  const t = useT();
  const [tab, setTab] = useState<Tab>("buy");
  const products = useLoad((signal) => getInputProducts(signal), []);
  const orders = useLoad((signal) => getMyInputOrders(signal), []);
  const [ordering, setOrdering] = useState<InputProduct | null>(null);
  const myOrders = [...(orders.data ?? [])].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const tabs: { key: Tab; label: string }[] = [
    { key: "buy", label: t("farmer.inputs.tabBuy") },
    { key: "mine", label: `${t("farmer.inputs.tabMine")}${orders.data ? ` (${orders.data.length})` : ""}` },
  ];

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col">
      <PageHeader title={t("farmer.inputs.title")} description={t("farmer.inputs.description")} />
      <div role="tablist" aria-label={t("farmer.inputs.tabsLabel")} className="mb-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-1 rounded-xl bg-muted p-1">
        {tabs.map((tb) => (
          <button
            key={tb.key}
            id={`inputs-tab-${tb.key}`}
            role="tab"
            type="button"
            aria-selected={tab === tb.key}
            aria-controls={`inputs-panel-${tb.key}`}
            onClick={() => setTab(tb.key)}
            className={cn(
              "min-h-12 rounded-lg px-3 py-2 text-base leading-tight font-semibold",
              tab === tb.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {tb.label}
          </button>
        ))}
      </div>

      <div id="inputs-panel-buy" role="tabpanel" aria-labelledby="inputs-tab-buy" hidden={tab !== "buy"}>
        {products.error && !products.data ? (
          <ErrorState error={products.error} message={t("farmer.common.loadFailed")} onRetry={products.reload} />
        ) : !products.data ? (
          <SkeletonList count={2} />
        ) : products.data.length === 0 ? (
          <EmptyState title={t("farmer.inputs.empty")} icon={IconSeeding} />
        ) : (
          <ul aria-label={t("farmer.inputs.listLabel")} className="flex flex-col gap-3">
            {products.data.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} onOrder={() => setOrdering(p)} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <div id="inputs-panel-mine" role="tabpanel" aria-labelledby="inputs-tab-mine" hidden={tab !== "mine"}>
        {orders.error && !orders.data ? (
          <ErrorState error={orders.error} message={t("farmer.common.loadFailed")} onRetry={orders.reload} />
        ) : !orders.data ? (
          <SkeletonList count={2} />
        ) : myOrders.length === 0 ? (
          <EmptyState title={t("farmer.inputs.mineEmpty")} icon={IconPackage} />
        ) : (
          <ul aria-label={t("farmer.inputs.mineLabel")} className="flex flex-col gap-3">
            {myOrders.map((o) => (
              <li key={o.id}>
                <InputOrderCard order={o} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <OrderSheet
        product={ordering}
        onClose={() => setOrdering(null)}
        onOrdered={() => {
          orders.reload();
          products.reload();
          setTab("mine");
        }}
      />
    </div>
  );
}

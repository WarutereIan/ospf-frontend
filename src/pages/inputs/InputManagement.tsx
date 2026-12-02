/**
 * Products: one card per product with an inline stock stepper and an honest
 * sale badge ("On sale", "Low stock — still on sale", "Off sale"). Editing and
 * adding use one full form; categories map between the stored code and words.
 */
import { useState, type ReactNode } from "react";
import { IconPlus } from "@tabler/icons-react";
import { useAuth } from "@/contexts/AuthContext";
import { useFormat, useT } from "@/i18n";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { inputApi, num, type InputProduct } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusChip } from "@/components/ui/status-chip";
import { Money } from "@/components/ui/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { InlineError, OpsCard, OpsDialog, Stepper, useErrorText, useLoad } from "@/components/ops/kit";
import { INPUT_CATEGORIES, categoryCode, useUnitQty } from "@/components/ops/inputs";
import { useUnitLabels } from "@/lib/labels";
import { PhotoPicker } from "@/components/ops/PhotoPicker";
import { inputParityApi } from "@/services/parityOpsApi";
import { getImageFullUrl } from "@/services/uploadService";
import { showWarning } from "@/lib/toast";
import "@/i18n/ns/ops";

function SaleBadge({ p }: { p: InputProduct }) {
  const t = useT();
  const status = String(p.status).toUpperCase();
  if (status === "INACTIVE") return <StatusChip tone="neutral" label={t("ops.inputs.products.offSale")} />;
  if (status === "OUT_OF_STOCK" || p.stock <= 0) return <StatusChip tone="danger" label={t("ops.inputs.products.outOfStock")} />;
  if (p.minimumStock != null && p.stock < p.minimumStock) return <StatusChip tone="warning" label={t("ops.inputs.products.lowStillOnSale")} />;
  return <StatusChip tone="success" label={t("ops.inputs.products.onSale")} />;
}

function StockEditor({ p, onSaved }: { p: InputProduct; onSaved: (p: InputProduct) => void }) {
  const t = useT();
  const qty = useUnitQty();
  const errorText = useErrorText();
  const [value, setValue] = useState(p.stock);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changed = value !== p.stock;
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const updated = await inputApi.updateProduct(p.id, { stock: value });
      const msg = t("ops.inputs.products.stockSaved", { name: p.name, qty: qty(value, p.unit) });
      showSuccess(msg);
      announce(msg);
      onSaved({ ...p, ...updated });
    } catch (e) {
      setError(errorText(e, "ops.inputs.products.saveFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm text-muted-foreground">{t("ops.inputs.products.inStock")}</span>
      <div className="flex flex-wrap items-center gap-2">
        <Stepper value={value} onChange={setValue} label={t("ops.inputs.products.stockOf", { name: p.name })} step={p.stock >= 100 ? 10 : 1} />
        {changed && (
          <Button disabled={busy} onClick={save}>
            {busy ? t("common.states.saving") : t("ops.inputs.products.saveStock")}
          </Button>
        )}
      </div>
      <InlineError>{error}</InlineError>
    </div>
  );
}

export default function InputManagement() {
  const t = useT();
  const f = useFormat();
  const qty = useUnitQty();
  const unitName = useUnitLabels().name;
  const { user } = useAuth();
  const list = useLoad(() => inputApi.products(user?.id ?? ""), [user?.id], !!user?.id);
  const [editing, setEditing] = useState<InputProduct | "new" | null>(null);
  const replace = (p: InputProduct) => list.setData((prev) => prev?.map((x) => (x.id === p.id ? p : x)));
  const products = list.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t("ops.inputs.products.title")}
        actions={
          <Button className="w-full md:w-auto" onClick={() => setEditing("new")}>
            <IconPlus aria-hidden="true" />
            {t("ops.inputs.products.add")}
          </Button>
        }
      />
      <DataList<InputProduct>
        label={t("ops.inputs.products.title")}
        items={products}
        getKey={(p) => p.id}
        loading={list.loading}
        error={list.error || undefined}
        onRetry={list.reload}
        empty={<EmptyState title={t("ops.inputs.products.empty")} description={t("ops.inputs.products.emptyBody")} />}
        renderCard={(p) => (
          <OpsCard as="article">
            <div className="flex flex-wrap items-start justify-between gap-2">
              {p.images?.[0] && (
                <img src={getImageFullUrl(p.images[0])} alt={t("ops.inputs.products.photoAlt", { name: p.name })} className="size-16 shrink-0 rounded-lg border border-border object-cover" loading="lazy" />
              )}
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold">{p.name}</h2>
                <p className="text-base text-muted-foreground">{t(`ops.inputs.categories.${categoryCode(p.category) as (typeof INPUT_CATEGORIES)[number]}`)}</p>
              </div>
              <span className="text-right">
                <Money amount={p.price} />
                <span className="block text-sm text-muted-foreground">{t("ops.inputs.products.perUnit", { unit: unitName(p.unit) })}</span>
              </span>
            </div>
            <SaleBadge p={p} />
            <StockEditor key={p.stock} p={p} onSaved={replace} />
            {p.minimumStock != null && <p className="text-sm text-muted-foreground">{t("ops.inputs.products.minimum", { qty: qty(p.minimumStock, p.unit) })}</p>}
            <Button variant="outline" className="w-full sm:w-auto sm:self-start" onClick={() => setEditing(p)}>
              {t("ops.inputs.products.edit")}
            </Button>
          </OpsCard>
        )}
        columns={[
          { id: "name", header: t("ops.common.name"), cell: (p) => <span className="font-semibold">{p.name}</span> },
          { id: "cat", header: t("ops.inputs.products.category"), cell: (p) => t(`ops.inputs.categories.${categoryCode(p.category) as (typeof INPUT_CATEGORIES)[number]}`), priority: 2 },
          { id: "price", header: t("ops.inputs.products.price"), cell: (p) => `${f.money(p.price)} ${t("ops.inputs.products.perUnit", { unit: unitName(p.unit) })}` },
          { id: "stock", header: t("ops.inputs.products.inStock"), cell: (p) => <StockEditor key={p.stock} p={p} onSaved={replace} /> },
          { id: "status", header: t("ops.common.status"), cell: (p) => <SaleBadge p={p} /> },
          {
            id: "act",
            header: <span className="sr-only">{t("ops.common.actions")}</span>,
            cell: (p) => (
              <Button variant="outline" size="sm" onClick={() => setEditing(p)}>
                {t("ops.inputs.products.edit")}
              </Button>
            ),
          },
        ]}
      />
      {editing && (
        <ProductDialog
          product={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void list.reload();
          }}
        />
      )}
    </div>
  );
}

function ProductDialog({ product, onClose, onSaved }: { product: InputProduct | null; onClose: () => void; onSaved: () => void }) {
  const t = useT();
  const errorText = useErrorText();
  const [name, setName] = useState(product?.name ?? "");
  const [category, setCategory] = useState(categoryCode(product?.category));
  const [description, setDescription] = useState(product?.description ?? "");
  const [price, setPrice] = useState(product ? String(num(product.price)) : "");
  const [unit, setUnit] = useState(product?.unit ?? "");
  const [stock, setStock] = useState(product ? String(product.stock) : "");
  const [minimum, setMinimum] = useState(product?.minimumStock != null ? String(product.minimumStock) : "");
  const [location, setLocation] = useState(product?.location ?? "");
  const [onSale, setOnSale] = useState(String(product?.status ?? "ACTIVE").toUpperCase() !== "INACTIVE");
  const [images, setImages] = useState<string[]>(product?.images ?? []);
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = t("ops.inputs.products.errors.name");
    if (!(Number(price) > 0)) e.price = t("ops.inputs.products.errors.price");
    if (!unit.trim()) e.unit = t("ops.inputs.products.errors.unit");
    if (!/^\d+$/.test(stock.trim())) e.stock = t("ops.inputs.products.errors.stock");
    if (minimum.trim() && !/^\d+$/.test(minimum.trim())) e.minimum = t("ops.inputs.products.errors.stock");
    if (!product && description.trim().length < 3) e.description = t("ops.inputs.products.errors.description");
    if (!location.trim()) e.location = t("ops.inputs.products.errors.location");
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    setError(null);
    const body: Record<string, unknown> = {
      name: name.trim(),
      category,
      description: description.trim() || undefined,
      price: Math.round(Number(price) * 100) / 100,
      unit: unit.trim(),
      stock: Number(stock),
      ...(minimum.trim() ? { minimumStock: Number(minimum) } : {}),
      location: location.trim(),
      status: onSale ? (Number(stock) > 0 ? "active" : "out_of_stock") : "inactive",
      ...(images.length || product?.images?.length ? { images } : {}),
    };
    try {
      const { imagesSaved } = await inputParityApi.saveProduct(product?.id ?? null, body);
      const msg = t("ops.inputs.products.saved", { name: name.trim() });
      showSuccess(msg);
      announce(msg);
      if (!imagesSaved) showWarning(t("ops.inputs.products.photosNotSaved"));
      onSaved();
    } catch (err) {
      setError(errorText(err, "ops.inputs.products.saveFailed"));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!product) return;
    setBusy(true);
    setError(null);
    try {
      await inputParityApi.deleteProduct(product.id);
      const msg = t("ops.inputs.products.deleted", { name: product.name });
      showSuccess(msg);
      announce(msg);
      onSaved();
    } catch (err) {
      setError(errorText(err, "ops.inputs.products.deleteFailed"));
    } finally {
      setBusy(false);
    }
  };

  const field = (key: string, label: string, node: ReactNode, hint?: string) => (
    <Field data-invalid={!!errors[key] || undefined}>
      <FieldLabel>{label}</FieldLabel>
      {node}
      {hint && <FieldDescription>{hint}</FieldDescription>}
      {errors[key] && <FieldError>{errors[key]}</FieldError>}
    </Field>
  );

  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={product ? t("ops.inputs.products.editTitle", { name: product.name }) : t("ops.inputs.products.add")}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          {confirmDelete ? (
            <Button variant="destructive" className="w-full sm:w-auto" disabled={busy} onClick={remove}>
              {busy ? t("common.states.saving") : t("ops.inputs.products.deleteConfirm")}
            </Button>
          ) : (
            <Button className="w-full sm:w-auto" disabled={busy || uploading} onClick={submit}>
              {busy ? t("common.states.saving") : t("ops.inputs.products.save")}
            </Button>
          )}
        </>
      }
    >
      {field("name", t("ops.common.name"), <Input value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name} />)}
      {field(
        "category",
        t("ops.inputs.products.category"),
        <OptionSelect value={category} onValueChange={setCategory} options={INPUT_CATEGORIES.map((c) => ({ value: c, label: t(`ops.inputs.categories.${c}`) }))} />,
      )}
      {field("price", t("ops.inputs.products.priceKsh"), <Input type="number" inputMode="decimal" min={0} value={price} onChange={(e) => setPrice(e.target.value)} aria-invalid={!!errors.price} />)}
      {field("unit", t("ops.inputs.products.unit"), <Input value={unit} onChange={(e) => setUnit(e.target.value)} aria-invalid={!!errors.unit} />, t("ops.inputs.products.unitHint"))}
      {field("stock", t("ops.inputs.products.inStock"), <Input type="number" inputMode="numeric" min={0} value={stock} onChange={(e) => setStock(e.target.value)} aria-invalid={!!errors.stock} />)}
      {field(
        "minimum",
        `${t("ops.inputs.products.minimumLabel")} (${t("common.form.optional")})`,
        <Input type="number" inputMode="numeric" min={0} value={minimum} onChange={(e) => setMinimum(e.target.value)} aria-invalid={!!errors.minimum} />,
        t("ops.inputs.products.minimumHint"),
      )}
      {field("location", t("ops.inputs.products.location"), <Input value={location} onChange={(e) => setLocation(e.target.value)} aria-invalid={!!errors.location} />)}
      {field("description", t("ops.inputs.products.description"), <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} aria-invalid={!!errors.description} />)}
      <PhotoPicker value={images} onChange={setImages} max={6} label={t("ops.inputs.products.photos")} hint={t("ops.inputs.products.photosHint")} onBusyChange={setUploading} />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-base font-semibold">{t("ops.inputs.products.saleLabel")}</legend>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant={onSale ? "secondary" : "outline"} aria-pressed={onSale} onClick={() => setOnSale(true)}>
            {t("ops.inputs.products.onSale")}
          </Button>
          <Button type="button" variant={!onSale ? "secondary" : "outline"} aria-pressed={!onSale} onClick={() => setOnSale(false)}>
            {t("ops.inputs.products.offSale")}
          </Button>
        </div>
      </fieldset>
      {product &&
        (confirmDelete ? (
          <div className="flex flex-col gap-2 rounded-lg bg-destructive-tint p-3 text-destructive-ink">
            <p className="text-base font-semibold">{t("ops.inputs.products.deleteBody", { name: product.name })}</p>
            <Button variant="outline" className="w-full sm:w-auto sm:self-start" onClick={() => setConfirmDelete(false)}>
              {t("ops.inputs.products.keepProduct")}
            </Button>
          </div>
        ) : (
          <Button variant="destructive-outline" className="w-full sm:w-auto sm:self-start" onClick={() => setConfirmDelete(true)}>
            {t("ops.inputs.products.delete")}
          </Button>
        ))}
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

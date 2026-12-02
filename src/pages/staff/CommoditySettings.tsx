/**
 * Staff / admin — produce settings: the varieties, kinds of produce (with the
 * units they are sold in) and quality grades that the listing and stock forms
 * offer. Rows show names, not system codes; every row button is named.
 */
import { useState } from "react";
import { IconPlus } from "@tabler/icons-react";
import { useT } from "@/i18n";
import { apiGet, apiPost } from "@/lib/api-client";
import { showSuccess } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { useCatalog } from "@/contexts/CatalogContext";
import type { QuantityTypeConfig, VarietyConfig } from "@/services/catalogService";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { InlineError, OpsCard, OpsDialog, focusFirstInvalid, useErrorText, useLoad } from "@/components/ops/kit";
import "@/i18n/ns/ops";

const quiet = { showErrorToast: false } as const;
type Tab = "varieties" | "productTypes" | "qualityGrades";
const TABS: Tab[] = ["varieties", "productTypes", "qualityGrades"];
const ENDPOINT: Record<Tab | "units", string> = {
  varieties: "/catalog/varieties",
  productTypes: "/catalog/product-types",
  qualityGrades: "/catalog/quality-grades",
  units: "/catalog/quantity-types",
};
type Item = VarietyConfig & { productTypeCode?: string };
type Editing = { kind: Tab | "units"; item: Item | null; productTypeCode?: string };

/** A system code from a name: "Orange Sweet Potato" → ORANGE_SWEET_POTATO. */
const toCode = (label: string) =>
  label
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .toUpperCase()
    .slice(0, 64);
const list = <T,>(r: unknown): T[] => (Array.isArray(r) ? (r as T[]) : []);
const byOrder = (a: Item, b: Item) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label);

export function CommoditySettings() {
  const t = useT();
  const { refetch } = useCatalog();
  const [tab, setTab] = useState<Tab>("varieties");
  const data = useLoad(async () => {
    const q = { includeInactive: "true" };
    const [varieties, productTypes, qualityGrades, units] = await Promise.all([
      apiGet<unknown>(ENDPOINT.varieties, q, quiet).then(list<Item>),
      apiGet<unknown>(ENDPOINT.productTypes, q, quiet).then(list<Item>),
      apiGet<unknown>(ENDPOINT.qualityGrades, q, quiet).then(list<Item>),
      apiGet<unknown>(ENDPOINT.units, q, quiet).then(list<QuantityTypeConfig>),
    ]);
    return { varieties, productTypes, qualityGrades, units };
  }, []);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [deleting, setDeleting] = useState<QuantityTypeConfig | null>(null);
  const reload = async () => {
    await Promise.all([data.reload(), refetch()]);
  };

  const active = (i: Item) => (
    <StatusChip size="sm" tone={i.isActive ? ("success" as const) : ("neutral" as const)} label={i.isActive ? t("ops.staff.produce.shown") : t("ops.staff.produce.hidden")} />
  );
  const editBtn = (kind: Tab | "units", i: Item, className?: string) => (
    <Button variant="outline" size="sm" className={className} onClick={() => setEditing({ kind, item: i, productTypeCode: i.productTypeCode })} aria-label={t("ops.staff.produce.editNamed", { name: i.label })}>
      {t("ops.staff.produce.edit")}
    </Button>
  );
  const items = (data.data?.[tab] ?? []).slice().sort(byOrder);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t("ops.staff.produce.title")}
        description={t("ops.staff.produce.description")}
        actions={
          <Button className="w-full md:w-auto" disabled={!data.data} onClick={() => setEditing({ kind: tab, item: null })}>
            <IconPlus aria-hidden="true" />
            {t(`ops.staff.produce.tabs.${tab}.add`)}
          </Button>
        }
      />
      <div role="tablist" aria-label={t("ops.staff.produce.title")} className="flex flex-wrap gap-2 border-b border-border">
        {TABS.map((x) => (
          <button
            key={x}
            role="tab"
            type="button"
            aria-selected={tab === x}
            onClick={() => setTab(x)}
            className={cn("-mb-px min-h-12 border-b-2 px-4 text-base font-semibold", tab === x ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}
          >
            {t(`ops.staff.produce.tabs.${x}.name`)}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={t(`ops.staff.produce.tabs.${tab}.name`)} className="flex flex-col gap-4">
        <p className="text-base text-muted-foreground">{t(`ops.staff.produce.tabs.${tab}.about`)}</p>
        {data.error ? (
          <ErrorState error={data.error} onRetry={data.reload} />
        ) : !data.data ? (
          <SkeletonList count={3} />
        ) : (
          <DataList<Item>
            label={t(`ops.staff.produce.tabs.${tab}.name`)}
            items={items}
            getKey={(i) => i.id ?? i.code}
            empty={<EmptyState title={t(`ops.staff.produce.tabs.${tab}.empty`)} offlineAware={false} />}
            renderCard={(i) => (
              <OpsCard as="article">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="text-lg font-bold">{i.label}</h3>
                  {active(i)}
                </div>
                {i.description && <p className="text-base text-muted-foreground">{i.description}</p>}
                {tab === "productTypes" && <Units data={data.data?.units ?? []} type={i} onEdit={setEditing} onDelete={setDeleting} />}
                {editBtn(tab, i, "w-full sm:w-auto sm:self-start")}
              </OpsCard>
            )}
            columns={[
              {
                id: "name",
                header: t("ops.common.name"),
                className: "whitespace-normal",
                cell: (i) => (
                  <span className="flex flex-col">
                    <span className="font-semibold">{i.label}</span>
                    {i.description && <span className="text-sm text-muted-foreground">{i.description}</span>}
                  </span>
                ),
              },
              ...(tab === "productTypes"
                ? [{ id: "units", header: t("ops.staff.produce.units"), className: "whitespace-normal", cell: (i: Item) => <Units data={data.data?.units ?? []} type={i} onEdit={setEditing} onDelete={setDeleting} /> }]
                : []),
              { id: "shown", header: t("ops.staff.produce.inForms"), cell: active },
              { id: "order", header: t("ops.staff.produce.order"), align: "right", priority: 2, cell: (i) => i.sortOrder + 1 },
              { id: "act", header: <span className="sr-only">{t("ops.common.actions")}</span>, align: "right", cell: (i) => editBtn(tab, i) },
            ]}
          />
        )}
      </div>
      {editing && (
        <ItemDialog
          editing={editing}
          productTypeLabel={data.data?.productTypes.find((p) => p.code === editing.productTypeCode)?.label}
          nextOrder={editing.kind === "units" ? (data.data?.units ?? []).filter((u) => u.productTypeCode === editing.productTypeCode).length : (data.data?.[editing.kind as Tab] ?? []).length}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void reload();
          }}
        />
      )}
      {deleting && (
        <DeleteUnitDialog
          unit={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            setDeleting(null);
            void reload();
          }}
        />
      )}
    </div>
  );
}

/** Units a kind of produce is sold in, each with named Edit / Delete buttons. */
function Units({ data, type, onEdit, onDelete }: { data: QuantityTypeConfig[]; type: Item; onEdit: (e: Editing) => void; onDelete: (u: QuantityTypeConfig) => void }) {
  const t = useT();
  const units = data.filter((u) => u.productTypeCode === type.code).sort((a, b) => a.sortOrder - b.sortOrder);
  return (
    <div className="flex flex-col gap-2">
      {units.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("ops.staff.produce.noUnits")}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {units.map((u) => (
            <li key={u.id ?? u.code} className="flex flex-wrap items-center gap-2">
              <span className="text-base">{u.label}</span>
              {!u.isActive && <span className="text-sm text-muted-foreground">({t("ops.staff.produce.hidden")})</span>}
              <Button variant="ghost" size="sm" onClick={() => onEdit({ kind: "units", item: { ...u, productTypeCode: u.productTypeCode }, productTypeCode: type.code })} aria-label={t("ops.staff.produce.editNamed", { name: u.label })}>
                {t("ops.staff.produce.edit")}
              </Button>
              <Button variant="ghost" size="sm" className="text-destructive-ink" onClick={() => onDelete(u)} aria-label={t("ops.staff.produce.deleteNamed", { name: u.label })}>
                {t("ops.staff.produce.delete")}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Button variant="outline" size="sm" className="self-start" onClick={() => onEdit({ kind: "units", item: null, productTypeCode: type.code })} aria-label={t("ops.staff.produce.addUnitFor", { name: type.label })}>
        <IconPlus aria-hidden="true" />
        {t("ops.staff.produce.addUnit")}
      </Button>
    </div>
  );
}

function ItemDialog({ editing, productTypeLabel, nextOrder, onClose, onSaved }: { editing: Editing; productTypeLabel?: string; nextOrder: number; onClose: () => void; onSaved: () => void }) {
  const t = useT();
  const errorText = useErrorText();
  const it = editing.item;
  const [label, setLabel] = useState(it?.label ?? "");
  const [code, setCode] = useState(it?.code ?? "");
  const [codeTouched, setCodeTouched] = useState(false);
  const [description, setDescription] = useState(it?.description ?? "");
  const [isActive, setIsActive] = useState(it?.isActive ?? true);
  const [order, setOrder] = useState(String((it?.sortOrder ?? nextOrder) + 1));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const kindKey = editing.kind === "units" ? "unit" : editing.kind;
  const shownCode = it ? it.code : codeTouched ? code : toCode(label);

  const save = async () => {
    const e: Record<string, string> = {};
    if (!label.trim()) e.label = t("ops.staff.produce.errors.label");
    if (!it && !shownCode) e.code = t("ops.staff.produce.errors.code");
    const n = Number(order);
    if (!Number.isInteger(n) || n < 1) e.order = t("ops.staff.produce.errors.order");
    setErrors(e);
    if (Object.keys(e).length) return focusFirstInvalid();
    setBusy(true);
    setError(null);
    try {
      await apiPost(
        ENDPOINT[editing.kind],
        {
          ...(editing.kind === "units" ? { productTypeCode: editing.productTypeCode } : {}),
          code: shownCode,
          label: label.trim(),
          description: description.trim() || undefined,
          isActive,
          sortOrder: n - 1,
        },
        quiet,
      );
      showSuccess(t("ops.staff.produce.saved", { name: label.trim() }));
      onSaved();
    } catch (err) {
      setError(errorText(err, "ops.staff.produce.saveFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={it ? t("ops.staff.produce.editTitle", { name: it.label }) : t(`ops.staff.produce.addTitle.${kindKey}`, { name: productTypeLabel ?? "" })}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button className="w-full sm:w-auto" disabled={busy} onClick={save}>
            {busy ? t("common.states.saving") : t("common.actions.save")}
          </Button>
        </>
      }
    >
      <Field>
        <FieldLabel>{t("ops.common.name")}</FieldLabel>
        <Input value={label} onChange={(e) => setLabel(e.target.value)} aria-invalid={!!errors.label} />
        {errors.label && <FieldError>{errors.label}</FieldError>}
      </Field>
      {it && <p className="text-sm text-muted-foreground">{t("ops.staff.produce.codeIs", { code: it.code })}</p>}
      {!it && (
        <Field>
          <FieldLabel>{t("ops.staff.produce.code")}</FieldLabel>
          <Input
            value={shownCode}
            onChange={(e) => {
              setCodeTouched(true);
              setCode(toCode(e.target.value));
            }}
            aria-invalid={!!errors.code}
          />
          <FieldDescription>{t("ops.staff.produce.codeHelp")}</FieldDescription>
          {errors.code && <FieldError>{errors.code}</FieldError>}
        </Field>
      )}
      <Field>
        <FieldLabel>
          {t("ops.staff.produce.descriptionLabel")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
        </FieldLabel>
        <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
      </Field>
      <Field>
        <FieldLabel>{t("ops.staff.produce.order")}</FieldLabel>
        <Input type="number" inputMode="numeric" min={1} className="w-32" value={order} onChange={(e) => setOrder(e.target.value)} aria-invalid={!!errors.order} />
        <FieldDescription>{t("ops.staff.produce.orderHelp")}</FieldDescription>
        {errors.order && <FieldError>{errors.order}</FieldError>}
      </Field>
      <label className="flex min-h-12 items-center gap-3 text-base">
        <input type="checkbox" className="size-5" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
        {t("ops.staff.produce.showInForms")}
      </label>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

function DeleteUnitDialog({ unit, onClose, onDeleted }: { unit: QuantityTypeConfig; onClose: () => void; onDeleted: () => void }) {
  const t = useT();
  const errorText = useErrorText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const del = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiPost("/catalog/quantity-types/delete", { productTypeCode: unit.productTypeCode, code: unit.code }, quiet);
      showSuccess(t("ops.staff.produce.deleted", { name: unit.label }));
      onDeleted();
    } catch (e) {
      setError(errorText(e, "ops.staff.produce.deleteFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.staff.produce.deleteTitle", { name: unit.label })}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button variant="destructive" className="w-full sm:w-auto" disabled={busy} onClick={del}>
            {t("ops.staff.produce.delete")}
          </Button>
        </>
      }
    >
      <p className="text-base">{t("ops.staff.produce.deleteBody")}</p>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

/**
 * Stock at the centre: one card per batch (kg large, age in plain words) with
 * "Record loss" for spoiled or damaged produce.
 */
import { useMemo, useState } from "react";
import { useFormat, useT } from "@/i18n";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { aggApi, num, personName, type InventoryBatch } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { DataList } from "@/components/ui/data-list";
import { StatusChip } from "@/components/ui/status-chip";
import { Quantity } from "@/components/ui/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { Fact, Facts, InlineError, OpsCard, OpsDialog, ageBand, daysSince, useErrorText, useGradeLabel, useLoad, useVarietyLabel } from "@/components/ops/kit";
import { CenterPicker, useMyCenter } from "@/components/ops/aggregation";
import "@/i18n/ns/ops";

const LOSS_CATEGORIES = ["SPOILAGE", "DAMAGE", "EXPIRED", "OTHER"] as const;

function AgeChip({ date }: { date: string }) {
  const t = useT();
  const days = daysSince(date);
  const band = ageBand(days);
  const tone = band === "fresh" ? "success" : band === "use_soon" ? "warning" : "danger";
  return <StatusChip tone={tone} size="sm" label={t(`ops.aggregation.stock.age.${band}`, { days })} />;
}

export function InventoryManagement() {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const { center, centers, error: centerError, reload: reloadCenters, select } = useMyCenter();
  const inv = useLoad(() => aggApi.inventory(center?.id), [center?.id], !!center?.id);
  const [loss, setLoss] = useState<InventoryBatch | null>(null);

  const batches = useMemo(
    () => (inv.data ?? []).filter((b) => num(b.quantity) > 0).sort((a, b) => new Date(a.stockInDate).getTime() - new Date(b.stockInDate).getTime()),
    [inv.data],
  );
  const total = batches.reduce((s, b) => s + num(b.quantity), 0);
  const capacity = num(center?.totalCapacity);
  const byVariety = useMemo(() => {
    const m = new Map<string, number>();
    for (const b of batches) m.set(b.variety, (m.get(b.variety) ?? 0) + num(b.quantity));
    return [...m.entries()];
  }, [batches]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("ops.aggregation.stock.title")} description={center?.name} />
      <CenterPicker centers={centers} value={center?.id} onChange={select} />
      {centerError ? <ErrorState error={centerError} onRetry={reloadCenters} /> : null}

      {inv.data && (
        <OpsCard>
          <Facts>
            <Fact label={t("ops.aggregation.stock.total")}>
              <Quantity kg={total} size="xl" />
            </Fact>
            {capacity > 0 && <Fact label={t("ops.aggregation.stock.space")}>{t("ops.aggregation.stock.spaceValue", { kg: f.kg(Math.max(0, capacity - total)) })}</Fact>}
            {byVariety.map(([v, kg]) => (
              <Fact key={v} label={variety(v)}>
                {f.kg(kg)}
              </Fact>
            ))}
          </Facts>
          <p className="text-sm text-muted-foreground">{t("ops.aggregation.stock.ageRule")}</p>
        </OpsCard>
      )}

      <DataList<InventoryBatch>
        label={t("ops.aggregation.stock.batches")}
        items={batches}
        getKey={(b) => b.id}
        loading={inv.loading}
        error={inv.error || undefined}
        onRetry={inv.reload}
        empty={<EmptyState title={t("ops.aggregation.stock.empty")} description={t("ops.aggregation.stock.emptyBody")} />}
        renderCard={(b) => (
          <OpsCard as="article">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-lg font-bold">
                  {variety(b.variety)} · {grade(b.qualityGrade)}
                </h3>
                <p className="text-base text-muted-foreground">{personName(b.farmer, b.farmerName ?? "")}</p>
              </div>
              <Quantity kg={b.quantity} size="lg" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <AgeChip date={b.stockInDate} />
              <span className="text-sm text-muted-foreground">
                {t("ops.aggregation.batchCodeValue", { code: b.batchId })} · {t("ops.aggregation.stock.inSince", { date: f.date(b.stockInDate) })}
              </span>
            </div>
            <Button variant="outline" className="w-full sm:w-auto" onClick={() => setLoss(b)}>
              {t("ops.aggregation.stock.recordLoss")}
            </Button>
          </OpsCard>
        )}
        columns={[
          { id: "what", header: t("ops.common.produce"), cell: (b) => `${variety(b.variety)} · ${grade(b.qualityGrade)}` },
          { id: "qty", header: t("ops.common.quantity"), cell: (b) => <Quantity kg={b.quantity} size="sm" />, align: "right" },
          { id: "age", header: t("ops.aggregation.stock.ageHeader"), cell: (b) => <AgeChip date={b.stockInDate} /> },
          { id: "farmer", header: t("ops.common.farmer"), cell: (b) => personName(b.farmer, b.farmerName ?? ""), priority: 2 },
          { id: "batch", header: t("ops.aggregation.batchCode"), cell: (b) => b.batchId, priority: 2 },
          {
            id: "act",
            header: <span className="sr-only">{t("ops.common.actions")}</span>,
            cell: (b) => (
              <Button variant="outline" size="sm" onClick={() => setLoss(b)}>
                {t("ops.aggregation.stock.recordLoss")}
              </Button>
            ),
          },
        ]}
      />

      {loss && center && (
        <LossDialog
          batch={loss}
          centerId={center.id}
          onClose={() => setLoss(null)}
          onSaved={() => {
            setLoss(null);
            void inv.reload();
          }}
        />
      )}
    </div>
  );
}

function LossDialog({ batch, centerId, onClose, onSaved }: { batch: InventoryBatch; centerId: string; onClose: () => void; onSaved: () => void }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const errorText = useErrorText();
  const max = num(batch.quantity);
  const [kg, setKg] = useState("");
  const [category, setCategory] = useState<string>("SPOILAGE");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    const qty = Number(kg);
    if (!Number.isFinite(qty) || qty <= 0) return setError(t("ops.aggregation.stock.lossKgRequired"));
    if (qty > max) return setError(t("ops.aggregation.stock.lossTooMuch", { kg: f.kg(max) }));
    setBusy(true);
    setError(null);
    try {
      await aggApi.recordLoss({
        centerId,
        inventoryItemId: batch.id,
        batchId: batch.batchId,
        variety: batch.variety,
        quantity: qty,
        qualityGrade: String(batch.qualityGrade ?? "B").toUpperCase(),
        category,
        reason: t(`ops.aggregation.stock.lossCategories.${category as (typeof LOSS_CATEGORIES)[number]}`),
        notes: notes.trim() || undefined,
      });
      const msg = t("ops.aggregation.stock.lossSaved", { kg: f.kg(qty) });
      showSuccess(msg);
      announce(msg);
      onSaved();
    } catch (e) {
      setError(errorText(e, "ops.aggregation.stock.lossFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.aggregation.stock.lossTitle")}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button variant="destructive" className="w-full sm:w-auto" disabled={busy} onClick={submit}>
            {busy ? t("common.states.saving") : t("ops.aggregation.stock.lossConfirm")}
          </Button>
        </>
      }
    >
      <p className="text-base">
        {t("ops.aggregation.stock.lossBody", { variety: variety(batch.variety), code: batch.batchId, kg: f.kg(max) })}
      </p>
      <Field>
        <FieldLabel>{t("ops.aggregation.stock.lossKg")}</FieldLabel>
        <Input type="number" inputMode="decimal" min={0} max={max} step="0.1" value={kg} onChange={(e) => setKg(e.target.value)} />
        <FieldDescription>{t("ops.aggregation.stock.lossKgHint", { kg: f.kg(max) })}</FieldDescription>
      </Field>
      <Field>
        <FieldLabel>{t("ops.aggregation.stock.lossWhy")}</FieldLabel>
        <OptionSelect
          value={category}
          onValueChange={setCategory}
          options={LOSS_CATEGORIES.map((c) => ({ value: c, label: t(`ops.aggregation.stock.lossCategories.${c}`) }))}
        />
      </Field>
      <Field>
        <FieldLabel>
          {t("ops.common.notes")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
        </FieldLabel>
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
      </Field>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

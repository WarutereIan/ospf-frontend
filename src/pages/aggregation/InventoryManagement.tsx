/**
 * Stock at the centre: totals (set aside vs free, space used), age bands as
 * tap-to-filter cards (fresh < 5 days, ageing 5–7, critical > 7), search and
 * filters, one card per batch → batch detail sheet (where it is, storage
 * conditions, set-aside, movements) and "Record loss". CSV of what is shown.
 */
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { IconDownload } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { downloadCsv } from "@/lib/csv";
import { nairobiToday } from "@/lib/format";
import { isUngraded } from "@/lib/grade";
import { aggApi, num, personName } from "@/services/opsApi";
import { aggParityApi, type AgeBandCode, type InventoryRow } from "@/services/aggParityApi";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { DataList } from "@/components/ui/data-list";
import { Quantity } from "@/components/ui/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { Fact, Facts, InlineError, OpsCard, OpsDialog, useErrorText, useGradeLabel, useLoad, useVarietyLabel } from "@/components/ops/kit";
import { CenterPicker, useMyCenter } from "@/components/ops/aggregation";
import { AgeBandChip, BatchDetailSheet } from "@/components/ops/agg-batch";
import { ChoiceChips } from "@/components/ops/agg-grading";
import "@/i18n/ns/ops";

const LOSS_CATEGORIES = ["SPOILAGE", "DAMAGE", "EXPIRED", "OTHER"] as const;
const BANDS: AgeBandCode[] = ["FRESH", "AGING", "CRITICAL"];
type GradeFilter = "A" | "B" | "C" | "UNGRADED";
const BAND_STYLE: Record<AgeBandCode, string> = {
  FRESH: "border-success bg-success-tint text-success-ink",
  AGING: "border-warning bg-warning-tint text-warning-ink",
  CRITICAL: "border-destructive bg-destructive-tint text-destructive-ink",
};

const gradeKey = (g: string | null | undefined): GradeFilter => (isUngraded(g) || !g ? "UNGRADED" : (String(g).toUpperCase() as GradeFilter));

export function InventoryManagement() {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const [params, setParams] = useSearchParams();
  const { center, centers, error: centerError, reload: reloadCenters, select } = useMyCenter();
  const inv = useLoad(() => aggParityApi.inventory({ centerId: center?.id }), [center?.id], !!center?.id);
  const [loss, setLoss] = useState<InventoryRow | null>(null);
  const [detail, setDetail] = useState<InventoryRow | null>(null);
  const [search, setSearch] = useState("");
  const [varietyFilter, setVarietyFilter] = useState<string>("all");
  const [gradeFilter, setGradeFilter] = useState<GradeFilter | null>(null);
  const bandParam = (params.get("band") ?? "").toUpperCase();
  const band = (BANDS as string[]).includes(bandParam) ? (bandParam as AgeBandCode) : null;
  const setBand = (b: AgeBandCode | null) => {
    const next = new URLSearchParams(params);
    if (b) next.set("band", b);
    else next.delete("band");
    setParams(next, { replace: true });
  };

  const batches = useMemo(
    () => (inv.data ?? []).filter((b) => num(b.quantity) > 0).sort((a, b) => new Date(a.stockInDate).getTime() - new Date(b.stockInDate).getTime()),
    [inv.data],
  );
  const totals = useMemo(() => {
    const bands: Record<AgeBandCode, { kg: number; batches: number }> = { FRESH: { kg: 0, batches: 0 }, AGING: { kg: 0, batches: 0 }, CRITICAL: { kg: 0, batches: 0 } };
    const byVariety = new Map<string, number>();
    let total = 0;
    let reserved = 0;
    for (const b of batches) {
      const kg = num(b.quantity);
      total += kg;
      reserved += b.reservedQuantity;
      bands[b.ageBand].kg += kg;
      bands[b.ageBand].batches += 1;
      byVariety.set(b.variety, (byVariety.get(b.variety) ?? 0) + kg);
    }
    return { total, reserved, bands, byVariety: [...byVariety.entries()] };
  }, [batches]);
  const varieties = totals.byVariety.map(([v]) => v);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return batches.filter((b) => {
      if (band && b.ageBand !== band) return false;
      if (varietyFilter !== "all" && b.variety !== varietyFilter) return false;
      if (gradeFilter && gradeKey(b.qualityGrade) !== gradeFilter) return false;
      if (!q) return true;
      return [b.batchId, personName(b.farmer, b.farmerName ?? ""), variety(b.variety)].some((s) => s.toLowerCase().includes(q));
    });
  }, [batches, band, varietyFilter, gradeFilter, search, variety]);
  const filtered = !!(band || varietyFilter !== "all" || gradeFilter || search.trim());

  const capacity = num(center?.totalCapacity);
  const pct = capacity > 0 ? Math.min(100, Math.round((totals.total / capacity) * 100)) : null;

  const exportCsv = () =>
    downloadCsv(
      `stock-${center?.code ?? "centre"}-${nairobiToday()}`,
      [
        t("ops.aggregation.batchCode"),
        t("ops.common.variety.label"),
        t("ops.aggregation.stockIn.grade"),
        t("ops.aggregation.batch.inStock"),
        t("ops.aggregation.batch.reserved"),
        t("ops.aggregation.batch.available"),
        t("ops.aggregation.batch.inSince"),
        t("ops.aggregation.inventory.ageDays"),
        t("ops.aggregation.inventory.bandHeader"),
        t("ops.common.farmer"),
        t("ops.aggregation.batch.location"),
      ],
      rows.map((b) => [
        b.batchId,
        variety(b.variety),
        grade(b.qualityGrade),
        num(b.quantity),
        b.reservedQuantity,
        b.availableQuantity,
        f.date(b.stockInDate),
        b.ageDays,
        t(`ops.aggregation.inventory.bands.${b.ageBand}`),
        personName(b.farmer, b.farmerName ?? ""),
        b.location ?? "",
      ]),
    );

  const card = (b: InventoryRow) => (
    <OpsCard as="article">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-lg font-bold">
            {variety(b.variety)} · {grade(b.qualityGrade)}
          </h2>
          <p className="text-base text-muted-foreground">{personName(b.farmer, b.farmerName ?? "")}</p>
        </div>
        <Quantity kg={b.quantity} size="lg" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <AgeBandChip band={b.ageBand} days={b.ageDays} />
        <span className="text-sm text-muted-foreground">
          {t("ops.aggregation.batchCodeValue", { code: b.batchId })} · {t("ops.aggregation.stock.inSince", { date: f.date(b.stockInDate) })}
        </span>
      </div>
      {b.reservedQuantity > 0 && (
        <p className="text-base">{t("ops.aggregation.inventory.reservedLine", { reserved: f.kg(b.reservedQuantity), available: f.kg(b.availableQuantity) })}</p>
      )}
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <Button variant="outline" className="w-full min-w-0 sm:w-auto" onClick={() => setDetail(b)}>
          {t("ops.aggregation.inventory.details")}
        </Button>
        <Button variant="outline" className="w-full min-w-0 sm:w-auto" onClick={() => setLoss(b)}>
          {t("ops.aggregation.stock.recordLoss")}
        </Button>
      </div>
    </OpsCard>
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("ops.aggregation.stock.title")} description={center?.name} />
      <CenterPicker centers={centers} value={center?.id} onChange={select} />
      {centerError ? <ErrorState error={centerError} onRetry={reloadCenters} /> : null}

      {inv.data && (
        <OpsCard>
          <Facts>
            <Fact label={t("ops.aggregation.stock.total")}>
              <Quantity kg={totals.total} size="xl" />
            </Fact>
            {totals.reserved > 0 && (
              <Fact label={t("ops.aggregation.inventory.reservedFree")}>
                {f.kg(totals.reserved)} / {f.kg(Math.max(0, totals.total - totals.reserved))}
              </Fact>
            )}
            {capacity > 0 && <Fact label={t("ops.aggregation.stock.space")}>{t("ops.aggregation.stock.spaceValue", { kg: f.kg(Math.max(0, capacity - totals.total)) })}</Fact>}
            {totals.byVariety.map(([v, kg]) => (
              <Fact key={v} label={variety(v)}>
                {f.kg(kg)}
              </Fact>
            ))}
          </Facts>
          {pct !== null && (
            <div className="flex flex-col gap-1">
              <span className="block h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
                <span className={cn("block h-full rounded-full", pct > 90 ? "bg-destructive" : pct > 70 ? "bg-warning" : "bg-success")} style={{ width: `${pct}%` }} />
              </span>
              <span className="text-sm text-muted-foreground">{t("ops.aggregation.todayPlus.full", { pct })}</span>
            </div>
          )}
        </OpsCard>
      )}

      {inv.data && batches.length > 0 && (
        <div role="group" aria-label={t("ops.aggregation.inventory.bandsLabel")} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {BANDS.map((b) => {
            const on = band === b;
            return (
              <button
                key={b}
                type="button"
                aria-pressed={on}
                onClick={() => setBand(on ? null : b)}
                className={cn("flex min-h-12 items-center justify-between gap-2 rounded-xl border-2 px-4 py-3 text-left", BAND_STYLE[b], on ? "ring-2 ring-foreground ring-offset-2" : "border-transparent")}
              >
                <span className="min-w-0">
                  <span className="block text-base font-semibold">{t(`ops.aggregation.inventory.bands.${b}`)}</span>
                  <span className="text-sm">
                    {t(`ops.aggregation.inventory.bandRule.${b}`)} · {t("ops.aggregation.inventory.batchCount", { count: totals.bands[b].batches })}
                  </span>
                </span>
                <span className="text-xl font-bold tabular-nums">{f.kg(totals.bands[b].kg)}</span>
              </button>
            );
          })}
        </div>
      )}

      {inv.data && batches.length > 0 && (
        <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
          <Field className="md:w-72">
            <FieldLabel>{t("ops.aggregation.inventory.search")}</FieldLabel>
            <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("ops.aggregation.inventory.searchPlaceholder")} />
          </Field>
          {varieties.length > 1 && (
            <Field className="md:w-60">
              <FieldLabel>{t("ops.common.variety.label")}</FieldLabel>
              <OptionSelect
                value={varietyFilter}
                onValueChange={setVarietyFilter}
                options={[{ value: "all", label: t("ops.common.all") }, ...varieties.map((v) => ({ value: v, label: variety(v) }))]}
              />
            </Field>
          )}
          <div className="flex min-w-0 flex-col gap-2">
            <p className="text-base font-semibold">{t("ops.aggregation.stockIn.grade")}</p>
            <ChoiceChips<GradeFilter>
              label={t("ops.aggregation.stockIn.grade")}
              allowClear
              value={gradeFilter}
              onChange={setGradeFilter}
              options={(["A", "B", "C", "UNGRADED"] as GradeFilter[]).map((g) => ({ value: g, label: g === "UNGRADED" ? t("common.grade.ungradedShort") : t("ops.common.grade", { grade: g }) }))}
            />
          </div>
        </div>
      )}

      {inv.data && batches.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p aria-live="polite" className="text-base text-muted-foreground">
            {t("ops.aggregation.inventory.showing", { count: rows.length, total: batches.length })}
          </p>
          <div className="flex flex-wrap gap-2">
            {filtered && (
              <Button
                variant="ghost"
                onClick={() => {
                  setBand(null);
                  setVarietyFilter("all");
                  setGradeFilter(null);
                  setSearch("");
                }}
              >
                {t("ops.aggregation.inventory.clear")}
              </Button>
            )}
            <Button variant="outline" className="max-w-full whitespace-normal" onClick={exportCsv} disabled={rows.length === 0}>
              <IconDownload aria-hidden="true" />
              {t("ops.common.downloadCsv")}
            </Button>
          </div>
        </div>
      )}

      <DataList<InventoryRow>
        label={t("ops.aggregation.stock.batches")}
        items={rows}
        getKey={(b) => b.id}
        loading={inv.loading}
        error={inv.error || undefined}
        onRetry={inv.reload}
        empty={
          filtered ? (
            <EmptyState title={t("common.states.noResults")} offlineAware={false} />
          ) : (
            <EmptyState title={t("ops.aggregation.stock.empty")} description={t("ops.aggregation.stock.emptyBody")} />
          )
        }
        renderCard={card}
        columns={[
          { id: "what", header: t("ops.common.produce"), cell: (b) => `${variety(b.variety)} · ${gradeKey(b.qualityGrade) === "UNGRADED" ? t("common.grade.ungradedShort") : grade(b.qualityGrade)}` },
          { id: "qty", header: t("ops.common.quantity"), cell: (b) => <Quantity kg={b.quantity} size="sm" />, align: "right" },
          { id: "free", header: t("ops.aggregation.batch.available"), cell: (b) => f.kg(b.availableQuantity), align: "right", priority: 2 },
          { id: "age", header: t("ops.aggregation.stock.ageHeader"), cell: (b) => <AgeBandChip band={b.ageBand} days={b.ageDays} /> },
          { id: "farmer", header: t("ops.common.farmer"), cell: (b) => personName(b.farmer, b.farmerName ?? ""), priority: 3 },
          { id: "batch", header: t("ops.aggregation.batchCode"), cell: (b) => b.batchId, priority: 2, className: "max-w-44 whitespace-normal break-all" },
          {
            id: "act",
            header: <span className="sr-only">{t("ops.common.actions")}</span>,
            cell: (b) => (
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => setDetail(b)}>
                  {t("ops.aggregation.inventory.details")}
                </Button>
                <Button variant="outline" size="sm" onClick={() => setLoss(b)}>
                  {t("ops.aggregation.stock.recordLoss")}
                </Button>
              </div>
            ),
          },
        ]}
      />

      {detail && (
        <BatchDetailSheet
          row={detail}
          centerName={center?.name}
          onClose={() => setDetail(null)}
          onChanged={() => void inv.reload()}
          onRecordLoss={() => {
            setLoss(detail);
            setDetail(null);
          }}
        />
      )}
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

function LossDialog({ batch, centerId, onClose, onSaved }: { batch: InventoryRow; centerId: string; onClose: () => void; onSaved: () => void }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const errorText = useErrorText();
  // Stock set aside for orders cannot be written off.
  const max = batch.availableQuantity;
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
      <p className="text-base">{t("ops.aggregation.stock.lossBody", { variety: variety(batch.variety), code: batch.batchId, kg: f.kg(num(batch.quantity)) })}</p>
      {batch.reservedQuantity > 0 && <p className="text-base text-muted-foreground">{t("ops.aggregation.inventory.lossReserved", { kg: f.kg(batch.reservedQuantity) })}</p>}
      <Field>
        <FieldLabel>{t("ops.aggregation.stock.lossKg")}</FieldLabel>
        <Input type="number" inputMode="decimal" min={0} max={max} step="0.1" value={kg} onChange={(e) => setKg(e.target.value)} />
        <FieldDescription>{t("ops.aggregation.stock.lossKgHint", { kg: f.kg(max) })}</FieldDescription>
      </Field>
      <Field>
        <FieldLabel>{t("ops.aggregation.stock.lossWhy")}</FieldLabel>
        <OptionSelect value={category} onValueChange={setCategory} options={LOSS_CATEGORIES.map((c) => ({ value: c, label: t(`ops.aggregation.stock.lossCategories.${c}`) }))} />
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

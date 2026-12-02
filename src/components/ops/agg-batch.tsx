/**
 * One batch at the centre: age band chip and the detail sheet (where it is,
 * storage conditions — editable — stock set aside for orders, and every
 * movement in and out).
 */
import { useState } from "react";
import { IconPencil } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { aggParityApi, type AgeBandCode, type InventoryDetail, type InventoryRow, type Movement } from "@/services/aggParityApi";
import { num, personName } from "@/services/opsApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { StatusChip } from "@/components/ui/status-chip";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonText } from "@/components/ui/skeleton";
import { Fact, Facts, InlineError, OpsDialog, useErrorText, useGradeLabel, useLoad, useVarietyLabel } from "@/components/ops/kit";
import { ReceiptButton } from "@/components/ops/agg-receipt-lazy";
import "@/i18n/ns/ops";

const BAND_TONE: Record<AgeBandCode, "success" | "warning" | "danger"> = { FRESH: "success", AGING: "warning", CRITICAL: "danger" };

/** "Fresh · 2 days" / "Ageing · 6 days" / "Critical · 9 days" (text + colour). */
export function AgeBandChip({ band, days, size = "sm" }: { band: AgeBandCode; days: number; size?: "sm" | "md" }) {
  const t = useT();
  return <StatusChip tone={BAND_TONE[band]} size={size} label={t(`ops.aggregation.inventory.bandChip.${band}`, { count: days })} />;
}

function movementLabel(t: ReturnType<typeof useT>, m: Movement): string {
  if (m.kind === "LOSS" || (!m.kind && (m.category || m.reason))) return t("ops.aggregation.batch.moves.LOSS");
  const type = String(m.type ?? "").toUpperCase();
  if (type === "STOCK_OUT") {
    const d = String(m.dispatchType ?? "").toUpperCase();
    if (d === "LOCAL_SALE") return t("ops.aggregation.batch.moves.LOCAL_SALE");
    if (d === "TRANSFER") return t("ops.aggregation.batch.moves.TRANSFER_OUT");
    return t("ops.aggregation.batch.moves.STOCK_OUT");
  }
  if (type === "TRANSFER") return t("ops.aggregation.batch.moves.TRANSFER");
  return t("ops.aggregation.batch.moves.STOCK_IN");
}

export function BatchDetailSheet({
  row,
  centerName,
  onClose,
  onChanged,
  onRecordLoss,
}: {
  row: InventoryRow;
  centerName?: string;
  onClose: () => void;
  onChanged: () => void;
  onRecordLoss: () => void;
}) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const detail = useLoad(() => aggParityApi.inventoryItem(row.id), [row.id]);
  const d: InventoryDetail | InventoryRow = detail.data ?? row;
  const supported = detail.data !== null;
  const [editing, setEditing] = useState(false);
  const farmer = personName(row.farmer, row.farmerName ?? "");
  const when = (m: Movement) => m.at ?? m.createdAt ?? m.recordedAt ?? "";
  const moves = (detail.data?.movements ?? []).slice().sort((a, b) => new Date(when(b)).getTime() - new Date(when(a)).getTime());
  const reservations = (detail.data?.reservations ?? []).filter((r) => !r.status || r.status === "ACTIVE");
  const dash = t("ops.aggregation.batch.notRecorded");

  return (
    <OpsDialog
      open
      wide
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.aggregation.batch.title", { code: row.batchId })}
      footer={
        <Button variant="outline" className="w-full sm:w-auto" onClick={onRecordLoss}>
          {t("ops.aggregation.stock.recordLoss")}
        </Button>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-lg font-bold">
          {variety(row.variety)} · {grade(row.qualityGrade)}
        </span>
        <AgeBandChip band={row.ageBand} days={row.ageDays} />
      </div>
      <Facts>
        <Fact label={t("ops.aggregation.batch.inStock")}>{f.kg(num(row.quantity))}</Fact>
        <Fact label={t("ops.aggregation.batch.available")}>{f.kg(row.availableQuantity)}</Fact>
        {row.reservedQuantity > 0 && <Fact label={t("ops.aggregation.batch.reserved")}>{f.kg(row.reservedQuantity)}</Fact>}
        <Fact label={t("ops.aggregation.batch.inSince")}>{f.date(row.stockInDate)}</Fact>
        {farmer && <Fact label={t("ops.common.farmer")}>{farmer}</Fact>}
        <Fact label={t("ops.aggregation.centre")}>{(detail.data?.center?.name ?? centerName) || dash}</Fact>
      </Facts>

      <section aria-labelledby="storage-h" className="flex flex-col gap-3 rounded-xl border border-border p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="storage-h" className="text-lg font-bold">
            {t("ops.aggregation.batch.storage")}
          </h3>
          {supported && !editing && !detail.loading && (
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              <IconPencil aria-hidden="true" />
              {t("ops.aggregation.batch.edit")}
            </Button>
          )}
        </div>
        {editing && detail.data ? (
          <StorageForm
            item={detail.data}
            onCancel={() => setEditing(false)}
            onSaved={async () => {
              setEditing(false);
              await detail.reload();
              onChanged();
            }}
          />
        ) : (
          <>
            <Facts>
              <Fact label={t("ops.aggregation.batch.location")}>{d.location || dash}</Fact>
              <Fact label={t("ops.aggregation.batch.temperature")}>
                {typeof d.temperature === "number" ? t("ops.aggregation.batch.celsius", { value: d.temperature }) : dash}
              </Fact>
              <Fact label={t("ops.aggregation.batch.humidity")}>
                {typeof d.humidity === "number" ? t("ops.aggregation.batch.percent", { value: d.humidity }) : dash}
              </Fact>
              {"conditionsUpdatedAt" in d && d.conditionsUpdatedAt && <Fact label={t("ops.aggregation.batch.updated")}>{f.dateTime(d.conditionsUpdatedAt)}</Fact>}
            </Facts>
            {d.storageNotes && <p className="text-base">{d.storageNotes}</p>}
            {!supported && <p className="text-sm text-muted-foreground">{t("ops.common.notAvailableYet")}</p>}
          </>
        )}
      </section>

      {detail.error ? <ErrorState error={detail.error} onRetry={detail.reload} /> : null}
      {detail.loading && !detail.data ? <SkeletonText lines={3} /> : null}

      {reservations.length > 0 && (
        <section aria-labelledby="res-h" className="flex flex-col gap-2">
          <h3 id="res-h" className="text-lg font-bold">
            {t("ops.aggregation.batch.reservations")}
          </h3>
          <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
            {reservations.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <span className="text-base font-semibold">{r.order?.orderNumber ?? t("ops.common.order")}</span>
                <span className="text-base tabular-nums">{f.kg(num(r.quantity))}</span>
                {r.expiresAt && <span className="w-full text-sm text-muted-foreground">{t("ops.aggregation.reserve.until", { date: f.date(r.expiresAt) })}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {moves.length > 0 && (
        <section aria-labelledby="mov-h" className="flex flex-col gap-2">
          <h3 id="mov-h" className="text-lg font-bold">
            {t("ops.aggregation.batch.movements")}
          </h3>
          <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
            {moves.map((m) => (
              <li key={m.id} className="flex flex-col gap-1 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-base font-semibold">{movementLabel(t, m)}</span>
                  <span className="text-base font-bold tabular-nums">{f.kg(num(m.quantity))}</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {[when(m) ? f.dateTime(when(m)) : null, m.order?.orderNumber, m.buyerName, m.kind === "LOSS" ? m.reason : null].filter(Boolean).join(" · ")}
                </p>
                {(m.kind ? m.kind === "TRANSACTION" : !m.category && m.type) && (
                  <ReceiptButton transactionId={m.id} centerName={centerName} variant="link" size="sm" className="self-start px-0" />
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </OpsDialog>
  );
}

function StorageForm({ item, onCancel, onSaved }: { item: InventoryDetail; onCancel: () => void; onSaved: () => Promise<void> }) {
  const t = useT();
  const errorText = useErrorText();
  const [location, setLocation] = useState(item.location ?? "");
  const [temperature, setTemperature] = useState(typeof item.temperature === "number" ? String(item.temperature) : "");
  const [humidity, setHumidity] = useState(typeof item.humidity === "number" ? String(item.humidity) : "");
  const [notes, setNotes] = useState(item.storageNotes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tempNum = temperature === "" ? null : Number(temperature);
  const humNum = humidity === "" ? null : Number(humidity);
  const tempBad = tempNum !== null && (!Number.isFinite(tempNum) || tempNum < -10 || tempNum > 60);
  const humBad = humNum !== null && (!Number.isFinite(humNum) || humNum < 0 || humNum > 100);

  const save = async () => {
    if (tempBad || humBad) return setError(t("ops.aggregation.batch.rangeError"));
    setBusy(true);
    setError(null);
    try {
      await aggParityApi.updateInventoryItem(item.id, {
        location: location.trim(),
        temperature: tempNum,
        humidity: humNum,
        storageNotes: notes.trim(),
      });
      const msg = t("ops.aggregation.batch.saved");
      showSuccess(msg);
      announce(msg);
      await onSaved();
    } catch (e) {
      setError(errorText(e, "ops.aggregation.batch.saveFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <Field>
        <FieldLabel>{t("ops.aggregation.batch.location")}</FieldLabel>
        <Input value={location} maxLength={100} onChange={(e) => setLocation(e.target.value)} placeholder={t("ops.aggregation.batch.locationPlaceholder")} />
      </Field>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field data-invalid={tempBad || undefined}>
          <FieldLabel>{t("ops.aggregation.batch.temperatureC")}</FieldLabel>
          <Input type="number" inputMode="decimal" step="0.1" min={-10} max={60} value={temperature} aria-invalid={tempBad || undefined} onChange={(e) => setTemperature(e.target.value)} />
          <FieldDescription>{t("ops.aggregation.batch.temperatureHint")}</FieldDescription>
        </Field>
        <Field data-invalid={humBad || undefined}>
          <FieldLabel>{t("ops.aggregation.batch.humidityPct")}</FieldLabel>
          <Input type="number" inputMode="decimal" step="1" min={0} max={100} value={humidity} aria-invalid={humBad || undefined} onChange={(e) => setHumidity(e.target.value)} />
          <FieldDescription>{t("ops.aggregation.batch.humidityHint")}</FieldDescription>
        </Field>
      </div>
      <Field>
        <FieldLabel>
          {t("ops.common.notes")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
        </FieldLabel>
        <Textarea value={notes} maxLength={1000} rows={2} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <InlineError>{error}</InlineError>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button className="w-full sm:w-auto" disabled={busy} onClick={save}>
          {busy ? t("common.states.saving") : t("common.actions.save")}
        </Button>
        <Button variant="outline" className="w-full sm:w-auto" onClick={onCancel}>
          {t("common.actions.cancel")}
        </Button>
      </div>
    </div>
  );
}

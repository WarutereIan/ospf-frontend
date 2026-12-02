/**
 * Stock out: pick the order to release from a list (the release happens on the
 * order page). Secondary: stock leaving without an order — a local sale at the
 * centre, or (ward centres) sending produce to the main centre. Recent
 * dispatches with their receipts.
 */
import { useMemo, useState } from "react";
import { IconBuildingStore, IconTruckDelivery } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { aggApi, num, personName } from "@/services/opsApi";
import { aggParityApi, type AggCenterFull, type StockTxFull } from "@/services/aggParityApi";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { DataList } from "@/components/ui/data-list";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { Quantity } from "@/components/ui/money";
import { InlineError, OpsCard, OpsDialog, Section, focusFirstInvalid, useErrorText, useGradeLabel, useLoad, useVarietyLabel } from "@/components/ops/kit";
import { CenterOrderCard, CenterPicker, needsRelease, releaseActionKey, useMyCenter } from "@/components/ops/aggregation";
import { DispatchFields, EMPTY_DISPATCH, dispatchBody, useBatchOptionLabel, type DispatchValue } from "@/components/ops/agg-release";
import { PhotoPicker } from "@/components/ops/agg-photos";
import { ReceiptButton, ReceiptSheet } from "@/components/ops/agg-receipt-lazy";
import { toInventoryRow } from "@/services/aggParityApi";
import type { PickBatch } from "@/components/ops/agg-batches";
import "@/i18n/ns/ops";

type Kind = "LOCAL_SALE" | "TRANSFER";

export function StockOutForm() {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const { center, centers, error: centerError, reload: reloadCenters, select } = useMyCenter();
  const full = center as AggCenterFull | null;
  const isSatellite = String(full?.centerType ?? "").toUpperCase() === "SATELLITE" && !!full?.mainCenterId;
  const mainName = centers.find((c) => c.id === full?.mainCenterId)?.name;
  const data = useLoad(
    async () => {
      const [orders, out] = await Promise.all([
        aggApi.orders({ centerId: center?.id }),
        aggParityApi.movements({ centerId: center?.id, type: "STOCK_OUT", limit: 20 }),
      ]);
      return { orders, out };
    },
    [center?.id],
    !!center?.id,
  );
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<Kind | null>(null);
  const ready = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data.data?.orders ?? [])
      .filter(needsRelease)
      .filter((o) => !q || o.orderNumber.toLowerCase().includes(q) || personName(o.buyer).toLowerCase().includes(q));
  }, [data.data, search]);
  const out = data.data?.out ?? [];
  const what = (x: StockTxFull) => {
    const d = String(x.dispatchType ?? "").toUpperCase();
    if (x.order?.orderNumber) return x.order.orderNumber;
    if (d === "LOCAL_SALE") return t("ops.aggregation.dispatch.kinds.LOCAL_SALE");
    if (d === "TRANSFER") return t("ops.aggregation.dispatch.kinds.TRANSFER");
    return t("ops.aggregation.stockOut.noOrder");
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.aggregation.stockOut.title")} description={t("ops.aggregation.stockOut.description")} />
      <CenterPicker centers={centers} value={center?.id} onChange={select} />
      {centerError ? <ErrorState error={centerError} onRetry={reloadCenters} /> : null}
      <Section id="ready" title={t("ops.aggregation.today.toRelease")} count={data.data ? ready.length : undefined}>
        <Input type="search" aria-label={t("ops.aggregation.orders.search")} placeholder={t("ops.aggregation.orders.search")} value={search} onChange={(e) => setSearch(e.target.value)} />
        {data.error ? (
          <ErrorState error={data.error} onRetry={data.reload} />
        ) : data.loading && !data.data ? (
          <SkeletonList count={2} />
        ) : ready.length === 0 ? (
          <EmptyState title={t("ops.aggregation.stockOut.noneReady")} description={t("ops.aggregation.stockOut.noneReadyBody")} />
        ) : (
          <ul className="flex flex-col gap-3">
            {ready.map((o) => (
              <li key={o.id}>
                <CenterOrderCard order={o} actionLabel={t(releaseActionKey(o))} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section id="other" title={t("ops.aggregation.dispatch.otherTitle")}>
        <p className="text-base text-muted-foreground">{t("ops.aggregation.dispatch.otherBody")}</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="outline" className="w-full sm:w-auto" disabled={!center} onClick={() => setKind("LOCAL_SALE")}>
            <IconBuildingStore aria-hidden="true" />
            {t("ops.aggregation.dispatch.localSaleAction")}
          </Button>
          {isSatellite && (
            <Button variant="outline" className="w-full sm:w-auto" disabled={!center} onClick={() => setKind("TRANSFER")}>
              <IconTruckDelivery aria-hidden="true" />
              {t("ops.aggregation.dispatch.transferAction", { name: mainName ?? t("ops.aggregation.dispatch.mainCentre") })}
            </Button>
          )}
        </div>
      </Section>

      {out.length > 0 && (
        <Section id="out" title={t("ops.aggregation.stockOut.recent")}>
          <DataList<StockTxFull>
            label={t("ops.aggregation.stockOut.recent")}
            items={out}
            getKey={(x) => x.id}
            renderCard={(x) => (
              <OpsCard>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-lg font-bold tabular-nums">{what(x)}</p>
                    <p className="text-base text-muted-foreground">{[x.buyerName, variety(x.variety), grade(x.qualityGrade)].filter(Boolean).join(" · ")}</p>
                    <p className="text-sm text-muted-foreground">
                      {t("ops.aggregation.batchCodeValue", { code: x.batchId ?? "—" })} · {f.dateTime(x.createdAt)}
                    </p>
                    {x.dispatchDetails?.vehicleReg && (
                      <p className="text-sm text-muted-foreground">{[x.dispatchDetails.vehicleReg, x.dispatchDetails.driverName].filter(Boolean).join(" · ")}</p>
                    )}
                  </div>
                  <Quantity kg={x.quantity} />
                </div>
                <ReceiptButton transactionId={x.id} centerName={center?.name} size="sm" className="self-start" />
              </OpsCard>
            )}
            columns={[
              { id: "order", header: t("ops.common.order"), cell: (x) => what(x) },
              { id: "buyer", header: t("ops.common.buyer"), cell: (x) => x.buyerName ?? "" },
              { id: "what", header: t("ops.common.produce"), cell: (x) => `${variety(x.variety)} · ${grade(x.qualityGrade)}` },
              { id: "qty", header: t("ops.common.quantity"), cell: (x) => <Quantity kg={x.quantity} size="sm" />, align: "right" },
              { id: "batch", header: t("ops.aggregation.batchCode"), cell: (x) => x.batchId ?? "", priority: 2 },
              { id: "when", header: t("ops.common.when"), cell: (x) => f.dateTime(x.createdAt) },
              { id: "receipt", header: <span className="sr-only">{t("ops.aggregation.receipt.open")}</span>, cell: (x) => <ReceiptButton transactionId={x.id} centerName={center?.name} size="sm" /> },
            ]}
          />
        </Section>
      )}

      {kind && center && (
        <OtherDispatchDialog
          kind={kind}
          centerId={center.id}
          centerName={center.name}
          mainName={mainName}
          onClose={() => setKind(null)}
          onSaved={() => void data.reload()}
        />
      )}
    </div>
  );
}

function OtherDispatchDialog({
  kind,
  centerId,
  centerName,
  mainName,
  onClose,
  onSaved,
}: {
  kind: Kind;
  centerId: string;
  centerName: string;
  mainName?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useT();
  const f = useFormat();
  const errorText = useErrorText();
  const optionLabel = useBatchOptionLabel();
  const inv = useLoad(async () => {
    const rows = await aggParityApi.batches({ centerId, limit: 100 });
    if (rows) {
      return rows.map(
        (b): PickBatch => ({
          inventoryId: b.id,
          batchId: b.batchId,
          variety: b.variety,
          grade: b.qualityGrade ?? null,
          quantity: num(b.quantity),
          available: num(b.availableQuantity),
          reservedForOrder: 0,
          stockInDate: b.stockInDate,
          ageDays: b.ageDays,
          ageBand: b.ageBand,
          farmerName: b.farmerName ?? "",
        }),
      );
    }
    return (await aggApi.inventory(centerId)).map((raw) => {
      const b = toInventoryRow(raw);
      return {
        inventoryId: b.id,
        batchId: b.batchId,
        variety: b.variety,
        grade: b.qualityGrade ?? null,
        quantity: num(b.quantity),
        available: b.availableQuantity,
        reservedForOrder: 0,
        stockInDate: b.stockInDate,
        ageDays: b.ageDays,
        ageBand: b.ageBand,
        farmerName: personName(b.farmer, b.farmerName ?? ""),
      };
    });
  }, [centerId]);
  const batches = (inv.data ?? []).filter((b) => b.available > 0).sort((a, b) => new Date(a.stockInDate).getTime() - new Date(b.stockInDate).getTime());
  const [batchId, setBatchId] = useState<string | null>(null);
  const chosen = batches.find((b) => b.batchId === batchId);
  const [kg, setKg] = useState("");
  const [buyerName, setBuyerName] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [price, setPrice] = useState("");
  const [notes, setNotes] = useState("");
  const [dispatch, setDispatch] = useState<DispatchValue>(EMPTY_DISPATCH);
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [saved, setSaved] = useState<StockTxFull | null>(null);
  const qty = Number(kg);
  const max = chosen?.available ?? 0;
  const qtyOk = Number.isFinite(qty) && qty > 0 && qty <= max + 1e-9;
  const priceNum = price === "" ? undefined : Number(price);
  const priceOk = priceNum === undefined || (Number.isFinite(priceNum) && priceNum >= 0);

  const submit = async () => {
    setTried(true);
    if (!chosen) {
      setError(t("ops.aggregation.release.chooseBatch"));
      return focusFirstInvalid();
    }
    if (!qtyOk) {
      setError(t("ops.aggregation.release.qtyError", { kg: f.kg(max) }));
      return focusFirstInvalid();
    }
    if (!priceOk) return setError(t("ops.aggregation.dispatch.priceError"));
    setBusy(true);
    setError(null);
    try {
      const tx = await aggParityApi.stockOut({
        centerId,
        batchId: chosen.batchId,
        variety: chosen.variety,
        quantity: qty,
        dispatchType: kind,
        buyerName: kind === "LOCAL_SALE" ? buyerName.trim() || undefined : undefined,
        buyerPhone: kind === "LOCAL_SALE" ? buyerPhone.trim() || undefined : undefined,
        pricePerKg: kind === "LOCAL_SALE" ? priceNum : undefined,
        notes: notes.trim() || undefined,
        ...dispatchBody(dispatch),
        photos,
      });
      const msg =
        kind === "TRANSFER"
          ? t("ops.aggregation.dispatch.transferDone", { kg: f.kg(qty), name: mainName ?? t("ops.aggregation.dispatch.mainCentre") })
          : t("ops.aggregation.dispatch.saleDone", { kg: f.kg(qty) });
      showSuccess(msg);
      announce(msg);
      setSaved(tx);
      onSaved();
    } catch (e) {
      setError(errorText(e, "ops.aggregation.dispatch.failed"));
    } finally {
      setBusy(false);
    }
  };

  const title = kind === "TRANSFER" ? t("ops.aggregation.dispatch.transferTitle", { name: mainName ?? t("ops.aggregation.dispatch.mainCentre") }) : t("ops.aggregation.dispatch.localSaleTitle");

  if (saved) {
    return <ReceiptSheet transactionId={saved.id} fallback={saved} centerName={centerName} onClose={onClose} />;
  }

  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={title}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button className="w-full sm:w-auto" disabled={busy || inv.loading} onClick={submit}>
            {busy
              ? t("common.states.saving")
              : kind === "TRANSFER"
                ? qtyOk
                  ? t("ops.aggregation.dispatch.transferConfirm", { kg: f.kg(qty) })
                  : t("ops.aggregation.dispatch.transferConfirmPlain")
                : qtyOk
                  ? t("ops.aggregation.dispatch.saleConfirm", { kg: f.kg(qty) })
                  : t("ops.aggregation.dispatch.saleConfirmPlain")}
          </Button>
        </>
      }
    >
      <p className="text-base">{kind === "TRANSFER" ? t("ops.aggregation.dispatch.transferBody") : t("ops.aggregation.dispatch.saleBody")}</p>
      {inv.error ? (
        <ErrorState error={inv.error} onRetry={inv.reload} />
      ) : batches.length === 0 && !inv.loading ? (
        <p className="rounded-lg bg-warning-tint px-3 py-2 text-base text-warning-ink">{t("ops.aggregation.stock.empty")}</p>
      ) : (
        <Field data-invalid={(tried && !chosen) || undefined}>
          <FieldLabel>{t("ops.aggregation.orders.batch")}</FieldLabel>
          <OptionSelect
            value={batchId}
            onValueChange={(v) => {
              setBatchId(v);
              setKg("");
            }}
            placeholder={t("ops.aggregation.dispatch.chooseBatch")}
            options={batches.map((b) => ({ value: b.batchId, label: optionLabel(b, b.available) }))}
          />
          <FieldDescription>{t("ops.aggregation.dispatch.batchHint")}</FieldDescription>
        </Field>
      )}
      <Field data-invalid={(tried && !qtyOk) || undefined}>
        <FieldLabel>{t("ops.aggregation.dispatch.kg")}</FieldLabel>
        <Input type="number" inputMode="decimal" min={0} max={max || undefined} step="0.1" value={kg} aria-invalid={(tried && !qtyOk) || undefined} onChange={(e) => setKg(e.target.value)} />
        {chosen && <FieldDescription>{t("ops.aggregation.stock.lossKgHint", { kg: f.kg(max) })}</FieldDescription>}
      </Field>
      {kind === "LOCAL_SALE" && (
        <>
          <Field>
            <FieldLabel>
              {t("ops.aggregation.dispatch.buyerName")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
            </FieldLabel>
            <Input value={buyerName} maxLength={100} autoComplete="off" onChange={(e) => setBuyerName(e.target.value)} />
          </Field>
          <Field>
            <FieldLabel>
              {t("ops.aggregation.dispatch.buyerPhone")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
            </FieldLabel>
            <Input type="tel" inputMode="tel" maxLength={20} value={buyerPhone} autoComplete="off" onChange={(e) => setBuyerPhone(e.target.value)} />
          </Field>
          <Field data-invalid={!priceOk || undefined}>
            <FieldLabel>
              {t("ops.aggregation.dispatch.price")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
            </FieldLabel>
            <Input type="number" inputMode="decimal" min={0} step="1" value={price} aria-invalid={!priceOk || undefined} onChange={(e) => setPrice(e.target.value)} />
            {priceNum && qtyOk ? <FieldDescription>{t("ops.aggregation.dispatch.saleTotal", { total: f.money(priceNum * qty) })}</FieldDescription> : null}
          </Field>
        </>
      )}
      <DispatchFields value={dispatch} onChange={setDispatch} defaultOpen={kind === "TRANSFER"} />
      <PhotoPicker value={photos} onChange={setPhotos} label={t("ops.aggregation.photos.dispatchLabel")} />
      <Field>
        <FieldLabel>
          {t("ops.common.notes")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
        </FieldLabel>
        <Textarea value={notes} maxLength={2000} rows={2} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

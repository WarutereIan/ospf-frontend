/**
 * Stock in: deliveries waiting to be weighed (confirm / reject inline, pickup
 * notes and photos shown), a form for produce that walks in (farmer optional,
 * catalogue variety, no preset grade, optional checklist, photos, optional
 * link to an order or an existing batch) that ends with the batch code and a
 * receipt, and what came in recently (incl. ward transfers) with receipts.
 */
import { useEffect, useMemo, useState } from "react";
import { IconCheck, IconLink, IconPlus, IconStack2, IconX } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { useCatalog } from "@/contexts/CatalogContext";
import { aggApi, num, personName, type CenterFarmer } from "@/services/opsApi";
import { aggParityApi, type CenterOrder, type Grade, type GradingInput, type StockTxFull, type BatchRow } from "@/services/aggParityApi";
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
import { InlineError, OpsCard, OpsDialog, Section, displayPhone, focusFirstInvalid, useErrorText, useGradeLabel, useLoad, useVarietyLabel } from "@/components/ops/kit";
import { CenterPicker, StockInCard, StockTxChip, useMyCenter } from "@/components/ops/aggregation";
import { ChipGroup, GradePicker, GradingPanel, gradingFields } from "@/components/ops/agg-grading";
import { PhotoPicker } from "@/components/ops/agg-photos";
import { ReceiptButton, ReceiptSheet } from "@/components/ops/agg-receipt-lazy";
import { BatchCodeBox } from "@/components/ops/agg-label";
import { HowDoI } from "@/help/HowDoI";
import "@/i18n/ns/ops";

const IN_TYPES = ["STOCK_IN", "TRANSFER"];

export function StockInForm() {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const { center, centers, error: centerError, reload: reloadCenters, select } = useMyCenter();
  const list = useLoad(
    async () => (await aggParityApi.movements({ centerId: center?.id, limit: 80 })).filter((x) => IN_TYPES.includes(String(x.type).toUpperCase())),
    [center?.id],
    !!center?.id,
  );
  const [formOpen, setFormOpen] = useState(false);

  const waiting = (list.data ?? []).filter((x) => x.status === "PENDING_CONFIRMATION");
  const recent = (list.data ?? []).filter((x) => x.status !== "PENDING_CONFIRMATION").slice(0, 20);
  const who = (x: StockTxFull) =>
    String(x.type).toUpperCase() === "TRANSFER"
      ? t("ops.aggregation.ward.fromWard", { name: x.farmerName || personName(x.farmer, "") || t("ops.aggregation.ward.wardCentre") })
      : personName(x.farmer, x.farmerName ?? t("ops.aggregation.walkIn.noFarmer"));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("ops.aggregation.stockIn.title")}
        description={center?.name}
        actions={
          <Button className="w-full md:w-auto" onClick={() => setFormOpen(true)} disabled={!center}>
            <IconPlus aria-hidden="true" />
            {t("ops.aggregation.stockIn.recordWalkIn")}
          </Button>
        }
      />
      <HowDoI guides={["centre-weigh", "centre-walkin", "centre-checklist", "centre-receipts"]} />
      <CenterPicker centers={centers} value={center?.id} onChange={select} />
      {centerError ? <ErrorState error={centerError} onRetry={reloadCenters} /> : null}

      <Section id="waiting" title={t("ops.aggregation.today.toWeigh")} count={list.data ? waiting.length : undefined}>
        {list.error ? (
          <ErrorState error={list.error} onRetry={list.reload} />
        ) : list.loading && !list.data ? (
          <SkeletonList count={2} />
        ) : waiting.length === 0 ? (
          <EmptyState title={t("ops.aggregation.stockIn.noneWaiting")} description={t("ops.aggregation.stockIn.noneWaitingBody")} />
        ) : (
          <ul className="flex flex-col gap-3">
            {waiting.map((tx) => (
              <li key={tx.id}>
                <StockInCard tx={tx} onDone={() => void list.reload()} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      {recent.length > 0 && (
        <Section id="recent" title={t("ops.aggregation.stockIn.recent")}>
          <DataList<StockTxFull>
            label={t("ops.aggregation.stockIn.recent")}
            items={recent}
            getKey={(x) => x.id}
            renderCard={(x) => (
              <OpsCard>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-lg font-bold">{who(x)}</p>
                    <p className="text-base text-muted-foreground">
                      {variety(x.variety)} · {grade(x.qualityGrade)} · {f.dateTime(x.createdAt)}
                    </p>
                    {x.batchId && <p className="text-sm text-muted-foreground">{t("ops.aggregation.batchCodeValue", { code: x.batchId })}</p>}
                  </div>
                  <Quantity kg={x.quantity} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StockTxChip status={x.status} />
                  {x.status === "CONFIRMED" && <ReceiptButton transactionId={x.id} centerName={center?.name} size="sm" />}
                </div>
              </OpsCard>
            )}
            columns={[
              { id: "farmer", header: t("ops.common.farmer"), cell: (x) => who(x) },
              { id: "what", header: t("ops.common.produce"), cell: (x) => `${variety(x.variety)} · ${grade(x.qualityGrade)}` },
              { id: "qty", header: t("ops.common.quantity"), cell: (x) => <Quantity kg={x.quantity} size="sm" />, align: "right" },
              { id: "batch", header: t("ops.aggregation.batchCode"), cell: (x) => x.batchId ?? "", priority: 2 },
              { id: "when", header: t("ops.common.when"), cell: (x) => f.dateTime(x.createdAt) },
              { id: "status", header: t("ops.common.status"), cell: (x) => <StockTxChip status={x.status} /> },
              {
                id: "receipt",
                header: <span className="sr-only">{t("ops.aggregation.receipt.open")}</span>,
                cell: (x) => (x.status === "CONFIRMED" ? <ReceiptButton transactionId={x.id} centerName={center?.name} size="sm" /> : null),
              },
            ]}
          />
        </Section>
      )}

      {formOpen && center && (
        <WalkInDialog
          centerId={center.id}
          centerName={center.name}
          onClose={() => setFormOpen(false)}
          onSaved={() => void list.reload()}
        />
      )}
    </div>
  );
}

/** Small "linked" summary with a remove button (order or batch). */
function LinkedCard({ label, title, detail, onRemove }: { label: string; title: string; detail?: string; onRemove: () => void }) {
  const t = useT();
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-primary/40 bg-brand-orange-tint p-3">
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-base font-bold wrap-anywhere">{title}</p>
        {detail && <p className="text-sm text-muted-foreground">{detail}</p>}
      </div>
      <Button variant="outline" size="icon" aria-label={t("ops.aggregation.walkIn.removeLink", { what: title })} onClick={onRemove}>
        <IconX aria-hidden="true" />
      </Button>
    </div>
  );
}

function useDebounced(value: string, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const h = setTimeout(() => setV(value.trim()), ms);
    return () => clearTimeout(h);
  }, [value, ms]);
  return v;
}

const RECEIVABLE = ["IN_TRANSIT", "AT_AGGREGATION"];

function WalkInDialog({ centerId, centerName, onClose, onSaved }: { centerId: string; centerName: string; onClose: () => void; onSaved: () => void }) {
  const t = useT();
  const f = useFormat();
  const errorText = useErrorText();
  const varietyLabel = useVarietyLabel();
  const gradeLabel = useGradeLabel();
  const { varieties: catalogue } = useCatalog();
  const varietyOptions = useMemo(() => {
    const seen = new Set<string>();
    return catalogue
      .filter((v) => v.isActive !== false)
      .slice()
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .filter((v) => {
        const k = v.code.toUpperCase();
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .map((v) => ({ value: v.code, label: varietyLabel(v.code) }));
  }, [catalogue, varietyLabel]);

  // farmer (optional)
  const [search, setSearch] = useState("");
  const debounced = useDebounced(search);
  const farmers = useLoad(() => aggApi.farmers({ centerId, search: debounced || undefined }), [centerId, debounced]);
  const [farmer, setFarmer] = useState<CenterFarmer | null>(null);
  // links (optional)
  const [linkMode, setLinkMode] = useState<null | "order" | "batch">(null);
  const [linkSearch, setLinkSearch] = useState("");
  const linkQ = useDebounced(linkSearch);
  const orderResults = useLoad(
    async () => (linkQ.length >= 2 ? (await aggParityApi.searchOrders(linkQ)).filter((o) => RECEIVABLE.includes(o.status)) : []),
    [linkQ],
    linkMode === "order",
  );
  const batchResults = useLoad(
    async () => (linkQ.length >= 1 ? await aggParityApi.batches({ centerId, q: linkQ, limit: 20 }) : []),
    [centerId, linkQ],
    linkMode === "batch",
  );
  const [order, setOrder] = useState<CenterOrder | null>(null);
  const [batch, setBatch] = useState<BatchRow | null>(null);
  // produce
  const [variety, setVariety] = useState<string | null>(null);
  const [kg, setKg] = useState("");
  const [grade, setGrade] = useState<Grade | "UNGRADED" | null>(null);
  const [grading, setGrading] = useState<GradingInput>({});
  const [photos, setPhotos] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [saved, setSaved] = useState<StockTxFull | null>(null);
  const [savedForFarmer, setSavedForFarmer] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);

  const chosenVariety = order?.variety ?? batch?.variety ?? variety;
  const qty = Number(kg);
  const qtyOk = Number.isFinite(qty) && qty > 0;

  const reset = () => {
    setSaved(null);
    setFarmer(null);
    setOrder(null);
    setBatch(null);
    setVariety(null);
    setKg("");
    setGrade(null);
    setGrading({});
    setPhotos([]);
    setNotes("");
    setTried(false);
    setLinkMode(null);
  };

  const submit = async () => {
    setTried(true);
    if (!chosenVariety) {
      setError(t("ops.aggregation.walkIn.varietyRequired"));
      return focusFirstInvalid();
    }
    if (!qtyOk) {
      setError(t("ops.aggregation.stockIn.weightRequired"));
      return focusFirstInvalid();
    }
    if (!grade) {
      setError(t("ops.aggregation.walkIn.gradeRequired"));
      return focusFirstInvalid();
    }
    setBusy(true);
    setError(null);
    try {
      const tx = await aggParityApi.stockIn({
        centerId,
        variety: chosenVariety,
        quantity: qty,
        qualityGrade: grade === "UNGRADED" ? undefined : grade,
        farmerId: order ? undefined : farmer?.id,
        orderId: order?.id,
        batchId: batch?.batchId,
        ...gradingFields(grading),
        photos,
        notes: notes.trim() || undefined,
      });
      const who = farmer?.name ?? personName(order?.farmer, batch?.farmerName ?? "");
      const msg = who ? t("ops.aggregation.stockIn.saved", { name: who, kg: f.kg(qty) }) : t("ops.aggregation.walkIn.savedNoFarmer", { kg: f.kg(qty) });
      showSuccess(msg);
      announce(msg);
      setSaved({ ...tx, farmerName: tx.farmerName ?? (who || null) });
      // A known farmer's new batch without an order waits for the farmer to confirm the price (not on
      // sale yet). Adding to an existing batch tops up that batch's listing as it is.
      setSavedForFarmer(!order && !batch && !!farmer);
      onSaved();
    } catch (e) {
      setError(errorText(e, "ops.aggregation.stockIn.saveFailed"));
    } finally {
      setBusy(false);
    }
  };

  if (saved) {
    return (
      <OpsDialog
        open
        onOpenChange={(o) => !o && onClose()}
        title={t("ops.aggregation.walkIn.savedTitle")}
        footer={
          <>
            <Button variant="outline" className="w-full sm:w-auto" onClick={reset}>
              <IconPlus aria-hidden="true" />
              {t("ops.aggregation.walkIn.another")}
            </Button>
            <Button className="w-full sm:w-auto" onClick={onClose}>
              {t("ops.aggregation.walkIn.done")}
            </Button>
          </>
        }
      >
        <p role="status" className="flex items-center gap-2 text-lg font-bold text-success-ink">
          <IconCheck aria-hidden="true" className="size-6" />
          {t("ops.aggregation.walkIn.savedLine", { kg: f.kg(num(saved.quantity)), variety: varietyLabel(saved.variety), grade: gradeLabel(saved.qualityGrade) })}
        </p>
        {(saved.batchCode ?? saved.batchId) && <BatchCodeBox code={(saved.batchCode ?? saved.batchId) as string} tx={saved} centerName={centerName} />}
        {savedForFarmer && <p className="text-base">{t("ops.aggregation.stockIn.farmerConfirmsPrice")}</p>}
        {saved.recommendedGrade && saved.recommendedGrade !== saved.qualityGrade && (
          <p className="text-base text-muted-foreground">{t("ops.aggregation.walkIn.recommendedWas", { grade: saved.recommendedGrade })}</p>
        )}
        <Button variant="outline" className="w-full sm:w-auto" onClick={() => setReceiptOpen(true)}>
          {t("ops.aggregation.walkIn.showReceipt")}
        </Button>
        {receiptOpen && <ReceiptSheet transactionId={saved.id} fallback={saved} centerName={centerName} onClose={() => setReceiptOpen(false)} />}
      </OpsDialog>
    );
  }

  const farmersList = farmers.data?.farmers ?? [];
  return (
    <OpsDialog
      open
      wide
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.aggregation.stockIn.recordWalkIn")}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button className="w-full sm:w-auto" disabled={busy} onClick={submit}>
            {busy ? t("common.states.saving") : t("ops.aggregation.stockIn.save")}
          </Button>
        </>
      }
    >
      {/* Farmer: optional; comes from the order when one is linked */}
      {order ? (
        <p className="text-base">
          <span className="block text-sm text-muted-foreground">{t("ops.common.farmer")}</span>
          <span className="font-semibold">{personName(order.farmer, t("ops.common.unknownFarmer"))}</span>
        </p>
      ) : farmer ? (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
            <div className="min-w-0">
              <p className="text-sm text-muted-foreground">{t("ops.common.farmer")}</p>
              <p className="text-lg font-bold">{farmer.name}</p>
              {farmer.phone && <p className="text-base text-muted-foreground">{displayPhone(farmer.phone)}</p>}
            </div>
            <Button variant="outline" onClick={() => setFarmer(null)}>
              {t("ops.common.change")}
            </Button>
          </div>
        ) : (
          <Field>
            <FieldLabel>
              {t("ops.aggregation.stockIn.findFarmer")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
            </FieldLabel>
            <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("ops.aggregation.farmers.searchPlaceholder")} />
            <FieldDescription>{batch ? t("ops.aggregation.walkIn.farmerFromBatch") : t("ops.aggregation.walkIn.farmerOptional")}</FieldDescription>
            {farmers.error ? <ErrorState error={farmers.error} onRetry={farmers.reload} /> : null}
            {(search.trim() || farmers.data?.directory) && (
              <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto" aria-label={t("ops.aggregation.farmers.results")}>
                {farmersList.slice(0, 30).map((fa) => (
                  <li key={fa.id}>
                    <button type="button" className="flex min-h-12 w-full flex-col items-start rounded-lg px-3 py-2 text-left hover:bg-accent" onClick={() => setFarmer(fa)}>
                      <span className="text-base font-semibold">{fa.name}</span>
                      <span className="text-sm text-muted-foreground">{[fa.phone && displayPhone(fa.phone), fa.ward || fa.village].filter(Boolean).join(" · ")}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Field>
        )}

      {order || batch ? (
        <p className="text-base">
          <span className="block text-sm text-muted-foreground">{t("ops.common.variety.label")}</span>
          <span className="font-semibold">{varietyLabel(chosenVariety)}</span>
        </p>
      ) : (
        <Field data-invalid={(tried && !variety) || undefined}>
          <FieldLabel>{t("ops.common.variety.label")}</FieldLabel>
          <OptionSelect value={variety} onValueChange={setVariety} options={varietyOptions} placeholder={t("ops.aggregation.walkIn.chooseVariety")} />
        </Field>
      )}
      <Field data-invalid={(tried && !qtyOk) || undefined}>
        <FieldLabel>{t("ops.aggregation.stockIn.weighedKg")}</FieldLabel>
        <Input type="number" inputMode="decimal" min={0} step="0.1" value={kg} aria-invalid={(tried && !qtyOk) || undefined} onChange={(e) => setKg(e.target.value)} />
      </Field>
      <ChipGroup label={t("ops.aggregation.stockIn.grade")} hint={t("ops.aggregation.walkIn.gradeHint")}>
        <GradePicker value={grade} onChange={setGrade} allowUngraded invalid={tried && !grade} />
      </ChipGroup>
      <section aria-labelledby="walkin-more" className="flex flex-col gap-3 border-t border-border pt-4">
        <h3 id="walkin-more" className="text-base font-semibold">
          {t("ops.aggregation.walkIn.moreTitle")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
        </h3>
      {/* Optional links, after the basics: an order (farm pickup) or an existing batch */}
      {order ? (
        <LinkedCard
          label={t("ops.aggregation.walkIn.forOrder")}
          title={`${order.orderNumber} · ${varietyLabel(order.variety)} · ${f.kg(order.quantity)}`}
          detail={[personName(order.buyer), personName(order.farmer)].filter(Boolean).join(" · ")}
          onRemove={() => setOrder(null)}
        />
      ) : batch ? (
        <LinkedCard
          label={t("ops.aggregation.walkIn.addToBatch")}
          title={t("ops.aggregation.batchCodeValue", { code: batch.batchId })}
          detail={[varietyLabel(batch.variety), gradeLabel(batch.qualityGrade), f.kg(batch.quantity), batch.farmerName].filter(Boolean).join(" · ")}
          onRemove={() => setBatch(null)}
        />
      ) : linkMode ? (
        <div className="flex flex-col gap-2 rounded-xl border border-border p-3">
          <Field>
            <FieldLabel>{linkMode === "order" ? t("ops.aggregation.walkIn.findOrder") : t("ops.aggregation.walkIn.findBatch")}</FieldLabel>
            <Input
              type="search"
              value={linkSearch}
              onChange={(e) => setLinkSearch(e.target.value)}
              placeholder={linkMode === "order" ? t("ops.aggregation.walkIn.findOrderPlaceholder") : t("ops.aggregation.walkIn.findBatchPlaceholder")}
            />
            <FieldDescription>{linkMode === "order" ? t("ops.aggregation.walkIn.findOrderHint") : t("ops.aggregation.walkIn.findBatchHint")}</FieldDescription>
          </Field>
          {(linkMode === "order" ? orderResults.error : batchResults.error) ? (
            <ErrorState error={linkMode === "order" ? orderResults.error : batchResults.error} onRetry={linkMode === "order" ? orderResults.reload : batchResults.reload} />
          ) : null}
          {linkMode === "batch" && batchResults.data === null && <p className="text-base text-muted-foreground">{t("ops.common.notAvailableYet")}</p>}
          <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto" aria-label={t("ops.aggregation.farmers.results")}>
            {linkMode === "order"
              ? (orderResults.data ?? []).map((o) => (
                  <li key={o.id}>
                    <button
                      type="button"
                      className="flex min-h-12 w-full flex-col items-start rounded-lg px-3 py-2 text-left hover:bg-accent"
                      onClick={() => {
                        setOrder(o);
                        setFarmer(null);
                        setLinkMode(null);
                      }}
                    >
                      <span className="text-base font-semibold">
                        {o.orderNumber} · {varietyLabel(o.variety)} · {f.kg(o.quantity)}
                      </span>
                      <span className="text-sm text-muted-foreground">{[personName(o.buyer), personName(o.farmer)].filter(Boolean).join(" · ")}</span>
                    </button>
                  </li>
                ))
              : (batchResults.data ?? []).map((b) => (
                  <li key={b.batchId}>
                    <button
                      type="button"
                      className="flex min-h-12 w-full flex-col items-start rounded-lg px-3 py-2 text-left hover:bg-accent"
                      onClick={() => {
                        setBatch(b);
                        setLinkMode(null);
                      }}
                    >
                      <span className="text-base font-semibold">{t("ops.aggregation.batchCodeValue", { code: b.batchId })}</span>
                      <span className="text-sm text-muted-foreground">{[varietyLabel(b.variety), gradeLabel(b.qualityGrade), f.kg(b.quantity), b.farmerName].filter(Boolean).join(" · ")}</span>
                    </button>
                  </li>
                ))}
          </ul>
          {linkMode === "order" && linkQ.length >= 2 && orderResults.data?.length === 0 && !orderResults.loading && (
            <p className="text-base text-muted-foreground">{t("ops.aggregation.walkIn.noOrders")}</p>
          )}
          <Button variant="outline" className="w-full sm:w-auto sm:self-start" onClick={() => setLinkMode(null)}>
            {t("common.actions.cancel")}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="outline" className="w-full sm:w-auto" onClick={() => { setLinkSearch(""); setLinkMode("order"); }}>
            <IconLink aria-hidden="true" />
            {t("ops.aggregation.walkIn.linkOrder")}
          </Button>
          <Button variant="outline" className="w-full sm:w-auto" onClick={() => { setLinkSearch(""); setLinkMode("batch"); }}>
            <IconStack2 aria-hidden="true" />
            {t("ops.aggregation.walkIn.linkBatch")}
          </Button>
        </div>
      )}

      <GradingPanel value={grading} onChange={setGrading} onUseGrade={setGrade} currentGrade={grade} />
      <PhotoPicker value={photos} onChange={setPhotos} />
      <Field>
        <FieldLabel>
          {t("ops.common.notes")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
        </FieldLabel>
        <Textarea value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} rows={2} />
      </Field>
      </section>
      <InlineError>{error}</InlineError>
      {qtyOk && chosenVariety && (
        <p className="text-base">
          {t("ops.aggregation.walkIn.summary", {
            kg: f.kg(qty),
            variety: varietyLabel(chosenVariety),
            from: farmer?.name ?? (personName(order?.farmer, "") || batch?.farmerName || t("ops.aggregation.walkIn.noFarmer")),
          })}
          {photos.length > 0 ? ` ${t("ops.aggregation.photos.added", { count: photos.length })}.` : ""}
        </p>
      )}
    </OpsDialog>
  );
}

/**
 * Receive from ward (main centres): produce your own ward centres sent to you.
 * Pick the ward centre's dispatch, weigh what arrived (at most what was sent),
 * grade it — the grade completes the second quality check; "Not graded yet"
 * leaves it in "Waiting for a quality check" — and get the receipt with the
 * new batch code. A delivery the ward centre did not record can still be
 * received (secondary). Deep links: ?transactionId=<id> opens that quality check,
 * ?transferTransactionId=<id> opens that dispatch to receive.
 */
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { IconChecklist, IconPlus, IconTruck } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { useCatalog } from "@/contexts/CatalogContext";
import { num } from "@/services/opsApi";
import { aggParityApi, type AggCenterFull, type Grade, type GradingInput, type IncomingDispatch, type IncomingTransfers, type StockTxFull } from "@/services/aggParityApi";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { StatusChip } from "@/components/ui/status-chip";
import { Quantity } from "@/components/ui/money";
import { Fact, Facts, InlineError, OpsCard, OpsDialog, Section, displayPhone, focusFirstInvalid, useErrorText, useGradeLabel, useLoad, useVarietyLabel } from "@/components/ops/kit";
import { CenterPicker, useMyCenter } from "@/components/ops/aggregation";
import { ChipGroup, ChoiceChips, GradePicker, GradingPanel, gradingFields } from "@/components/ops/agg-grading";
import { PhotoPicker } from "@/components/ops/agg-photos";
import { ReceiptSheet } from "@/components/ops/agg-receipt-lazy";
import "@/i18n/ns/ops";

type PendingCheck = NonNullable<Awaited<ReturnType<typeof aggParityApi.pendingQualityChecks>>>[number];

export function ReceiveFromWard() {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const [params] = useSearchParams();
  const focusTx = params.get("transactionId");
  const { center, centers, error: centerError, reload: reloadCenters, select } = useMyCenter();
  const full = center as AggCenterFull | null;
  const isMain = !full?.centerType || String(full.centerType).toUpperCase() === "MAIN";
  const data = useLoad(() => aggParityApi.incomingTransfers(center?.id), [center?.id], !!center?.id && isMain);
  const checks = useLoad(
    async () => ((await aggParityApi.pendingQualityChecks({ centerId: center?.id })) ?? []).filter((c) => String(c.status ?? "").toLowerCase() === "pending"),
    [center?.id],
    !!center?.id && isMain,
  );
  const [source, setSource] = useState<string | null>(null);
  const [receiving, setReceiving] = useState<IncomingDispatch | "manual" | null>(null);
  const [checking, setChecking] = useState<PendingCheck | null>(null);
  const [receipt, setReceipt] = useState<StockTxFull | null>(null);

  const incoming: IncomingTransfers | null | undefined = data.data;
  const dispatches = useMemo(
    () => (incoming?.dispatches ?? []).filter((d) => !source || d.sourceCenter?.id === source).sort((a, b) => new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime()),
    [incoming, source],
  );
  const pending = checks.data ?? [];
  const focused = focusTx ? pending.find((c) => c.transactionId === focusTx || c.transaction?.id === focusTx) : undefined;
  // A notification can point at one quality check (?transactionId) or one dispatch (?transferTransactionId):
  // it opens once; closing it marks that link handled.
  const [handled, setHandled] = useState<string | null>(null);
  const activeCheck = checking ?? (focused && handled !== focusTx ? focused : null);

  const focusDispatch = params.get("transferTransactionId");
  const dispatchToOpen = focusDispatch && handled !== focusDispatch ? incoming?.dispatches.find((d) => d.id === focusDispatch) : undefined;
  const activeReceive = receiving ?? dispatchToOpen ?? null;

  const header = <PageHeader title={t("ops.aggregation.ward.title")} description={center?.name} />;
  if (centerError) {
    return (
      <>
        {header}
        <ErrorState error={centerError} onRetry={reloadCenters} />
      </>
    );
  }
  if (center && !isMain) {
    return (
      <div className="flex flex-col gap-5">
        {header}
        <CenterPicker centers={centers} value={center?.id} onChange={select} />
        <EmptyState title={t("ops.aggregation.ward.notMainTitle")} description={t("ops.aggregation.ward.notMainBody")} offlineAware={false} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {header}
      <CenterPicker centers={centers} value={center?.id} onChange={select} />

      {data.error ? (
        <ErrorState error={data.error} onRetry={data.reload} />
      ) : data.loading && data.data === undefined ? (
        <SkeletonList count={2} />
      ) : incoming === null ? (
        <EmptyState title={t("ops.common.notAvailableYet")} offlineAware={false} />
      ) : incoming && incoming.satellites.length === 0 ? (
        <EmptyState title={t("ops.aggregation.ward.noSatellitesTitle")} description={t("ops.aggregation.ward.noSatellitesBody")} offlineAware={false} />
      ) : incoming ? (
        <>
          {incoming.satellites.length > 1 && (
            <ChipGroup label={t("ops.aggregation.ward.fromWhich")}>
              <ChoiceChips
                label={t("ops.aggregation.ward.fromWhich")}
                value={source ?? "all"}
                onChange={(v) => setSource(!v || v === "all" ? null : v)}
                options={[{ value: "all", label: t("ops.aggregation.ward.allWards") }, ...incoming.satellites.map((s) => ({ value: s.id, label: s.name }))]}
              />
            </ChipGroup>
          )}
          <Section id="incoming" title={t("ops.aggregation.ward.incoming")} count={dispatches.length}>
            {dispatches.length === 0 ? (
              <EmptyState title={t("ops.aggregation.ward.noneTitle")} description={t("ops.aggregation.ward.noneBody")} />
            ) : (
              <ul className="flex flex-col gap-3">
                {dispatches.map((d) => (
                  <li key={d.id}>
                    <OpsCard as="article">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-lg font-bold">{d.sourceCenter?.name}</h3>
                          <p className="text-base text-muted-foreground">
                            {variety(d.variety)} · {grade(d.qualityGrade)}
                            {d.farmerName ? ` · ${d.farmerName}` : ""}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {t("ops.aggregation.ward.sent", { when: f.relativeDateTime(d.sentAt) })}
                            {d.batchId ? ` · ${t("ops.aggregation.batchCodeValue", { code: d.batchId })}` : ""}
                          </p>
                        </div>
                        <Quantity kg={d.quantity} size="lg" />
                      </div>
                      {(d.dispatchDetails?.vehicleReg || d.dispatchDetails?.driverName) && (
                        <p className="flex items-center gap-2 text-base">
                          <IconTruck aria-hidden="true" className="size-5 text-muted-foreground" />
                          {[d.dispatchDetails?.vehicleReg, d.dispatchDetails?.driverName, d.dispatchDetails?.driverPhone && displayPhone(d.dispatchDetails.driverPhone)].filter(Boolean).join(" · ")}
                        </p>
                      )}
                      {d.notes && <p className="text-base">{d.notes}</p>}
                      <Button variant="success" className="w-full sm:w-auto sm:self-start" onClick={() => setReceiving(d)}>
                        {t("ops.aggregation.ward.receiveAction", { kg: f.kg(num(d.quantity)) })}
                      </Button>
                    </OpsCard>
                  </li>
                ))}
              </ul>
            )}
            <Button variant="outline" className="w-full sm:w-auto sm:self-start" onClick={() => setReceiving("manual")}>
              <IconPlus aria-hidden="true" />
              {t("ops.aggregation.ward.manualAction")}
            </Button>
          </Section>
        </>
      ) : null}

      {pending.length > 0 && (
        <Section id="checks" title={t("ops.aggregation.ward.checksTitle")} count={pending.length}>
          <ul className="flex flex-col gap-3">
            {pending.map((c) => {
              const tx = c.transaction;
              return (
                <li key={c.id}>
                  <OpsCard as="article">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-lg font-bold">{variety(tx?.variety ?? c.variety)}</h3>
                        <p className="text-sm text-muted-foreground">
                          {[tx?.batchId ? t("ops.aggregation.batchCodeValue", { code: tx.batchId }) : null, c.createdAt ? f.dateTime(c.createdAt) : null].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      {num(tx?.quantity ?? c.quantity) > 0 && <Quantity kg={tx?.quantity ?? c.quantity} />}
                    </div>
                    <StatusChip tone="warning" size="sm" label={t("ops.aggregation.ward.checkPending")} />
                    <Button className="w-full sm:w-auto sm:self-start" onClick={() => setChecking(c)}>
                      <IconChecklist aria-hidden="true" />
                      {t("ops.aggregation.ward.gradeNow")}
                    </Button>
                  </OpsCard>
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      {activeReceive && center && incoming && (
        <ReceiveDialog
          centerId={center.id}
          dispatch={activeReceive === "manual" ? null : activeReceive}
          satellites={incoming.satellites}
          onClose={() => {
            setReceiving(null);
            setHandled(focusDispatch);
          }}
          onDone={async (tx) => {
            setReceiving(null);
            setHandled(focusDispatch);
            setReceipt(tx);
            await Promise.all([data.reload(), checks.reload()]);
          }}
        />
      )}
      {activeCheck && (
        <SecondCheckDialog
          check={activeCheck}
          centerId={center?.id ?? ""}
          onClose={() => {
            setChecking(null);
            setHandled(focusTx);
          }}
          onDone={async () => {
            setChecking(null);
            setHandled(focusTx);
            await checks.reload();
          }}
        />
      )}
      {receipt && <ReceiptSheet transactionId={receipt.id} fallback={receipt} centerName={center?.name} onClose={() => setReceipt(null)} />}
    </div>
  );
}

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function ReceiveDialog({
  centerId,
  dispatch,
  satellites,
  onClose,
  onDone,
}: {
  centerId: string;
  dispatch: IncomingDispatch | null;
  satellites: IncomingTransfers["satellites"];
  onClose: () => void;
  onDone: (tx: StockTxFull) => Promise<void> | void;
}) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const errorText = useErrorText();
  const { varieties: catalogue } = useCatalog();
  const sent = num(dispatch?.quantity);
  const [sourceId, setSourceId] = useState<string | null>(dispatch?.sourceCenter?.id ?? (satellites.length === 1 ? satellites[0].id : null));
  const [varietyCode, setVarietyCode] = useState<string | null>(dispatch?.variety ?? null);
  const [sentAt, setSentAt] = useState(dispatch ? toLocalInput(dispatch.sentAt) : "");
  const [batchRef, setBatchRef] = useState("");
  const [kg, setKg] = useState(dispatch ? String(sent) : "");
  const [g, setG] = useState<Grade | "UNGRADED" | null>(null);
  const [grading, setGrading] = useState<GradingInput>({});
  const [photos, setPhotos] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const qty = Number(kg);
  const qtyOk = Number.isFinite(qty) && qty > 0 && (!dispatch || qty <= sent + 1e-9);

  const submit = async () => {
    setTried(true);
    if (!sourceId) return setError(t("ops.aggregation.ward.chooseWard"));
    if (!varietyCode) {
      setError(t("ops.aggregation.walkIn.varietyRequired"));
      return focusFirstInvalid();
    }
    if (!qtyOk) {
      setError(dispatch ? t("ops.aggregation.ward.qtyMax", { kg: f.kg(sent) }) : t("ops.aggregation.stockIn.weightRequired"));
      return focusFirstInvalid();
    }
    if (!g) return setError(t("ops.aggregation.walkIn.gradeRequired"));
    setBusy(true);
    setError(null);
    try {
      const when = sentAt ? new Date(sentAt) : null;
      const tx = await aggParityApi.stockIn({
        centerId,
        sourceCenterId: sourceId,
        transferTransactionId: dispatch?.id,
        transferSentAt: when && !Number.isNaN(when.getTime()) ? when.toISOString() : undefined,
        variety: varietyCode,
        quantity: qty,
        qualityGrade: g === "UNGRADED" ? undefined : g,
        farmerId: dispatch?.farmerId ?? undefined,
        batchId: !dispatch && batchRef.trim() ? batchRef.trim() : undefined,
        ...gradingFields(grading),
        photos,
        notes: notes.trim() || undefined,
      });
      const msg = t("ops.aggregation.ward.received", { kg: f.kg(qty), name: dispatch?.sourceCenter?.name ?? satellites.find((s) => s.id === sourceId)?.name ?? "" });
      showSuccess(msg);
      announce(msg);
      await onDone(tx);
    } catch (e) {
      setError(errorText(e, "ops.aggregation.ward.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={dispatch ? t("ops.aggregation.ward.receiveTitle", { name: dispatch.sourceCenter?.name }) : t("ops.aggregation.ward.manualTitle")}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button variant="success" className="w-full sm:w-auto" disabled={busy} onClick={submit}>
            {busy ? t("common.states.saving") : t("ops.aggregation.receive.confirm", { kg: qtyOk ? f.kg(qty) : "" })}
          </Button>
        </>
      }
    >
      {dispatch ? (
        <OpsCard>
          <Facts>
            <Fact label={t("ops.aggregation.ward.sentKg")}>{f.kg(sent)}</Fact>
            <Fact label={t("ops.common.produce")}>
              {variety(dispatch.variety)} · {grade(dispatch.qualityGrade)}
            </Fact>
            <Fact label={t("ops.aggregation.ward.sentAt")}>{f.dateTime(dispatch.sentAt)}</Fact>
            {dispatch.farmerName && <Fact label={t("ops.common.farmer")}>{dispatch.farmerName}</Fact>}
          </Facts>
        </OpsCard>
      ) : (
        <>
          <p className="text-base">{t("ops.aggregation.ward.manualBody")}</p>
          <Field data-invalid={(tried && !sourceId) || undefined}>
            <FieldLabel>{t("ops.aggregation.ward.fromWhich")}</FieldLabel>
            <OptionSelect value={sourceId} onValueChange={setSourceId} placeholder={t("ops.aggregation.ward.chooseWard")} options={satellites.map((s) => ({ value: s.id, label: s.name }))} />
          </Field>
          <Field data-invalid={(tried && !varietyCode) || undefined}>
            <FieldLabel>{t("ops.common.variety.label")}</FieldLabel>
            <OptionSelect
              value={varietyCode}
              onValueChange={setVarietyCode}
              placeholder={t("ops.aggregation.walkIn.chooseVariety")}
              options={catalogue.filter((v) => v.isActive !== false).map((v) => ({ value: v.code, label: variety(v.code) }))}
            />
          </Field>
          <Field>
            <FieldLabel>{t("ops.aggregation.ward.sentAt")}</FieldLabel>
            <Input type="datetime-local" value={sentAt} onChange={(e) => setSentAt(e.target.value)} />
            <FieldDescription>{t("ops.aggregation.ward.sentAtHint")}</FieldDescription>
          </Field>
          <Field>
            <FieldLabel>
              {t("ops.aggregation.ward.batchRef")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
            </FieldLabel>
            <Input value={batchRef} maxLength={100} onChange={(e) => setBatchRef(e.target.value)} />
          </Field>
        </>
      )}
      <Field data-invalid={(tried && !qtyOk) || undefined}>
        <FieldLabel>{t("ops.aggregation.ward.receivedKg")}</FieldLabel>
        <Input type="number" inputMode="decimal" min={0} max={dispatch ? sent : undefined} step="0.1" value={kg} aria-invalid={(tried && !qtyOk) || undefined} onChange={(e) => setKg(e.target.value)} />
        {dispatch && <FieldDescription>{t("ops.aggregation.ward.qtyHint", { kg: f.kg(sent) })}</FieldDescription>}
      </Field>
      <ChipGroup label={t("ops.aggregation.ward.gradeLabel")} hint={t("ops.aggregation.ward.gradeHint")}>
        <GradePicker value={g} onChange={setG} allowUngraded invalid={tried && !g} />
      </ChipGroup>
      <GradingPanel value={grading} onChange={setGrading} onUseGrade={setG} currentGrade={g} defaultOpen />
      <PhotoPicker value={photos} onChange={setPhotos} />
      <Field>
        <FieldLabel>
          {t("ops.common.notes")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
        </FieldLabel>
        <Textarea value={notes} maxLength={2000} rows={2} onChange={(e) => setNotes(e.target.value)} placeholder={t("ops.aggregation.ward.notesPlaceholder")} />
      </Field>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

/** Finish a pending second quality check (transfer received without a grade). */
function SecondCheckDialog({ check, centerId, onClose, onDone }: { check: PendingCheck; centerId: string; onClose: () => void; onDone: () => Promise<void> | void }) {
  const t = useT();
  const variety = useVarietyLabel();
  const errorText = useErrorText();
  const [g, setG] = useState<Grade | "UNGRADED" | null>(null);
  const [grading, setGrading] = useState<GradingInput>({});
  const [photos, setPhotos] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const txId = check.transactionId ?? check.transaction?.id ?? "";

  const submit = async () => {
    if (!g || g === "UNGRADED") return setError(t("ops.aggregation.walkIn.gradeRequired"));
    setBusy(true);
    setError(null);
    try {
      await aggParityApi.completeQualityCheck({
        transactionId: txId,
        centerId: check.centerId ?? centerId,
        variety: check.transaction?.variety ?? check.variety ?? "",
        quantity: num(check.transaction?.quantity ?? check.quantity),
        batchId: check.batchId ?? check.transaction?.batchId ?? undefined,
        qualityGrade: g,
        ...gradingFields(grading),
        photos,
        notes: notes.trim() || undefined,
      });
      const msg = t("ops.aggregation.ward.checkDone", { grade: g });
      showSuccess(msg);
      announce(msg);
      await onDone();
    } catch (e) {
      setError(errorText(e, "ops.aggregation.qc.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.aggregation.ward.checkTitle", { variety: variety(check.transaction?.variety ?? check.variety) })}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button className="w-full sm:w-auto" disabled={busy} onClick={submit}>
            {busy ? t("common.states.saving") : t("ops.aggregation.ward.checkConfirm")}
          </Button>
        </>
      }
    >
      <ChipGroup label={t("ops.aggregation.stockIn.grade")}>
        <GradePicker value={g} onChange={setG} />
      </ChipGroup>
      <GradingPanel value={grading} onChange={setGrading} onUseGrade={setG} currentGrade={g} defaultOpen />
      <PhotoPicker value={photos} onChange={setPhotos} />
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

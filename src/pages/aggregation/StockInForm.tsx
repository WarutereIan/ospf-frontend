/**
 * Stock in: deliveries waiting to be weighed (confirm / reject inline), a
 * one-column form for a farmer who walks in with produce, and what came in
 * recently.
 */
import { useEffect, useState } from "react";
import { IconPlus } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { aggApi, num, personName, type CenterFarmer, type StockTx } from "@/services/opsApi";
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
import { InlineError, OpsCard, OpsDialog, Section, displayPhone, useErrorText, useGradeLabel, useLoad, useVarietyLabel } from "@/components/ops/kit";
import { CenterPicker, StockInCard, StockTxChip, useMyCenter } from "@/components/ops/aggregation";
import "@/i18n/ns/ops";

const VARIETIES = ["KENYA", "SPK004", "KAKAMEGA", "KABODE", "OTHER"] as const;

export function StockInForm() {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const { center, centers, error: centerError, reload: reloadCenters, select } = useMyCenter();
  const list = useLoad(() => aggApi.stockTransactions({ centerId: center?.id, type: "STOCK_IN", limit: 60 }), [center?.id], !!center?.id);
  const [formOpen, setFormOpen] = useState(false);

  const waiting = (list.data ?? []).filter((x) => x.status === "PENDING_CONFIRMATION");
  const recent = (list.data ?? []).filter((x) => x.status !== "PENDING_CONFIRMATION").slice(0, 20);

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
          <DataList<StockTx>
            label={t("ops.aggregation.stockIn.recent")}
            items={recent}
            getKey={(x) => x.id}
            renderCard={(x) => (
              <OpsCard>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-lg font-bold">{personName(x.farmer, x.farmerName ?? t("ops.common.unknownFarmer"))}</p>
                    <p className="text-base text-muted-foreground">
                      {variety(x.variety)} · {grade(x.qualityGrade)} · {f.dateTime(x.createdAt)}
                    </p>
                  </div>
                  <Quantity kg={x.quantity} />
                </div>
                <StockTxChip status={x.status} />
              </OpsCard>
            )}
            columns={[
              { id: "farmer", header: t("ops.common.farmer"), cell: (x) => personName(x.farmer, x.farmerName ?? t("ops.common.unknownFarmer")) },
              { id: "what", header: t("ops.common.produce"), cell: (x) => `${variety(x.variety)} · ${grade(x.qualityGrade)}` },
              { id: "qty", header: t("ops.common.quantity"), cell: (x) => <Quantity kg={x.quantity} size="sm" />, align: "right" },
              { id: "batch", header: t("ops.aggregation.batchCode"), cell: (x) => x.batchId ?? "", priority: 2 },
              { id: "when", header: t("ops.common.when"), cell: (x) => f.dateTime(x.createdAt) },
              { id: "status", header: t("ops.common.status"), cell: (x) => <StockTxChip status={x.status} /> },
            ]}
          />
        </Section>
      )}

      {formOpen && center && (
        <WalkInDialog
          centerId={center.id}
          onClose={() => setFormOpen(false)}
          onSaved={() => {
            setFormOpen(false);
            void list.reload();
          }}
        />
      )}
    </div>
  );
}

function WalkInDialog({ centerId, onClose, onSaved }: { centerId: string; onClose: () => void; onSaved: () => void }) {
  const t = useT();
  const f = useFormat();
  const errorText = useErrorText();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const h = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(h);
  }, [search]);
  const farmers = useLoad(() => aggApi.farmers({ centerId, search: debounced || undefined }), [centerId, debounced]);
  const [farmer, setFarmer] = useState<CenterFarmer | null>(null);
  const [variety, setVariety] = useState<string>("KENYA");
  const [kg, setKg] = useState("");
  const [gradeValue, setGrade] = useState("B");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const varietyLabel = useVarietyLabel();

  const submit = async () => {
    const qty = Number(kg);
    if (!farmer) return setError(t("ops.aggregation.stockIn.chooseFarmer"));
    if (!Number.isFinite(qty) || qty <= 0) return setError(t("ops.aggregation.stockIn.weightRequired"));
    setBusy(true);
    setError(null);
    try {
      await aggApi.createStockIn({
        centerId,
        farmerId: farmer.id,
        farmerName: farmer.name,
        variety,
        quantity: qty,
        qualityGrade: gradeValue,
        notes: notes.trim() || undefined,
      });
      const msg = t("ops.aggregation.stockIn.saved", { name: farmer.name, kg: f.kg(qty) });
      showSuccess(msg);
      announce(msg);
      onSaved();
    } catch (e) {
      setError(errorText(e, "ops.aggregation.stockIn.saveFailed"));
    } finally {
      setBusy(false);
    }
  };

  const list = farmers.data?.farmers ?? [];
  return (
    <OpsDialog
      open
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
      {farmer ? (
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
          <FieldLabel>{t("ops.aggregation.stockIn.findFarmer")}</FieldLabel>
          <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("ops.aggregation.farmers.searchPlaceholder")} />
          {!farmers.data?.directory && search.trim().length < 2 && <FieldDescription>{t("ops.aggregation.farmers.typeToSearch")}</FieldDescription>}
          {farmers.error ? <ErrorState error={farmers.error} onRetry={farmers.reload} /> : null}
          <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto" aria-label={t("ops.aggregation.farmers.results")}>
            {list.slice(0, 30).map((fa) => (
              <li key={fa.id}>
                <button
                  type="button"
                  className="flex min-h-12 w-full flex-col items-start rounded-lg px-3 py-2 text-left hover:bg-accent"
                  onClick={() => setFarmer(fa)}
                >
                  <span className="text-base font-semibold">{fa.name}</span>
                  <span className="text-sm text-muted-foreground">{[fa.phone && displayPhone(fa.phone), fa.ward || fa.village].filter(Boolean).join(" · ")}</span>
                </button>
              </li>
            ))}
          </ul>
        </Field>
      )}
      <Field>
        <FieldLabel>{t("ops.common.variety.label")}</FieldLabel>
        <OptionSelect value={variety} onValueChange={setVariety} options={VARIETIES.map((v) => ({ value: v, label: varietyLabel(v) }))} />
      </Field>
      <Field>
        <FieldLabel>{t("ops.aggregation.stockIn.weighedKg")}</FieldLabel>
        <Input type="number" inputMode="decimal" min={0} step="0.1" value={kg} onChange={(e) => setKg(e.target.value)} />
      </Field>
      <Field>
        <FieldLabel>{t("ops.aggregation.stockIn.grade")}</FieldLabel>
        <OptionSelect value={gradeValue} onValueChange={setGrade} options={["A", "B", "C"].map((g) => ({ value: g, label: t("ops.common.grade", { grade: g }) }))} />
      </Field>
      <Field>
        <FieldLabel>
          {t("ops.common.notes")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
        </FieldLabel>
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
      </Field>
      <InlineError>{error}</InlineError>
      {num(kg) > 0 && farmer && (
        <p className="text-base">{t("ops.aggregation.stockIn.summary", { name: farmer.name, kg: f.kg(num(kg)), variety: varietyLabel(variety) })}</p>
      )}
    </OpsDialog>
  );
}

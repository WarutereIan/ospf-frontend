/**
 * Programme targets on the staff home: four meters (farmers reached, kg delivered, grade A share,
 * value of completed orders) against the targets an administrator sets. Staff see them; only an
 * administrator edits. Hidden entirely when the server has no targets store yet (never invented
 * targets). Each meter states its numbers in words; the bar is a picture of the same figure.
 */
import { useState } from "react";
import { IconTarget } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { staffParityApi, type ProgrammeTargets as Targets } from "@/services/parityOpsApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { InlineError, OpsCard, OpsDialog, Section, useErrorText, useLoad } from "@/components/ops/kit";
import "@/i18n/ns/ops";

type Key = "beneficiaries" | "volumeKg" | "gradeAPercent" | "revenueKes";
const KEYS: Key[] = ["beneficiaries", "volumeKg", "gradeAPercent", "revenueKes"];

export function ProgrammeTargetsSection({ isAdmin }: { isAdmin: boolean }) {
  const t = useT();
  const f = useFormat();
  const data = useLoad(() => staffParityApi.progress(), []);
  const [editOpen, setEditOpen] = useState(false);
  if (data.data === null) return null; // older server: no targets store
  const p = data.data;
  const value = (k: Key, v: number) => (k === "volumeKg" ? f.kg(v) : k === "revenueKes" ? f.money(v) : k === "gradeAPercent" ? `${f.number(Math.round(v * 10) / 10)}%` : f.number(v));
  const anyTarget = !!p && KEYS.some((k) => (p.targets?.[k] ?? null) !== null);
  const period =
    p?.targets?.periodStart && p.targets.periodEnd
      ? t("ops.staff.targets.period", { from: f.date(p.targets.periodStart), to: f.date(p.targets.periodEnd) })
      : t("ops.staff.targets.allTime");

  return (
    <Section
      id="targets"
      title={t("ops.staff.targets.title")}
      action={
        isAdmin && p ? (
          <Button variant="outline" onClick={() => setEditOpen(true)}>
            {anyTarget ? t("ops.staff.targets.edit") : t("ops.staff.targets.set")}
          </Button>
        ) : undefined
      }
    >
      {data.error ? (
        <ErrorState error={data.error} onRetry={data.reload} />
      ) : !p ? (
        <SkeletonList count={1} />
      ) : !anyTarget ? (
        <OpsCard>
          <p className="flex items-center gap-2 text-base">
            <IconTarget aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            {isAdmin ? t("ops.staff.targets.noneAdmin") : t("ops.staff.targets.noneStaff")}
          </p>
        </OpsCard>
      ) : (
        <OpsCard>
          <p className="text-sm text-muted-foreground">{period}</p>
          <ul className="grid gap-5 md:grid-cols-2">
            {KEYS.map((k) => {
              const target = p.targets[k];
              const actual = Number(p.actual?.[k] ?? 0);
              const pct = target ? Math.max(0, Math.round(p.percent?.[k] ?? (actual / target) * 100)) : null;
              return (
                <li key={k} className="flex min-w-0 flex-col gap-2">
                  <span className="text-base font-semibold">{t(`ops.staff.targets.labels.${k}`)}</span>
                  {target ? (
                    <>
                      <span className="text-base">
                        {t("ops.staff.targets.ofTarget", { actual: value(k, actual), target: value(k, target) })}
                        <span className="ml-2 font-semibold tabular-nums">{t("ops.staff.targets.percent", { pct: pct ?? 0 })}</span>
                      </span>
                      <span
                        role="meter"
                        aria-label={t(`ops.staff.targets.labels.${k}`)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.min(100, pct ?? 0)}
                        aria-valuetext={t("ops.staff.targets.percent", { pct: pct ?? 0 })}
                        className="block h-3 w-full overflow-hidden rounded-full bg-brand-orange-tint ring-1 ring-inset ring-border"
                      >
                        <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(100, pct ?? 0)}%` }} />
                      </span>
                    </>
                  ) : (
                    <span className="text-base text-muted-foreground">
                      {t("ops.staff.targets.noTarget", { actual: value(k, actual) })}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="text-sm text-muted-foreground">{t("ops.staff.targets.howCounted")}</p>
        </OpsCard>
      )}
      {editOpen && p && (
        <TargetsDialog
          current={p.targets}
          onClose={() => setEditOpen(false)}
          onSaved={() => {
            setEditOpen(false);
            void data.reload();
          }}
        />
      )}
    </Section>
  );
}

function TargetsDialog({ current, onClose, onSaved }: { current: Targets; onClose: () => void; onSaved: () => void }) {
  const t = useT();
  const errorText = useErrorText();
  const init = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));
  const [vals, setVals] = useState<Record<Key, string>>({
    beneficiaries: init(current.beneficiaries),
    volumeKg: init(current.volumeKg),
    gradeAPercent: init(current.gradeAPercent),
    revenueKes: init(current.revenueKes),
  });
  const [from, setFrom] = useState(current.periodStart ? String(current.periodStart).slice(0, 10) : "");
  const [to, setTo] = useState(current.periodEnd ? String(current.periodEnd).slice(0, 10) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    const body: Partial<Targets> = {};
    for (const k of KEYS) {
      const raw = vals[k].trim();
      if (!raw) continue;
      const n = Number(raw);
      if (!Number.isFinite(n) || n <= 0 || (k === "gradeAPercent" && n > 100)) return setError(t("ops.staff.targets.invalid"));
      body[k] = n;
    }
    if ((from && !to) || (!from && to) || (from && to && from > to)) return setError(t("ops.staff.targets.periodInvalid"));
    if (from && to) {
      body.periodStart = from;
      body.periodEnd = to;
    }
    setBusy(true);
    setError(null);
    try {
      await staffParityApi.saveTargets(body);
      showSuccess(t("ops.staff.targets.saved"));
      announce(t("ops.staff.targets.saved"));
      onSaved();
    } catch (e) {
      setError(errorText(e, "ops.staff.targets.saveFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.staff.targets.dialogTitle")}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button className="w-full sm:w-auto" disabled={busy} onClick={save}>
            {busy ? t("common.states.saving") : t("ops.staff.targets.save")}
          </Button>
        </>
      }
    >
      <p className="text-base">{t("ops.staff.targets.dialogBody")}</p>
      {KEYS.map((k) => (
        <Field key={k}>
          <FieldLabel>{t(`ops.staff.targets.inputs.${k}`)}</FieldLabel>
          <Input
            type="number"
            inputMode="decimal"
            min={0}
            max={k === "gradeAPercent" ? 100 : undefined}
            value={vals[k]}
            onChange={(e) => setVals((v) => ({ ...v, [k]: e.target.value }))}
          />
        </Field>
      ))}
      <div className="grid min-w-0 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
        <Field>
          <FieldLabel>{t("ops.staff.targets.from")}</FieldLabel>
          <Input type="date" className="min-w-0" value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel>{t("ops.staff.targets.to")}</FieldLabel>
          <Input type="date" className="min-w-0" value={to} onChange={(e) => setTo(e.target.value)} />
          <FieldDescription>{t("ops.staff.targets.periodHint")}</FieldDescription>
        </Field>
      </div>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

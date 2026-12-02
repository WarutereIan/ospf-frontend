/* eslint-disable react-refresh/only-export-components -- grading pieces: components plus the rule they share */
/**
 * Grading at the centre: the optional checklist (root size, flesh colour,
 * condition, freshness / days since harvest) that recommends a grade, and the
 * grade picker itself (no preset: the manager picks a grade or applies the
 * recommendation). The rule mirrors the server (PARITY_CONTRACT_AGGREGATION §1):
 * with n criteria → A if all n support A, else B if ≥ ceil(n/2) support B, else C.
 */
import { useId, useState, type ReactNode } from "react";
import { IconChecklist, IconChevronDown, IconChevronUp } from "@tabler/icons-react";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import type { Grade, GradingDetails, GradingInput } from "@/services/aggParityApi";
import "@/i18n/ns/ops";

export const GRADES: Grade[] = ["A", "B", "C"];
const WEIGHTS = ["small", "medium", "large", "extra_large"] as const;
const CONDITIONS = ["excellent", "good", "fair", "poor"] as const;
const FRESHNESS = ["very_fresh", "fresh", "moderate", "aging"] as const;

const WEIGHT_SUPPORT: Record<string, Grade[]> = { small: ["B", "C"], medium: ["A", "B", "C"], large: ["A", "B", "C"], extra_large: ["A", "B", "C"] };
const CONDITION_SUPPORT: Record<string, Grade[]> = { excellent: ["A", "B", "C"], good: ["A", "B", "C"], fair: ["B", "C"], poor: ["C"] };
const FRESHNESS_SUPPORT: Record<string, Grade[]> = { very_fresh: ["A", "B", "C"], fresh: ["A", "B", "C"], moderate: ["B", "C"], aging: ["C"] };

function colorSupport(score: number): Grade[] {
  if (score <= 2) return ["C"];
  if (score <= 5) return ["B", "C"];
  if (score === 6) return ["A", "B", "C"];
  if (score <= 8) return ["A", "B"];
  return ["A"];
}

export function freshnessFromDays(days: number): (typeof FRESHNESS)[number] {
  if (days < 1) return "very_fresh";
  if (days <= 3) return "fresh";
  if (days <= 7) return "moderate";
  return "aging";
}

/** Same recommendation the server stores with the stock-in (live, no request). */
export function recommendGrade(input: GradingInput): GradingDetails {
  const criteria: NonNullable<GradingDetails["criteria"]> = {};
  if (input.weightRange && WEIGHT_SUPPORT[input.weightRange]) criteria.weightRange = WEIGHT_SUPPORT[input.weightRange];
  if (typeof input.colorIntensity === "number" && Number.isFinite(input.colorIntensity)) criteria.colorIntensity = colorSupport(input.colorIntensity);
  if (input.physicalCondition && CONDITION_SUPPORT[input.physicalCondition]) criteria.physicalCondition = CONDITION_SUPPORT[input.physicalCondition];
  const freshness =
    input.freshness && FRESHNESS_SUPPORT[input.freshness]
      ? input.freshness
      : typeof input.daysSinceHarvest === "number" && Number.isFinite(input.daysSinceHarvest)
        ? freshnessFromDays(input.daysSinceHarvest)
        : undefined;
  if (freshness) criteria.freshness = FRESHNESS_SUPPORT[freshness];
  const supports = Object.values(criteria);
  const n = supports.length;
  if (n === 0) return { ...input, recommendedGrade: null, confidence: null, criteria };
  const count = (g: Grade) => supports.filter((s) => s.includes(g)).length;
  const a = count("A");
  const b = count("B");
  const c = count("C");
  const recommendedGrade: Grade = a === n ? "A" : b >= Math.ceil(n / 2) ? "B" : "C";
  const max = Math.max(a, b, c);
  return { ...input, recommendedGrade, confidence: max === n ? "high" : max === n - 1 ? "medium" : "low", criteria };
}

/** Only the filled checklist fields (to send with the stock-in / quality check). */
export function gradingFields(g: GradingInput): GradingInput {
  const out: GradingInput = {};
  if (g.weightRange) out.weightRange = g.weightRange;
  if (typeof g.colorIntensity === "number") out.colorIntensity = g.colorIntensity;
  if (g.physicalCondition) out.physicalCondition = g.physicalCondition;
  if (g.freshness) out.freshness = g.freshness;
  if (typeof g.daysSinceHarvest === "number") out.daysSinceHarvest = g.daysSinceHarvest;
  return out;
}

// ------------------------------------------------------------------ choice chips

/** One-of-several choice as 48 px chips (aria-pressed), wraps on small phones. */
export function ChoiceChips<V extends string>({
  label,
  options,
  value,
  onChange,
  allowClear = false,
  invalid,
  className,
}: {
  label: string;
  options: { value: V; label: ReactNode }[];
  value: V | null | undefined;
  onChange: (v: V | null) => void;
  allowClear?: boolean;
  invalid?: boolean;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} data-invalid-scope={invalid ? "" : undefined} className={cn("flex flex-wrap gap-2", className)}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <Button
            key={o.value}
            type="button"
            variant={on ? "secondary" : "outline"}
            aria-pressed={on}
            aria-invalid={invalid || undefined}
            className={cn("min-w-0 max-w-full whitespace-normal", on && "ring-2 ring-primary")}
            onClick={() => onChange(on && allowClear ? null : o.value)}
          >
            {o.label}
          </Button>
        );
      })}
    </div>
  );
}

/** Grade A / B / C (optionally "Not graded yet"); no grade is picked for you. */
export function GradePicker({
  value,
  onChange,
  allowUngraded = false,
  invalid,
  label,
}: {
  value: Grade | "UNGRADED" | null;
  onChange: (g: Grade | "UNGRADED" | null) => void;
  allowUngraded?: boolean;
  invalid?: boolean;
  label?: string;
}) {
  const t = useT();
  const options: { value: Grade | "UNGRADED"; label: string }[] = GRADES.map((g) => ({ value: g, label: t("ops.common.grade", { grade: g }) }));
  if (allowUngraded) options.push({ value: "UNGRADED", label: t("common.grade.ungradedShort") });
  return <ChoiceChips label={label ?? t("ops.aggregation.stockIn.grade")} options={options} value={value} onChange={onChange} invalid={invalid} />;
}

// ------------------------------------------------------------------ checklist panel

/** A labelled group of choice chips (the group carries the name for screen readers). */
export function ChipGroup({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p className="text-base font-semibold">{label}</p>
      {children}
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}

/**
 * Collapsible "Grade with the checklist" panel. Nothing is required; the
 * recommendation appears once one criterion is filled, with a button to use it.
 */
export function GradingPanel({
  value,
  onChange,
  onUseGrade,
  currentGrade,
  defaultOpen = false,
}: {
  value: GradingInput;
  onChange: (v: GradingInput) => void;
  onUseGrade: (g: Grade) => void;
  currentGrade?: string | null;
  defaultOpen?: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  const rec = recommendGrade(value);
  const set = (patch: Partial<GradingInput>) => onChange({ ...value, ...patch });
  const filled = Object.keys(gradingFields(value)).length;

  return (
    <div className="rounded-xl border border-border">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-4 py-2 text-left text-base font-semibold hover:bg-accent"
      >
        <span className="flex min-w-0 items-center gap-2">
          <IconChecklist aria-hidden="true" className="size-5 shrink-0 text-primary" />
          <span className="min-w-0">
            {t("ops.aggregation.grading.toggle")}
            <span className="block text-sm font-normal text-muted-foreground">
              {rec.recommendedGrade
                ? t("ops.aggregation.grading.recommendedShort", { grade: rec.recommendedGrade })
                : t("ops.aggregation.grading.optional")}
            </span>
          </span>
        </span>
        {open ? <IconChevronUp aria-hidden="true" className="size-5 shrink-0" /> : <IconChevronDown aria-hidden="true" className="size-5 shrink-0" />}
      </button>
      {open && (
        <div id={panelId} className="flex flex-col gap-4 border-t border-border p-4">
          <ChipGroup label={t("ops.aggregation.grading.weight")}>
            <ChoiceChips
              label={t("ops.aggregation.grading.weight")}
              allowClear
              value={value.weightRange ?? null}
              onChange={(v) => set({ weightRange: v ?? undefined })}
              options={WEIGHTS.map((w) => ({ value: w, label: t(`ops.aggregation.grading.weights.${w}`) }))}
            />
          </ChipGroup>
          <Field>
            <FieldLabel>{t("ops.aggregation.grading.colour")}</FieldLabel>
            <OptionSelect
              value={typeof value.colorIntensity === "number" ? String(value.colorIntensity) : undefined}
              onValueChange={(v) => set({ colorIntensity: v ? Number(v) : undefined })}
              placeholder={t("ops.aggregation.grading.colourPlaceholder")}
              options={Array.from({ length: 10 }, (_, i) => i + 1).map((n) => ({
                value: String(n),
                label: n <= 2 ? t("ops.aggregation.grading.colourPale", { n }) : n >= 9 ? t("ops.aggregation.grading.colourDeep", { n }) : String(n),
              }))}
            />
            <FieldDescription>{t("ops.aggregation.grading.colourHint")}</FieldDescription>
          </Field>
          <ChipGroup label={t("ops.aggregation.grading.condition")}>
            <ChoiceChips
              label={t("ops.aggregation.grading.condition")}
              allowClear
              value={value.physicalCondition ?? null}
              onChange={(v) => set({ physicalCondition: v ?? undefined })}
              options={CONDITIONS.map((c) => ({ value: c, label: t(`ops.aggregation.grading.conditions.${c}`) }))}
            />
          </ChipGroup>
          <ChipGroup label={t("ops.aggregation.grading.freshness")}>
            <ChoiceChips
              label={t("ops.aggregation.grading.freshness")}
              allowClear
              value={value.freshness ?? null}
              onChange={(v) => set({ freshness: v ?? undefined })}
              options={FRESHNESS.map((c) => ({ value: c, label: t(`ops.aggregation.grading.freshnessLevels.${c}`) }))}
            />
          </ChipGroup>
          <Field>
            <FieldLabel>
              {t("ops.aggregation.grading.days")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
            </FieldLabel>
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              max={365}
              value={typeof value.daysSinceHarvest === "number" ? String(value.daysSinceHarvest) : ""}
              onChange={(e) => {
                const n = e.target.value === "" ? undefined : Math.max(0, Math.min(365, Math.round(Number(e.target.value))));
                set({ daysSinceHarvest: Number.isFinite(n) ? n : undefined });
              }}
            />
            <FieldDescription>{t("ops.aggregation.grading.daysHint")}</FieldDescription>
          </Field>
          <div aria-live="polite" className="rounded-lg bg-muted p-3">
            {rec.recommendedGrade ? (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-base">
                  <span className="block text-xl font-bold">{t("ops.aggregation.grading.recommended", { grade: rec.recommendedGrade })}</span>
                  {t(`ops.aggregation.grading.confidence.${rec.confidence ?? "low"}`)} ·{" "}
                  {t("ops.aggregation.grading.basedOn", { count: filled })}
                </p>
                <Button
                  type="button"
                  variant={currentGrade === rec.recommendedGrade ? "outline" : "default"}
                  className="w-full sm:w-auto"
                  disabled={currentGrade === rec.recommendedGrade}
                  onClick={() => rec.recommendedGrade && onUseGrade(rec.recommendedGrade)}
                >
                  {currentGrade === rec.recommendedGrade
                    ? t("ops.aggregation.grading.inUse", { grade: rec.recommendedGrade })
                    : t("ops.aggregation.grading.use", { grade: rec.recommendedGrade })}
                </Button>
              </div>
            ) : (
              <p className="text-base text-muted-foreground">{t("ops.aggregation.grading.fillOne")}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

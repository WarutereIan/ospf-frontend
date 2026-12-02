/**
 * County → sub-county → ward pickers from the Locations list (no free text), shared by the staff
 * farmer-group and user forms. A saved value that is not in the list (older free-text data) stays
 * selectable so editing never silently drops it.
 */
import { useT } from "@/i18n";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { same, useLocationOptions, type Named } from "@/components/ops/location-options";
import "@/i18n/ns/ops";

/** Options from the list, keeping a current value that is not in it. */
function optionsWith(list: Named[], current: string) {
  const opts = list.map((x) => ({ value: x.name, label: x.name }));
  if (current && !list.some((x) => same(x.name, current))) opts.unshift({ value: current, label: current });
  return opts;
}

export interface LocationValue {
  county: string;
  subCounty: string;
  ward: string;
  /** Only used with `showVillage`. */
  village?: string;
}

export function LocationPickers({
  value,
  onChange,
  labels,
  required = false,
  showWard = true,
  showVillage = false,
  wardRequired = false,
  emptyLabel,
  errors,
}: {
  value: LocationValue;
  onChange: (next: LocationValue) => void;
  labels?: { county?: string; subCounty?: string; ward?: string; village?: string };
  /** County and sub-county must be chosen (farmer groups). Otherwise each level may stay empty. */
  required?: boolean;
  showWard?: boolean;
  /** Adds the village level under the ward (optional, like the ward). */
  showVillage?: boolean;
  /** The ward is needed (e.g. to list its villages): no "(Optional)" on its label, "Choose" until picked. */
  wardRequired?: boolean;
  /** Label of the "nothing chosen" option of optional levels (e.g. "Not set", "Whole sub-county"). */
  emptyLabel?: { county?: string; subCounty?: string; ward?: string; village?: string };
  errors?: { county?: string; subCounty?: string };
}) {
  const t = useT();
  const loc = useLocationOptions(value.county, value.subCounty, showWard, value.ward, showWard && showVillage);
  const village = showVillage ? { village: "" } : {};
  const NONE = "__none__";
  const optional = (label: string | undefined, opts: { value: string; label: string }[]) =>
    required ? opts : [{ value: NONE, label: label ?? t("ops.staff.users.notSet") }, ...opts];
  const pick = (v: string) => (v === NONE ? "" : v);

  return (
    <>
      <Field data-invalid={!!errors?.county || undefined}>
        <FieldLabel>{labels?.county ?? t("ops.staff.users.county")}</FieldLabel>
        <OptionSelect
          value={value.county || (required ? null : NONE)}
          placeholder={t("common.form.choose")}
          onValueChange={(v) => onChange({ county: pick(v), subCounty: "", ward: "", ...village })}
          options={optional(emptyLabel?.county, optionsWith(loc.counties, value.county))}
        />
        {errors?.county && <FieldError>{errors.county}</FieldError>}
      </Field>
      <Field data-invalid={!!errors?.subCounty || undefined}>
        <FieldLabel>{labels?.subCounty ?? t("ops.staff.users.subCounty")}</FieldLabel>
        <OptionSelect
          value={value.subCounty || (required ? null : NONE)}
          placeholder={t("common.form.choose")}
          disabled={!value.county}
          onValueChange={(v) => onChange({ county: value.county, subCounty: pick(v), ward: "", ...village })}
          options={optional(emptyLabel?.subCounty, optionsWith(loc.subCounties, value.subCounty))}
        />
        {errors?.subCounty && <FieldError>{errors.subCounty}</FieldError>}
      </Field>
      {showWard && (
        <Field>
          <FieldLabel>
            {labels?.ward ?? t("ops.common.ward")}
            {!wardRequired && <span className="font-normal text-muted-foreground"> ({t("common.form.optional")})</span>}
          </FieldLabel>
          <OptionSelect
            value={value.ward || (wardRequired ? null : NONE)}
            placeholder={t("common.form.choose")}
            disabled={!value.subCounty}
            onValueChange={(v) => onChange({ ...value, ward: pick(v), ...village })}
            options={[
              ...(wardRequired ? [] : [{ value: NONE, label: emptyLabel?.ward ?? t("ops.staff.users.notSet") }]),
              ...optionsWith(loc.wards, value.ward),
            ]}
          />
        </Field>
      )}
      {showWard && showVillage && (
        <Field>
          <FieldLabel>
            {labels?.village ?? t("ops.staff.users.village")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
          </FieldLabel>
          <OptionSelect
            value={value.village || NONE}
            disabled={!value.ward}
            onValueChange={(v) => onChange({ ...value, village: pick(v) })}
            options={[
              { value: NONE, label: emptyLabel?.village ?? t("ops.staff.users.notSet") },
              ...optionsWith(loc.villages, value.village ?? ""),
            ]}
          />
        </Field>
      )}
    </>
  );
}

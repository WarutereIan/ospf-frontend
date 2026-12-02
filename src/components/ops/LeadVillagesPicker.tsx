/**
 * Admin only: the villages a lead farmer covers (profile.assignedVillageIds). Pick a ward, tick its
 * villages; the chosen villages stay listed (from any ward) with a Remove button each.
 */
import { useState } from "react";
import { IconX } from "@tabler/icons-react";
import { useT } from "@/i18n";
import { Button } from "@/components/ui/button";
import { useLoad } from "@/components/ops/kit";
import { LocationPickers, type LocationValue } from "@/components/ops/LocationPickers";
import { useLocationOptions } from "@/components/ops/location-options";
import { placesApi, type Place } from "@/services/parityOpsApi";
import "@/i18n/ns/ops";

type Village = Place & { wardId?: string };

export function LeadVillagesPicker({
  value,
  onChange,
  home,
}: {
  value: string[];
  onChange: (ids: string[]) => void;
  /** Starts on the person's own ward. */
  home: LocationValue;
}) {
  const t = useT();
  // Follows the person's own area until the admin picks another ward here.
  const [own, setOwn] = useState<LocationValue | null>(null);
  const where: LocationValue = own ?? { county: home.county, subCounty: home.subCounty, ward: home.ward };
  const all = useLoad(() => placesApi.villages() as Promise<Village[]>, []);
  const loc = useLocationOptions(where.county, where.subCounty, true);
  const wardId = loc.wards.find((w) => w.name.trim().toLowerCase() === where.ward.trim().toLowerCase())?.id;
  const inWard = (all.data ?? []).filter((v) => wardId && v.wardId === wardId);
  const byId = new Map((all.data ?? []).map((v) => [v.id, v]));
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);

  return (
    <fieldset className="flex flex-col gap-4 rounded-lg border border-border p-4">
      <legend className="px-1 text-base font-semibold">{t("ops.staff.users.leadVillages")}</legend>
      <p className="text-base text-muted-foreground">{t("ops.staff.users.leadVillagesHelp")}</p>

      {value.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label={t("ops.staff.users.leadVillagesChosen")}>
          {value.map((id) => (
            <li key={id} className="flex min-h-12 items-center gap-1 rounded-lg bg-muted pl-3">
              <span className="text-base font-semibold">{byId.get(id)?.name ?? t("ops.staff.users.unknownVillage")}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("ops.staff.users.removeVillage", { name: byId.get(id)?.name ?? "" })}
                onClick={() => toggle(id)}
              >
                <IconX aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-base">{t("ops.staff.users.leadNoVillages")}</p>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <LocationPickers
          value={where}
          onChange={setOwn}
          emptyLabel={{ ward: t("common.form.choose") }}
        />
      </div>
      {where.ward && wardId && (
        inWard.length === 0 ? (
          <p className="text-base text-muted-foreground">{t("ops.staff.users.noVillagesInWard")}</p>
        ) : (
          <div role="group" aria-label={t("ops.staff.users.villagesIn", { ward: where.ward })} className="grid gap-1 sm:grid-cols-2">
            {inWard.map((v) => (
              <label key={v.id} className="flex min-h-12 items-center gap-3 text-base">
                <input type="checkbox" className="size-5" checked={value.includes(v.id)} onChange={() => toggle(v.id)} />
                {v.name}
              </label>
            ))}
          </div>
        )
      )}
    </fieldset>
  );
}

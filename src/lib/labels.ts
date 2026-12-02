/**
 * Shared labels for codes and units the API returns, so every role reads the
 * same words (variety names, input units). Common namespace only: usable from
 * the farmer, buyer and ops chunks alike.
 */
import { useCallback } from "react";
import { useFormat, useT } from "@/i18n";
import { useCatalog } from "@/contexts/CatalogContext";

export const KNOWN_VARIETIES = ["KENYA", "SPK004", "KAKAMEGA", "KABODE", "OTHER"] as const;

/**
 * Variety code (KENYA, SPK004…) → its name. Known codes use the translated
 * catalog names (`common.varieties`), so "Other" is never left in English;
 * staff-added varieties use the catalog label; unknown codes are humanised.
 */
export function useVarietyName(): (code: string | null | undefined) => string {
  const t = useT();
  const { varieties } = useCatalog();
  return useCallback(
    (code) => {
      const raw = String(code ?? "").trim();
      if (!raw) return "";
      const key = raw.toUpperCase();
      if ((KNOWN_VARIETIES as readonly string[]).includes(key)) return t.dynamic(`common.varieties.${key}`);
      const hit = varieties.find((v) => v.code.toUpperCase() === key);
      if (hit?.label) return hit.label;
      if (/^[A-Z0-9]+\d/.test(raw)) return raw; // SPK004-style names stay as they are
      const words = raw.toLowerCase().replace(/_/g, " ");
      return words.charAt(0).toUpperCase() + words.slice(1);
    },
    [t, varieties],
  );
}

export const KNOWN_UNITS = ["cutting", "bag", "kg", "piece", "litre", "packet", "book", "bundle"] as const;
type KnownUnit = (typeof KNOWN_UNITS)[number];

function knownUnit(unit: string | null | undefined): KnownUnit | null {
  const u = String(unit ?? "")
    .trim()
    .toLowerCase()
    .replace(/^liter/, "litre")
    .replace(/s$/, "");
  return (KNOWN_UNITS as readonly string[]).includes(u) ? (u as KnownUnit) : null;
}

/**
 * Input units. `qty(200, "cutting")` → "200 cuttings" / "vipandikizi 200";
 * `name("cutting")` → "cutting" / "kipandikizi" (for "KSh 5 per cutting").
 * Units the app does not know are shown as the provider typed them (data).
 */
export function useUnitLabels() {
  const t = useT();
  const f = useFormat();
  const qty = useCallback(
    (count: number | string | null | undefined, unit: string | null | undefined) => {
      const n = Number(count ?? 0) || 0;
      const u = knownUnit(unit);
      if (u) return t.dynamic(`common.units.count.${u}`, { count: n, n: f.number(n) }, `${f.number(n)} ${unit}`);
      return unit ? `${f.number(n)} ${unit}` : f.number(n);
    },
    [t, f],
  );
  const name = useCallback(
    (unit: string | null | undefined) => {
      const u = knownUnit(unit);
      return u ? t.dynamic(`common.units.name.${u}`) : String(unit ?? "");
    },
    [t],
  );
  /** Plural name without the number ("cuttings" / "vipandikizi"), for "How many cuttings?". */
  const plural = useCallback(
    (unit: string | null | undefined) => {
      const u = knownUnit(unit);
      return u ? t.dynamic(`common.units.plural.${u}`) : String(unit ?? "");
    },
    [t],
  );
  return { qty, name, plural };
}

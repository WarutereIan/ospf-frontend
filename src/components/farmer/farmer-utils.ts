/**
 * Small helpers shared by the farmer and lead-farmer screens.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useCatalog } from "@/contexts/CatalogContext";
import { isNetworkFailure } from "@/components/ui/error-state";
import { translateIn, useT, type TFunction, type TranslationKey } from "@/i18n";
import { isUngraded } from "@/lib/grade";
import { formatDate, nairobiToday } from "@/lib/format";
import { farmerOrderGroup } from "@/lib/status";
import "@/i18n/ns/farmer";

export interface Loaded<T> {
  data: T | undefined;
  error: unknown;
  loading: boolean;
  reload: () => void;
  /** Replace the data locally (after an action) without a refetch. */
  setData: (updater: (prev: T | undefined) => T | undefined) => void;
}

/**
 * Loads data once per `deps` change, with abort on unmount. `reload()` refetches
 * while keeping the old data on screen (no flash of skeletons).
 */
export function useLoad<T>(load: (signal: AbortSignal) => Promise<T>, deps: readonly unknown[]): Loaded<T> {
  const [data, setDataState] = useState<T | undefined>(undefined);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    loadRef
      .current(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setDataState(value);
      })
      .catch((e: unknown) => {
        if (controller.signal.aborted || (e instanceof DOMException && e.name === "AbortError")) return;
        setError(e ?? new Error("load failed"));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  const reload = useCallback(() => setTick((n) => n + 1), []);
  const setData = useCallback((updater: (prev: T | undefined) => T | undefined) => setDataState(updater), []);
  return { data, error, loading, reload, setData };
}

/**
 * Grade words for a listing: "Grade A", or "Not graded yet — the centre will grade it" for a
 * listing the farmer left for the centre to grade (API value UNGRADED, never shown raw).
 */
export function useGradeText(): (grade: string | null | undefined) => string {
  const t = useT();
  return useCallback(
    (grade) => {
      if (isUngraded(grade)) return t("common.grade.ungraded");
      return grade ? t("farmer.common.grade", { grade: String(grade).toUpperCase() }) : "";
    },
    [t],
  );
}

/** Variety code (KENYA, SPK004…) → its display name from the catalog. */
export function useVarietyLabel(): (code: string | null | undefined) => string {
  const { varieties } = useCatalog();
  return useCallback(
    (code) => {
      if (!code) return "";
      const hit = varieties.find((v) => v.code.toUpperCase() === code.toUpperCase());
      if (hit?.label) return hit.label;
      // Unknown code: "SOME_CODE" → "Some code" (never a raw enum on screen).
      if (/^[A-Z0-9]+\d/.test(code)) return code; // SPK004-style names stay as they are
      const words = code.toLowerCase().replace(/_/g, " ");
      return words.charAt(0).toUpperCase() + words.slice(1);
    },
    [varieties],
  );
}

/** Message for a failed action: network text when offline, else the action's own message. */
export function actionError(t: TFunction, error: unknown, fallback: TranslationKey): string {
  return isNetworkFailure(error) ? t("farmer.common.networkFailed") : t(fallback);
}

/**
 * Kenyan mobile number → "+2547XXXXXXXX" / "+2541XXXXXXXX", or null when it is
 * not one (accepts 07…, 01…, 7…, 2547…, +2547…, with spaces or dashes).
 */
export function normalizeKenyanPhone(input: string): string | null {
  const digits = input.replace(/[\s\-().]/g, "").replace(/^\+/, "");
  let local: string | null = null;
  if (/^254[17]\d{8}$/.test(digits)) local = digits.slice(3);
  else if (/^0[17]\d{8}$/.test(digits)) local = digits.slice(1);
  else if (/^[17]\d{8}$/.test(digits)) local = digits;
  return local ? `+254${local}` : null;
}

/** Positive number from a text input ("1,200" → 1200); null when not a positive number. */
export function parsePositive(input: string): number | null {
  const n = Number(input.replace(/,/g, "").trim());
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** True when the ISO instant falls on today's Nairobi calendar date. */
export function isTodayInNairobi(iso: string | null | undefined): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  return nairobiToday(d) === nairobiToday();
}

/** "YYYY-MM-DD" (a Nairobi calendar date) → a Date at noon Nairobi, safe to format. */
export function nairobiDate(ymd: string): Date {
  return new Date(`${ymd.slice(0, 10)}T12:00:00+03:00`);
}

/** Formats a backend date-only value ("2026-12-03T00:00:00.000Z" or "2026-12-03"). */
export function formatCalendarDate(value: string | null | undefined, lang: "en" | "sw"): string {
  if (!value) return "";
  return formatDate(nairobiDate(value), { lang });
}

/** What the farmer must do on an order now (a button label), or null. */
export function farmerOrderAction(order: {
  status: string;
  payment?: { status?: string | null } | null;
  paymentStatus?: string | null;
}): TranslationKey | null {
  const group = farmerOrderGroup(order.status);
  if (group === "ORDER_PLACED") return "farmer.orders.actionAccept";
  const pay = String(order.payment?.status ?? order.paymentStatus ?? "").toUpperCase();
  if (group === "PAYMENT_SECURED" && pay !== "CONFIRMED_BY_FARMER") return "farmer.orders.actionCheckPayment";
  return null;
}

/** Today's average price for a variety (and grade) from /farmer/home `prices`, or null. */
export function averagePrice(
  prices: ReadonlyArray<{ variety: string; grade: string; avgPricePerKg: number }> | undefined,
  variety: string,
  grade?: string | null,
): number | null {
  const hit = (prices ?? []).find(
    (p) => p.variety.toUpperCase() === variety.toUpperCase() && (!grade || p.grade.toUpperCase() === grade.toUpperCase()),
  );
  return hit ? hit.avgPricePerKg : null;
}

/** Set after the farmer's first successful action; Home then offers push alerts. */
export const FIRST_ACTION_KEY = "ofsp_farmer_first_action_done";

/** Call after a successful farmer action (accept, confirm payment, sell…). */
export function markFarmerActionDone() {
  try {
    localStorage.setItem(FIRST_ACTION_KEY, "1");
  } catch {
    /* storage unavailable */
  }
}

/**
 * A returned listing's reason in the farmer's language: the quick-pick codes
 * (when the backend sends them) translated, plus whatever extra comment the
 * lead farmer wrote. The stored text starts with the code words in the lead
 * farmer's language, so those parts are dropped to avoid saying them twice.
 */
export function returnedReasonText(t: TFunction, codes: readonly string[] | null | undefined, comment: string | null | undefined): string {
  const list = (codes ?? []).map((c) => String(c).toUpperCase());
  const text = (comment ?? "").trim();
  if (list.length === 0) return text;
  const words = list.map((c) => t.dynamic(`farmer.approvals.reasons.${c}`, undefined, "")).filter(Boolean);
  const known = new Set(
    list.flatMap((c) => (["en", "sw"] as const).map((l) => translateIn(l, `farmer.approvals.reasons.${c}` as TranslationKey).toLowerCase())),
  );
  const extra = text
    .split(/\.\s+/)
    .map((part) => part.trim().replace(/\.$/, ""))
    .filter((part) => part && !known.has(part.toLowerCase()))
    .join(". ");
  return [...words, extra].filter(Boolean).join(". ");
}

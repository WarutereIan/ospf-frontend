/**
 * Display formatters (DESIGN.md "Copy"):
 *   money  → "KSh 3,850"   (never "3K"; cents only when present: "KSh 38.50")
 *   weight → "120 kg"
 *   date   → "1 Dec 2026" / "1 Des 2026", time "4:35 pm" / "16:35", always in Africa/Nairobi
 *   relative day → "Today" / "Leo", "Yesterday" / "Jana", "Tomorrow" / "Kesho"
 *
 * Every function takes an optional `lang`; it defaults to the current app
 * language. In components prefer `useFormat()` from "@/i18n", which re-renders
 * when the language changes.
 */
import { getCurrentLanguage, translateIn, type Language } from "@/i18n/core";

export type DateInput = Date | string | number | null | undefined;

const EMPTY = "—";

/** Kenya (EAT) is UTC+3 all year: no daylight saving, so a fixed offset is exact. */
const NAIROBI_OFFSET_MS = 3 * 60 * 60 * 1000;
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

const numberFormatters = new Map<string, Intl.NumberFormat>();
function numberFormat(min: number, max: number): Intl.NumberFormat {
  const id = `${min}-${max}`;
  let f = numberFormatters.get(id);
  if (!f) {
    // en-KE grouping ("3,850") for both languages, as in M-Pesa messages.
    f = new Intl.NumberFormat("en-KE", { minimumFractionDigits: min, maximumFractionDigits: max });
    numberFormatters.set(id, f);
  }
  return f;
}

function toNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

/** "3,850", "1,250.5" — grouping, no rounding to thousands. */
export function formatNumber(value: number | string | null | undefined, maxDecimals = 2): string {
  const n = toNumber(value);
  if (n === null) return EMPTY;
  return numberFormat(0, maxDecimals).format(n);
}

/** "KSh 3,850" (or "KSh 38.50" when there are cents). */
export function formatMoney(
  amount: number | string | null | undefined,
  options: { lang?: Language } = {},
): string {
  const n = toNumber(amount);
  if (n === null) return EMPTY;
  const lang = options.lang ?? getCurrentLanguage();
  const hasCents = Math.round(n * 100) % 100 !== 0;
  const digits = hasCents ? numberFormat(2, 2).format(n) : numberFormat(0, 0).format(n);
  const currency = translateIn(lang, "common.units.currency");
  return n < 0 ? `-${currency} ${digits.replace("-", "")}` : `${currency} ${digits}`;
}

/** "KSh 45 per kg" / "KSh 45 kwa kilo". */
export function formatPricePerKg(amount: number | string | null | undefined, options: { lang?: Language } = {}): string {
  const lang = options.lang ?? getCurrentLanguage();
  const money = formatMoney(amount, { lang });
  return money === EMPTY ? EMPTY : `${money} ${translateIn(lang, "common.units.perKg")}`;
}

/** "120 kg", "1,250.5 kg". */
export function formatKg(kg: number | string | null | undefined, options: { lang?: Language; maxDecimals?: number } = {}): string {
  const n = toNumber(kg);
  if (n === null) return EMPTY;
  const lang = options.lang ?? getCurrentLanguage();
  return `${numberFormat(0, options.maxDecimals ?? 1).format(n)} ${translateIn(lang, "common.units.kg")}`;
}

// ---- Dates (Africa/Nairobi) ----

interface NairobiParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number; // 0-23
  minute: number;
  dateOnly: boolean;
}

function toParts(input: DateInput): NairobiParts | null {
  if (input === null || input === undefined || input === "") return null;
  if (typeof input === "string") {
    const m = DATE_ONLY.exec(input);
    // A bare "YYYY-MM-DD" is already a Nairobi calendar date (UX_API_CONTRACT §2).
    if (m) return { year: +m[1], month: +m[2], day: +m[3], hour: 0, minute: 0, dateOnly: true };
  }
  const date = input instanceof Date ? input : new Date(input);
  const time = date.getTime();
  if (Number.isNaN(time)) return null;
  const shifted = new Date(time + NAIROBI_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    dateOnly: false,
  };
}

function monthName(lang: Language, month: number): string {
  const names = translateIn(lang, "common.time.monthsShort").split(",");
  return names[month - 1]?.trim() ?? String(month);
}

/** "1 Dec 2026" / "1 Des 2026". Pass `withYear: false` for "1 Dec". */
export function formatDate(input: DateInput, options: { lang?: Language; withYear?: boolean } = {}): string {
  const p = toParts(input);
  if (!p) return EMPTY;
  const lang = options.lang ?? getCurrentLanguage();
  const base = `${p.day} ${monthName(lang, p.month)}`;
  return options.withYear === false ? base : `${base} ${p.year}`;
}

/**
 * Nairobi time: "4:35 pm" in English, "16:35" in Kiswahili (24-hour clock, matching the backend's
 * Kiswahili SMS and USSD texts). Empty for date-only values.
 */
export function formatTime(input: DateInput, options: { lang?: Language } = {}): string {
  const p = toParts(input);
  if (!p || p.dateOnly) return p ? "" : EMPTY;
  const lang = options.lang ?? getCurrentLanguage();
  if (lang === "sw") return `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
  const h12 = p.hour % 12 === 0 ? 12 : p.hour % 12;
  const suffix = translateIn(lang, p.hour < 12 ? "common.time.am" : "common.time.pm");
  return `${h12}:${String(p.minute).padStart(2, "0")} ${suffix}`;
}

/** "1 Dec 2026, 4:35 pm". */
export function formatDateTime(input: DateInput, options: { lang?: Language } = {}): string {
  const p = toParts(input);
  if (!p) return EMPTY;
  const lang = options.lang ?? getCurrentLanguage();
  const date = formatDate(input, { lang });
  if (p.dateOnly) return date;
  return translateIn(lang, "common.time.atTime", { date, time: formatTime(input, { lang }) });
}

function dayNumber(p: { year: number; month: number; day: number }): number {
  return Math.floor(Date.UTC(p.year, p.month - 1, p.day) / 86_400_000);
}

/** Whole days from today (Nairobi): 0 = today, -1 = yesterday, 1 = tomorrow. */
export function daysFromToday(input: DateInput, now: Date = new Date()): number | null {
  const p = toParts(input);
  const today = toParts(now);
  if (!p || !today) return null;
  return dayNumber(p) - dayNumber(today);
}

/** "Today" / "Yesterday" / "Tomorrow", else "1 Dec 2026". */
export function formatRelativeDay(input: DateInput, options: { lang?: Language; now?: Date } = {}): string {
  const lang = options.lang ?? getCurrentLanguage();
  const diff = daysFromToday(input, options.now);
  if (diff === null) return EMPTY;
  if (diff === 0) return translateIn(lang, "common.time.today");
  if (diff === -1) return translateIn(lang, "common.time.yesterday");
  if (diff === 1) return translateIn(lang, "common.time.tomorrow");
  return formatDate(input, { lang });
}

/** "Today, 4:35 pm" / "Leo, 4:35 pm", else "1 Dec 2026, 4:35 pm". */
export function formatRelativeDateTime(input: DateInput, options: { lang?: Language; now?: Date } = {}): string {
  const lang = options.lang ?? getCurrentLanguage();
  const p = toParts(input);
  if (!p) return EMPTY;
  const day = formatRelativeDay(input, { lang, now: options.now });
  if (p.dateOnly) return day;
  return translateIn(lang, "common.time.atTime", { date: day, time: formatTime(input, { lang }) });
}

/** Today's date in Nairobi as "YYYY-MM-DD" (matches the API's date-only fields). */
export function nairobiToday(now: Date = new Date()): string {
  const p = toParts(now)!;
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

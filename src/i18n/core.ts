/**
 * In-house i18n core (no dependency).
 *
 * - Messages live in typed TS modules: `src/i18n/locales/{en,sw}/<namespace>.ts`.
 * - English is the source of truth: its shape defines `TranslationKey`.
 * - Kiswahili may be partial: a missing key falls back to English (and is logged once in dev).
 * - `{name}` placeholders are interpolated from `vars`.
 * - A leaf can be a plural object `{ one, other, zero? }`, chosen by `vars.count`.
 *
 * React code uses `useT()` / `useLanguage()` from `@/i18n`. Code outside React
 * (services, toasts) can call `translate()` which uses the current language.
 */
import { en, type Messages } from "./locales/en";
import { sw } from "./locales/sw";

export type Language = "en" | "sw";
export const LANGUAGES: readonly Language[] = ["en", "sw"] as const;
export const DEFAULT_LANGUAGE: Language = "en";
/** localStorage key holding the language the person picked on this device. */
export const LANGUAGE_STORAGE_KEY = "ofsp.language";

import type { MessageLeaf, MessagePaths, PluralMessage } from "./types";
export type { MessagePaths, PartialMessages, PluralMessage, MessageLeaf } from "./types";

/** Every valid translation key, e.g. "common.actions.save". */
export type TranslationKey = MessagePaths<Messages>;

/** Interpolation values. `count` also selects the plural form. */
export type TranslationVars = Record<string, string | number | null | undefined>;

const catalogs: Record<Language, Record<string, unknown>> = { en: { ...en }, sw: { ...sw } };

type SwLoader = () => Promise<{ default: unknown }>;
/** Kiswahili namespaces not downloaded yet (most people use English: they never download them). */
const pendingSw = new Map<string, SwLoader>();
let swLoad: Promise<void> | null = null;
const catalogListeners = new Set<() => void>();

/**
 * Register a role namespace (farmer, buyer, ops). Called once at module load by
 * `src/i18n/ns/<name>.ts`, which page modules import for its side effect, so the strings ship in
 * that role's chunks instead of the main bundle. `swMessages` may be a loader
 * (`() => import("../locales/sw/<name>")`): the Kiswahili strings are then
 * downloaded only when Kiswahili is in use (see `loadLanguage`).
 */
export function registerNamespace(name: string, enMessages: unknown, swMessages: unknown | SwLoader) {
  catalogs.en[name] = enMessages;
  if (typeof swMessages === "function") {
    if (catalogs.sw[name] === undefined) pendingSw.set(name, swMessages as SwLoader);
    if (currentLanguage === "sw") void loadLanguage("sw");
  } else {
    catalogs.sw[name] = swMessages;
  }
}

/**
 * Make sure every registered namespace has its strings in `lang` (English is
 * always there). Resolves when they are; failures (offline) resolve too, the
 * screen then shows English until the next try. Page loaders await this, so a
 * Kiswahili screen never flashes English.
 */
export function loadLanguage(lang: Language): Promise<void> {
  if (lang !== "sw" || pendingSw.size === 0) return swLoad ?? Promise.resolve();
  const batch = [...pendingSw.entries()];
  batch.forEach(([name]) => pendingSw.delete(name));
  const previous = swLoad ?? Promise.resolve();
  const current: Promise<void> = Promise.all([
    previous,
    ...batch.map(([name, load]) =>
      load()
        .then((mod) => {
          catalogs.sw[name] = mod.default;
        })
        .catch(() => {
          pendingSw.set(name, load);
        }),
    ),
  ]).then(() => {
    catalogListeners.forEach((fn) => fn());
  });
  swLoad = current;
  void current.finally(() => {
    if (swLoad === current) swLoad = null;
  });
  return current;
}

/** Internal (I18nProvider): re-render when downloaded strings arrive. */
export function onCatalogLoaded(fn: () => void): () => void {
  catalogListeners.add(fn);
  return () => catalogListeners.delete(fn);
}

function isPlural(value: unknown): value is PluralMessage {
  return typeof value === "object" && value !== null && "other" in value && typeof (value as PluralMessage).other === "string";
}

function lookup(tree: unknown, key: string): MessageLeaf | undefined {
  let node: unknown = tree;
  for (const part of key.split(".")) {
    if (node === null || typeof node !== "object") return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  if (typeof node === "string" || isPlural(node)) return node;
  return undefined;
}

const pluralRulesCache = new Map<Language, Intl.PluralRules>();
function pluralRules(lang: Language): Intl.PluralRules {
  let rules = pluralRulesCache.get(lang);
  if (!rules) {
    rules = new Intl.PluralRules(lang);
    pluralRulesCache.set(lang, rules);
  }
  return rules;
}

function selectPlural(message: PluralMessage, lang: Language, count: number): string {
  if (count === 0 && message.zero !== undefined) return message.zero;
  const form = pluralRules(lang).select(count);
  return form === "one" ? message.one : message.other;
}

export function interpolate(template: string, vars?: TranslationVars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = vars[name];
    return value === undefined || value === null ? match : String(value);
  });
}

const reportedMissing = new Set<string>();
function reportMissing(lang: Language, key: string) {
  if (!import.meta.env.DEV) return;
  const id = `${lang}:${key}`;
  if (reportedMissing.has(id)) return;
  reportedMissing.add(id);
  console.warn(`[i18n] Missing ${lang} translation for "${key}" (using English).`);
}

/** Resolve a key without interpolation: the leaf in `lang`, else English, else undefined. */
export function resolveMessage(lang: Language, key: string): MessageLeaf | undefined {
  const local = lookup(catalogs[lang], key);
  if (local !== undefined) return local;
  const fallback = lookup(catalogs.en, key);
  if (fallback !== undefined && lang !== "en") reportMissing(lang, key);
  return fallback;
}

/** Whether `key` exists in English (i.e. is a real key). */
export function hasMessage(key: string): boolean {
  return lookup(catalogs.en, key) !== undefined;
}

/**
 * Translate `key` in `lang`. Unknown keys return `fallback` (or the key itself,
 * which makes typos visible in the UI during development).
 */
export function translateIn(lang: Language, key: string, vars?: TranslationVars, fallback?: string): string {
  const message = resolveMessage(lang, key);
  if (message === undefined) {
    if (import.meta.env.DEV && fallback === undefined) console.warn(`[i18n] Unknown key "${key}".`);
    return fallback ?? key;
  }
  const template = typeof message === "string" ? message : selectPlural(message, lang, Number(vars?.count ?? 0));
  return interpolate(template, vars);
}

// ---- Current language for code outside React ----

let currentLanguage: Language = DEFAULT_LANGUAGE;
const listeners = new Set<(lang: Language) => void>();

export function getCurrentLanguage(): Language {
  return currentLanguage;
}

/** Internal: called by I18nProvider whenever the language changes. */
export function setCurrentLanguage(lang: Language) {
  if (lang === currentLanguage) return;
  currentLanguage = lang;
  void loadLanguage(lang);
  listeners.forEach((fn) => fn(lang));
}

export function onLanguageChange(fn: (lang: Language) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Translate with the current language (for services, toasts and other non-React code). */
export function translate(key: TranslationKey, vars?: TranslationVars): string {
  return translateIn(currentLanguage, key, vars);
}

export function isLanguage(value: unknown): value is Language {
  return value === "en" || value === "sw";
}

/** The translation function returned by `useT()`. */
export interface TFunction {
  (key: TranslationKey, vars?: TranslationVars): string;
  /** For keys built at runtime (e.g. from a status). Returns `fallback` when the key is unknown. */
  dynamic: (key: string, vars?: TranslationVars, fallback?: string) => string;
  /** Whether a runtime-built key exists. */
  has: (key: string) => boolean;
  /** The language this function translates into. */
  lang: Language;
}

export function createT(lang: Language): TFunction {
  const t = ((key: TranslationKey, vars?: TranslationVars) => translateIn(lang, key, vars)) as TFunction;
  t.dynamic = (key, vars, fallback) => translateIn(lang, key, vars, fallback ?? key);
  t.has = hasMessage;
  t.lang = lang;
  return t;
}

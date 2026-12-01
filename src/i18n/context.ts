import { createContext, useContext, useMemo } from "react";
import { createT, getCurrentLanguage, type Language, type TFunction } from "./core";
import {
  formatDate,
  formatDateTime,
  formatKg,
  formatMoney,
  formatNumber,
  formatPricePerKg,
  formatRelativeDateTime,
  formatRelativeDay,
  formatTime,
  type DateInput,
} from "@/lib/format";

/** Where a language change came from. Only "user" changes are saved to the server. */
export type LanguageOrigin = "user" | "server" | "default";

export interface I18nContextValue {
  language: Language;
  /** The language the person explicitly picked on this device (null = never picked). */
  explicitLanguage: Language | null;
  setLanguage: (lang: Language, origin?: LanguageOrigin) => void;
  t: TFunction;
  /** Internal: LanguageSync registers how to save a user's choice to the server. */
  registerRemoteSaver: (saver: ((lang: Language) => Promise<void>) | null) => void;
}

export const I18nContext = createContext<I18nContextValue | null>(null);

function useI18nContext(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (ctx) return ctx;
  // Outside the provider (tests, isolated renders): translate with the current language.
  const lang = getCurrentLanguage();
  return {
    language: lang,
    explicitLanguage: null,
    setLanguage: () => {},
    t: createT(lang),
    registerRemoteSaver: () => {},
  };
}

/**
 * `const t = useT(); t("common.actions.save")`, `t("x.y", { count: 2, name })`.
 * Re-renders the component when the language changes.
 */
export function useT(): TFunction {
  return useI18nContext().t;
}

/** `const { language, setLanguage } = useLanguage()`. setLanguage persists and syncs with the server. */
export function useLanguage() {
  const { language, setLanguage, explicitLanguage } = useI18nContext();
  return {
    language,
    explicitLanguage,
    /** Change the language as the user's own choice (saved locally and to their account). */
    setLanguage: (lang: Language) => setLanguage(lang, "user"),
  };
}

/** Internal hook for LanguageSync. */
export function useI18nInternal(): I18nContextValue {
  return useI18nContext();
}

/**
 * Formatters bound to the current language (see src/lib/format.ts):
 * `const f = useFormat(); f.money(3850) // "KSh 3,850"`.
 */
export function useFormat() {
  const { language: lang } = useI18nContext();
  return useMemo(
    () => ({
      lang,
      money: (v: number | string | null | undefined) => formatMoney(v, { lang }),
      pricePerKg: (v: number | string | null | undefined) => formatPricePerKg(v, { lang }),
      kg: (v: number | string | null | undefined) => formatKg(v, { lang }),
      number: (v: number | string | null | undefined, maxDecimals?: number) => formatNumber(v, maxDecimals),
      date: (d: DateInput, withYear?: boolean) => formatDate(d, { lang, withYear }),
      time: (d: DateInput) => formatTime(d, { lang }),
      dateTime: (d: DateInput) => formatDateTime(d, { lang }),
      relativeDay: (d: DateInput) => formatRelativeDay(d, { lang }),
      relativeDateTime: (d: DateInput) => formatRelativeDateTime(d, { lang }),
    }),
    [lang],
  );
}

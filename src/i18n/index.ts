/**
 * Public i18n API. See docs/UI_FOUNDATION.md "i18n".
 *
 *   const t = useT();                       t("common.actions.save")
 *   t("common.shell.notificationsUnread", { count: 3 })   // plural + {count}
 *   const { language, setLanguage } = useLanguage();
 *   const f = useFormat();                  f.money(3850) → "KSh 3,850"
 */
export { I18nProvider } from "./I18nProvider";
export { LanguageSync } from "./LanguageSync";
export { useT, useLanguage, useFormat } from "./context";
export {
  translate,
  translateIn,
  getCurrentLanguage,
  onLanguageChange,
  isLanguage,
  LANGUAGES,
  type Language,
  type TranslationKey,
  type TranslationVars,
  type TFunction,
  type PluralMessage,
} from "./core";

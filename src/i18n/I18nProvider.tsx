import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createT, isLanguage, onCatalogLoaded, setCurrentLanguage, LANGUAGE_STORAGE_KEY, type Language } from "./core";
import { I18nContext, type I18nContextValue, type LanguageOrigin } from "./context";

function readStoredLanguage(): Language | null {
  try {
    const value = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isLanguage(value) ? value : null;
  } catch {
    return null;
  }
}

function storeLanguage(lang: Language) {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    /* private mode / storage blocked: the choice lasts for this visit only */
  }
}

/** English unless the person chose a language on this device (PRODUCT.md "Languages"). */
function initialLanguage(stored: Language | null): Language {
  return stored ?? "en";
}

/**
 * Holds the current language. Place it above AuthProvider (the login page is
 * translated too) and render <LanguageSync /> inside AuthProvider to sync the
 * choice with the user's account (UX_API_CONTRACT §1).
 */
export function I18nProvider({ children }: { children: ReactNode }) {
  const [explicitLanguage, setExplicitLanguage] = useState<Language | null>(readStoredLanguage);
  const [language, setLanguageState] = useState<Language>(() => {
    const lang = initialLanguage(explicitLanguage);
    setCurrentLanguage(lang);
    return lang;
  });
  const remoteSaver = useRef<((lang: Language) => Promise<void>) | null>(null);
  // Bumped when downloaded strings arrive (Kiswahili namespaces load on demand), so `t` re-renders them.
  const [catalogVersion, setCatalogVersion] = useState(0);
  useEffect(() => onCatalogLoaded(() => setCatalogVersion((v) => v + 1)), []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((lang: Language, origin: LanguageOrigin = "user") => {
    setCurrentLanguage(lang);
    setLanguageState(lang);
    if (origin === "user" || origin === "server") {
      storeLanguage(lang);
      setExplicitLanguage(lang);
    }
    if (origin === "user" && remoteSaver.current) {
      remoteSaver.current(lang).catch(() => {
        /* saved locally; the server copy is best effort */
      });
    }
  }, []);

  const registerRemoteSaver = useCallback<I18nContextValue["registerRemoteSaver"]>((saver) => {
    remoteSaver.current = saver;
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({ language, explicitLanguage, setLanguage, t: createT(language), registerRemoteSaver }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- catalogVersion: a new `t` when strings arrive
    [language, explicitLanguage, setLanguage, registerRemoteSaver, catalogVersion],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

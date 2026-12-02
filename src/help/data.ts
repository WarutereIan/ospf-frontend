/**
 * Loads the help content for one language: guides, screenshot manifest and
 * USSD screens. Each language is its own chunk, fetched only when help opens
 * and cached by the service worker afterwards (hashed /assets files), so the
 * guides and their search work offline once seen.
 */
import { useEffect, useState } from "react";
import { useLanguage, useT } from "@/i18n";
import type { HelpContent, HelpLanguage, HelpValues, ShotFile } from "./types.ts";

export type HelpData = {
  lang: HelpLanguage;
  content: HelpContent;
  shots: Partial<Record<string, ShotFile>>;
  ussd: Record<string, string>;
};

// One chunk per language: guides, screenshot marks and USSD texts together, so the
// help never leaves small chunks behind for the bundler to merge into other screens.
const loaders: Record<HelpLanguage, () => Promise<HelpData>> = {
  en: async () => (await import("./content/en/bundle.ts")).default,
  sw: async () => (await import("./content/sw/bundle.ts")).default,
};

const cache = new Map<HelpLanguage, Promise<HelpData>>();
const ready = new Map<HelpLanguage, HelpData>();

export function loadHelp(lang: HelpLanguage): Promise<HelpData> {
  let p = cache.get(lang);
  if (!p) {
    p = loaders[lang]().then((d) => {
      ready.set(lang, d);
      return d;
    });
    p.catch(() => cache.delete(lang));
    cache.set(lang, p);
  }
  return p;
}

/** The help for the app's current language; the other language's data while switching. */
export function useHelpData(): { data: HelpData | null; error: unknown } {
  const { language } = useLanguage();
  const lang = language as HelpLanguage;
  const [state, setState] = useState<{ data: HelpData | null; error: unknown }>(() => ({ data: ready.get(lang) ?? null, error: null }));
  useEffect(() => {
    let alive = true;
    loadHelp(lang).then(
      (data) => alive && setState({ data, error: null }),
      (error) => alive && setState((s) => ({ data: s.data, error })),
    );
    return () => {
      alive = false;
    };
  }, [lang]);
  const data = state.data && state.data.lang === lang ? state.data : (ready.get(lang) ?? state.data);
  return { data, error: state.error };
}

/** Values the guides fill in with {{name}}. */
export function useHelpValues(): HelpValues {
  const t = useT();
  return { ussd: t("common.brand.ussdCode") };
}

/** Screenshot files (hashed by Vite, cached by the service worker). */
const SHOT_URLS = import.meta.glob("./shots/*/*.webp", { query: "?url", import: "default", eager: true }) as Record<string, string>;

export function shotUrl(src: string): string | undefined {
  return SHOT_URLS[`./${src}`];
}

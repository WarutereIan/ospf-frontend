import { useSyncExternalStore } from "react";

/** Live result of a CSS media query (re-renders when it changes). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Phones: below the `md` breakpoint (768 px), as in DESIGN.md. */
export function useIsPhone(): boolean {
  return useMediaQuery("(max-width: 767.98px)");
}

/** Below `lg` (1024 px): phones and portrait tablets get the navigation drawer instead of the sidebar column. */
export function useIsCompact(): boolean {
  return useMediaQuery("(max-width: 1023.98px)");
}

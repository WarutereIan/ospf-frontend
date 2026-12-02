/** Deep links to a step or answer inside a guide. */

/** Id of a step or answer inside a guide, for links from search. */
export function sectionAnchor(guideId: string, section: { kind: "step" | "point"; index: number } | null): string | undefined {
  return section ? `${guideId}-${section.kind}-${section.index + 1}` : undefined;
}


/** Scroll a step or answer into view, focus it and highlight it briefly. */
export function focusSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  el.focus({ preventScroll: true });
  el.classList.add("is-target");
  window.setTimeout(() => el.classList.remove("is-target"), 2500);
}

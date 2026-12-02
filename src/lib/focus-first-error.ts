/**
 * After a failed submit, bring the first visible error into view and put focus
 * on its input (audit round 3: sheet errors were rendered off-screen, below the
 * sticky footer, so "Send" looked dead). Runs after React paints the errors.
 */
const CONTROL = "input:not([type=hidden]):not([disabled]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex='-1'])";

export function focusFirstError(root: HTMLElement | null | undefined, selector = "[data-slot=field-error], [data-first-error]"): void {
  if (!root) return;
  // Two frames: one for React to commit the error text, one for layout.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const error = root.querySelector<HTMLElement>(selector);
      if (!error) return;
      const field = error.closest<HTMLElement>("[data-slot=field], fieldset, [role=radiogroup]") ?? error.parentElement;
      const control = field?.querySelector<HTMLElement>(CONTROL) ?? null;
      const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      (field ?? error).scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
      if (control) control.focus({ preventScroll: true });
      else {
        if (!error.hasAttribute("tabindex")) error.setAttribute("tabindex", "-1");
        error.focus({ preventScroll: true });
      }
    }),
  );
}

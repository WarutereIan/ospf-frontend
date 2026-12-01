/**
 * Screen-reader announcements through one global live region (rendered by
 * <LiveAnnouncer /> in App). Use for results that have no visible focus change:
 * `announce(t("farmer.orders.accepted"))`, or `announce(msg, "assertive")` for errors.
 * Toasts are announced already; inline errors should use role="alert".
 */
type Politeness = "polite" | "assertive";
type Listener = (message: string, politeness: Politeness) => void;

const listeners = new Set<Listener>();

export function announce(message: string, politeness: Politeness = "polite") {
  listeners.forEach((fn) => fn(message, politeness));
}

export function subscribeAnnouncements(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

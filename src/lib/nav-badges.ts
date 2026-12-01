/**
 * Counts shown as badges on navigation items (e.g. the lead farmer's pending
 * approvals). Screens that already load the count publish it with
 * `setNavBadge(key, n)`; the bottom nav and sidebar read it with
 * `useNavBadge(key)` — no extra requests.
 */
import { useSyncExternalStore } from "react";

const counts = new Map<string, number>();
const listeners = new Set<() => void>();

export function setNavBadge(key: string, count: number | null | undefined) {
  const next = Math.max(0, Math.floor(Number(count) || 0));
  if ((counts.get(key) ?? 0) === next) return;
  counts.set(key, next);
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useNavBadge(key: string | undefined): number {
  return useSyncExternalStore(
    subscribe,
    () => (key ? (counts.get(key) ?? 0) : 0),
    () => 0,
  );
}

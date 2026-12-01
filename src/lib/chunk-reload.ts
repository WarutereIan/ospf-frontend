/**
 * Recovery from stale deploys: when a lazily loaded chunk (JS or CSS) is gone
 * after a new deploy, reload the page once to pick up the new index.html.
 */
const RELOAD_KEY = "ofsp.chunkReloadAt";
const RELOAD_WINDOW_MS = 30_000;

export function isChunkLoadError(error: unknown): boolean {
  const message =
    error instanceof Error ? `${error.name} ${error.message}` : typeof error === "string" ? error : "";
  return /Failed to fetch dynamically imported module|Unable to preload CSS|Importing a module script failed|error loading dynamically imported module|ChunkLoadError|Loading (CSS )?chunk [\w-]+ failed/i.test(
    message,
  );
}

/**
 * Reload the page unless we already did so in the last 30 s (no reload loops)
 * or the device is offline (a reload would not help). Returns true if reloading.
 */
export function reloadOnceForChunkError(): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return false;
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_KEY) || 0);
    if (Date.now() - last < RELOAD_WINDOW_MS) return false;
    window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

/** Vite fires `vite:preloadError` when a dynamic import's preload fails. */
export function installChunkErrorRecovery() {
  window.addEventListener("vite:preloadError", (event) => {
    if (reloadOnceForChunkError()) event.preventDefault();
  });
}

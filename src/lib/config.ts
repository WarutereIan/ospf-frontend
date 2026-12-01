/**
 * Single source of truth for the backend API location.
 *
 * VITE_API_BASE_URL must be set for production builds (vite.config.ts fails the
 * build otherwise). In development it falls back to the local backend.
 */

const rawBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();

/** Backend origin, without trailing slash (e.g. https://ofsp.jirani.store). */
export const API_BASE_URL: string = (
  rawBaseUrl || (import.meta.env.DEV ? "http://localhost:3000" : "")
).replace(/\/+$/, "");

/** API path prefix (must match backend API_PREFIX). */
export const API_PREFIX: string = (
  (import.meta.env.VITE_API_PREFIX as string | undefined) || "api/v1"
).replace(/^\/+|\/+$/g, "");

/**
 * Build a full URL for an API endpoint, e.g. apiUrl("/auth/login").
 * With an empty base URL the path stays relative (same-origin / dev proxy).
 */
export function apiUrl(endpoint: string): string {
  const path = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  return API_BASE_URL ? `${API_BASE_URL}/${API_PREFIX}${path}` : `/${API_PREFIX}${path}`;
}

/**
 * Support phone number shown under Help ("Call us"). Optional: when unset only
 * the USSD code is offered (no fake features).
 */
export const SUPPORT_PHONE: string = ((import.meta.env.VITE_SUPPORT_PHONE as string | undefined) ?? "").trim();

/** USSD code for feature phones (PRODUCT.md). */
export const USSD_CODE = "*789*3030#";

/** `tel:` URI for a number or USSD code (`#` must be encoded). */
export function telHref(value: string): string {
  return `tel:${value.replace(/\s+/g, "").replace(/#/g, "%23")}`;
}

/**
 * Hosts where Vercel Web Analytics is served (`/_vercel/insights/*` exists only
 * on the Vercel deployment). Elsewhere the script would 404, so it is not loaded.
 */
export const ANALYTICS_HOSTS: string[] = (
  (import.meta.env.VITE_ANALYTICS_HOSTS as string | undefined) ?? "ofspmarketplace.com,www.ofspmarketplace.com"
)
  .split(",")
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean);

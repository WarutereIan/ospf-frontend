/**
 * API Client Utility
 *
 * Centralized API client for making authenticated requests to the backend.
 * Uses HttpOnly cookies for secure token storage - tokens are automatically
 * sent with requests via `credentials: 'include'`.
 *
 * Errors are thrown as `ApiError` (a real Error subclass) carrying the HTTP
 * status, the server message and any validation details.
 *
 * Session handling:
 * - A 401 from a normal endpoint triggers ONE refresh (POST /auth/refresh) and
 *   ONE retry. Concurrent 401s share the same refresh promise.
 * - If the refresh is rejected (401/403) the session-expired handler registered
 *   by AuthContext is called so the app logs out cleanly.
 * - A 401 from an auth-action endpoint (login, change-password, reset-password,
 *   refresh, ...) is NOT a session expiry: the server message is surfaced.
 */

import { showError, formatApiError } from "./toast";
import { apiUrl } from "./config";

export { API_BASE_URL, API_PREFIX, apiUrl } from "./config";

/**
 * Configuration for API requests
 */
export interface ApiRequestOptions {
  /** Whether to show toast notifications for errors (default: true, false for GET) */
  showErrorToast?: boolean;
  /** Custom error message to show in toast (overrides API error message) */
  errorMessage?: string;
  /** AbortSignal for request cancellation / timeout */
  signal?: AbortSignal;
  /**
   * Don't call the session-expired handler if the session cannot be refreshed
   * (used for the startup /auth/me probe while logged out).
   */
  silentAuthFailure?: boolean;
}

/**
 * Error thrown by every api-client call.
 * `statusCode` is kept as an alias of `status` for older call sites.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly details?: unknown;
  readonly error?: string;
  /** Stable machine-readable reason from the server (`{ code }`), when it sends one. */
  readonly code?: string;

  constructor(message: string, status: number, options: { error?: string; details?: unknown; code?: string } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.error = options.error;
    this.details = options.details;
    this.code = options.code;
  }

  get statusCode(): number {
    return this.status;
  }
}

/** Raised when the session expired and could not be refreshed. */
export class SessionExpiredError extends ApiError {
  constructor(message = "Your session has expired. Please log in again.") {
    super(message, 401, { error: "Session expired" });
    this.name = "SessionExpiredError";
  }
}

/** Raised when the server could not be reached at all. */
export class NetworkError extends ApiError {
  constructor(message = "Unable to reach the server. Check your connection and try again.") {
    super(message, 0, { error: "Network error" });
    this.name = "NetworkError";
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** Best-effort human readable message for any thrown value. */
export function getErrorMessage(error: unknown, fallback = "Something went wrong"): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return fallback;
}

export interface ApiResponse<T> {
  success?: boolean;
  data: T;
  statusCode?: number;
  timestamp?: string;
  message?: string;
  error?: string;
}

/**
 * Auth endpoints whose 401 means "bad credentials / code", not "session expired".
 * They never trigger a refresh or a logout.
 */
const AUTH_ACTION_ENDPOINTS = [
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
  "/auth/logout",
  "/auth/change-password",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/verify-otp",
  "/users/me/send-otp", // carries the current password
];

function stripQuery(endpoint: string): string {
  const idx = endpoint.indexOf("?");
  return idx === -1 ? endpoint : endpoint.slice(0, idx);
}

export function isAuthActionEndpoint(endpoint: string): boolean {
  const path = stripQuery(endpoint);
  return AUTH_ACTION_ENDPOINTS.some((p) => path === p || path.startsWith(`${p}/`));
}

// ==================== Session state ====================

/** In-memory flag set once the refresh token was rejected; cleared on login. */
let sessionInvalidated = false;
let refreshPromise: Promise<boolean> | null = null;
let sessionExpiredHandler: (() => void) | null = null;

/**
 * Register the callback invoked when the session expired and could not be
 * refreshed (AuthContext uses it to clear the user and go to /login).
 */
export function setSessionExpiredHandler(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

function notifySessionExpired(): void {
  sessionInvalidated = true;
  clearLocalAuth();
  if (sessionExpiredHandler) {
    sessionExpiredHandler();
  } else if (typeof window !== "undefined" && window.location.pathname !== "/login") {
    window.location.assign("/login");
  }
}

/** Reset session invalidation flag (after a successful login / session restore). */
export function resetSessionInvalidation(): void {
  sessionInvalidated = false;
  refreshPromise = null;
  try {
    // Legacy flag from older builds
    sessionStorage.removeItem("session_invalidated");
  } catch {
    /* storage unavailable */
  }
}

/** Clear local user data (cookies are HttpOnly, cleared by backend on logout). */
export function clearLocalAuth(): void {
  try {
    localStorage.removeItem("ofsp_user");
  } catch {
    /* storage unavailable */
  }
}

/** Store minimal user info in localStorage (display only, not auth). */
export function storeLocalUser(user: object): void {
  try {
    localStorage.setItem("ofsp_user", JSON.stringify(user));
  } catch (error) {
    console.error("Error storing user info:", error);
  }
}

/** Get locally stored user info. */
export function getLocalUser(): Record<string, unknown> | null {
  try {
    const userData = localStorage.getItem("ofsp_user");
    if (userData) return JSON.parse(userData);
  } catch (error) {
    console.error("Error reading user info:", error);
  }
  return null;
}

/**
 * Refresh the access token using the refresh-token cookie.
 * Concurrent callers share one in-flight refresh.
 * Resolves true on success, false when the refresh token was rejected.
 * Throws NetworkError / ApiError for transient failures (network, 429, 5xx).
 */
export function refreshAccessToken(): Promise<boolean> {
  if (sessionInvalidated) return Promise.resolve(false);
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    let response: Response;
    try {
      // No body, so no Content-Type: a "simple" cross-origin request needs no CORS preflight.
      response = await fetch(apiUrl("/auth/refresh"), {
        method: "POST",
        credentials: "include",
      });
    } catch {
      throw new NetworkError();
    }
    if (response.ok) return true;
    if (response.status === 401 || response.status === 403) return false;
    throw new ApiError(
      response.status === 429 ? "Too many requests, try again later." : "Could not refresh session",
      response.status,
    );
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

// ==================== Rate limiting ====================

const rateLimitBlocks = new Map<string, number>();
const endpointRetryCounts = new Map<string, number>();

function isRateLimited(endpoint: string): boolean {
  const blockUntil = rateLimitBlocks.get(endpoint);
  if (blockUntil && Date.now() < blockUntil) return true;
  if (blockUntil) rateLimitBlocks.delete(endpoint);
  return false;
}

function blockEndpoint(endpoint: string, retryCount: number): void {
  // Exponential backoff: 1s, 2s, 4s, 8s, max 30s
  const backoffMs = Math.min(1000 * Math.pow(2, retryCount), 30000);
  rateLimitBlocks.set(endpoint, Date.now() + backoffMs);
}

// ==================== Core request ====================

async function parseBody(response: Response): Promise<any> {
  try {
    const text = await response.text();
    return text ? JSON.parse(text) : {};
  } catch {
    return {};
  }
}

function errorFromBody(status: number, body: any): ApiError {
  const rawMessage = body?.message ?? body?.error;
  const message = Array.isArray(rawMessage)
    ? rawMessage.join(", ")
    : typeof rawMessage === "string" && rawMessage
      ? rawMessage
      : status >= 500
        ? "Server error. Please try again later."
        : "An error occurred";
  return new ApiError(message, status, {
    error: typeof body?.error === "string" ? body.error : undefined,
    details: body?.details ?? body?.errors ?? (Array.isArray(rawMessage) ? rawMessage : undefined),
    code: typeof body?.code === "string" ? body.code : typeof body?.errorCode === "string" ? body.errorCode : undefined,
  });
}

async function doFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new NetworkError();
  }
}

/**
 * Make an authenticated API request.
 */
async function apiRequest<T>(
  endpoint: string,
  options: Omit<RequestInit, "body"> & { body?: unknown; apiOptions?: ApiRequestOptions } = {},
): Promise<ApiResponse<T>> {
  const { apiOptions = {}, body: rawBody, ...fetchOptions } = options;
  const { showErrorToast = true, errorMessage, signal, silentAuthFailure = false } = apiOptions;
  const method = fetchOptions.method ?? "GET";
  const url = apiUrl(endpoint);
  const authAction = isAuthActionEndpoint(endpoint);
  const isAuthEndpoint = endpoint.startsWith("/auth/");

  // Session known to be dead: don't hammer the API (auth endpoints still allowed).
  if (sessionInvalidated && !isAuthEndpoint && endpoint !== "/notifications/push/public-key") {
    throw new SessionExpiredError();
  }

  if (isRateLimited(endpoint)) {
    throw new ApiError("Too many requests, try again later.", 429, { error: "Rate limit exceeded" });
  }

  const isFormData = rawBody instanceof FormData;
  // Content-Type only when there is a JSON body: a GET (or body-less POST) with
  // cookies only is a "simple" cross-origin request, so the browser skips the
  // CORS OPTIONS preflight — one round trip less per call on slow networks.
  const headers: HeadersInit = {
    ...(isFormData || rawBody === undefined ? {} : { "Content-Type": "application/json" }),
    ...fetchOptions.headers,
  };
  const body: BodyInit | undefined =
    rawBody === undefined ? undefined : isFormData ? (rawBody as FormData) : JSON.stringify(rawBody);

  const init: RequestInit = {
    ...fetchOptions,
    method,
    body,
    headers,
    credentials: "include",
    ...(signal ? { signal } : {}),
  };

  let response = await doFetch(url, init);

  // 401 from a normal endpoint (incl. /auth/me): refresh once, retry once.
  if (response.status === 401 && !authAction) {
    let refreshed = false;
    try {
      refreshed = await refreshAccessToken();
    } catch (err) {
      // Transient refresh failure (network / 429 / 5xx): don't log out.
      if (showErrorToast) showError(getErrorMessage(err));
      throw err;
    }

    if (refreshed) {
      response = await doFetch(url, init);
    }

    if (!refreshed || response.status === 401) {
      if (silentAuthFailure) {
        sessionInvalidated = true;
        throw new SessionExpiredError();
      }
      if (!sessionInvalidated) {
        showError("Session expired", "Please log in again");
        notifySessionExpired();
      }
      throw new SessionExpiredError();
    }
  }

  if (response.status === 429) {
    const retryCount = endpointRetryCounts.get(endpoint) ?? 0;
    endpointRetryCounts.set(endpoint, retryCount + 1);
    blockEndpoint(endpoint, retryCount);
    if (showErrorToast && retryCount === 0) {
      showError("Too many requests", "Please wait a moment and try again");
    }
    throw new ApiError("Too many requests, try again later.", 429, { error: "Rate limit exceeded" });
  }

  if (response.ok) endpointRetryCounts.delete(endpoint);

  const data = await parseBody(response);

  if (!response.ok) {
    const error = errorFromBody(response.status, data);
    if (!(response.status === 401 && endpoint === "/auth/me")) {
      console.error(`[api-client] ${method} ${url} ${response.status}: ${error.message}`);
    }
    if (showErrorToast) {
      showError(
        errorMessage || formatApiError(error),
        response.status >= 500 ? "Server error. Please try again later." : undefined,
      );
    }
    throw error;
  }

  return data as ApiResponse<T>;
}

function unwrap<T>(response: ApiResponse<T>): T {
  // Backend wraps payloads as { success, data }. Fall back to the raw body.
  if (response && typeof response === "object" && "data" in response) {
    return response.data;
  }
  return response as unknown as T;
}

/**
 * GET request.
 * GET requests don't show error toasts by default - callers render an error state.
 */
export async function apiGet<T>(
  endpoint: string,
  params?: Record<string, any>,
  options?: ApiRequestOptions,
): Promise<T> {
  let url = endpoint;
  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        searchParams.append(key, String(value));
      }
    });
    const queryString = searchParams.toString();
    if (queryString) url += `${url.includes("?") ? "&" : "?"}${queryString}`;
  }

  const response = await apiRequest<T>(url, {
    method: "GET",
    apiOptions: { showErrorToast: false, ...options },
  });
  return unwrap(response);
}

/** POST request */
export async function apiPost<T>(endpoint: string, body?: any, options?: ApiRequestOptions): Promise<T> {
  return unwrap(await apiRequest<T>(endpoint, { method: "POST", body, apiOptions: options }));
}

/** POST request with FormData (browser sets the multipart boundary). */
export async function apiPostFormData<T>(
  endpoint: string,
  formData: FormData,
  options?: ApiRequestOptions,
): Promise<T> {
  return unwrap(await apiRequest<T>(endpoint, { method: "POST", body: formData, apiOptions: options }));
}

/** PUT request */
export async function apiPut<T>(endpoint: string, body?: any, options?: ApiRequestOptions): Promise<T> {
  return unwrap(await apiRequest<T>(endpoint, { method: "PUT", body, apiOptions: options }));
}

/** PATCH request */
export async function apiPatch<T>(endpoint: string, body?: any, options?: ApiRequestOptions): Promise<T> {
  return unwrap(await apiRequest<T>(endpoint, { method: "PATCH", body, apiOptions: options }));
}

/** DELETE request */
export async function apiDelete<T>(endpoint: string, options?: ApiRequestOptions): Promise<T> {
  return unwrap(await apiRequest<T>(endpoint, { method: "DELETE", apiOptions: options }));
}

/**
 * Services that return `{ data, error }` for mutations: throw when `error` is set
 * so contexts/pages don't report success for a failed request.
 */
export function ensureOk<R>(result: R): R {
  if (result && typeof result === "object" && "error" in result) {
    const err = (result as { error?: unknown }).error;
    if (err) throw new Error(typeof err === "string" ? err : "Request failed");
  }
  return result;
}

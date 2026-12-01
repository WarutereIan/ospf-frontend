/**
 * Auth Service
 * 
 * Handles all authentication-related API calls using HttpOnly cookies.
 * Tokens are stored in secure HttpOnly cookies by the backend - the frontend
 * only stores minimal user info for display purposes.
 * 
 * Backend API endpoints:
 * - POST /api/v1/auth/register - Register a new user
 * - POST /api/v1/auth/login - Login user (sets HttpOnly cookies)
 * - POST /api/v1/auth/refresh - Refresh access token (reads/writes cookies)
 * - POST /api/v1/auth/logout - Logout user (clears cookies)
 * - GET /api/v1/auth/me - Get current user from cookie
 */

import {
  apiPost,
  apiGet,
  storeLocalUser,
  clearLocalAuth,
  resetSessionInvalidation,
  refreshAccessToken,
  getErrorMessage,
  isApiError,
} from "@/lib/api-client";
import type { UserRole } from "@/contexts/AuthContext";

/**
 * Backend LoginDto shape (POST /auth/login).
 * Can use either email or phone for login.
 */
export interface LoginRequest {
  email?: string;
  phone?: string;
  password: string;
}

/**
 * Backend RegisterDto shape (POST /auth/register).
 */
export interface RegisterRequest {
  email: string;
  phone: string;
  password: string;
  /** Only FARMER and BUYER can self-register (backend rejects other roles). */
  role: 'FARMER' | 'BUYER';
  profile: {
    firstName: string;
    lastName: string;
    county: string;
    ward?: string;
    subCounty?: string;
  };
}

export interface AuthResponse {
  user: {
    id: string;
    email: string;
    phone: string;
    role: string;
    status: string;
    profile?: {
      firstName: string;
      lastName: string;
      county?: string;
      ward?: string;
      subCounty?: string;
    };
  };
  // Tokens are now set as HttpOnly cookies, but backend still returns them for backwards compatibility
  accessToken?: string;
  refreshToken?: string;
}

/**
 * Map backend role (UPPER_CASE) to frontend role (lowercase)
 */
export function mapUserRole(backendRole: string): UserRole {
  // Unknown roles must never be treated as farmer: they get the "unknown" role,
  // which no route allows, and the app sends them to /unauthorized.
  const roleMap: Record<string, UserRole> = {
    FARMER: 'farmer',
    LEAD_FARMER: 'lead_farmer',
    BUYER: 'buyer',
    EXTENSION_OFFICER: 'officer',
    STAFF: 'staff',
    AGGREGATION_MANAGER: 'aggregation_manager',
    INPUT_PROVIDER: 'input_provider',
    TRANSPORT_PROVIDER: 'transport_provider',
    ADMIN: 'admin', // Same screens as staff, plus admin-only powers (built on top)
  };
  return roleMap[String(backendRole || '').toUpperCase()] ?? 'unknown';
}

/** 'en' | 'sw' from the API (any case), else null. Older backends omit the field. */
function normalizeLanguage(value: unknown): 'en' | 'sw' | null {
  const v = typeof value === 'string' ? value.toLowerCase() : '';
  return v === 'en' || v === 'sw' ? v : null;
}

/**
 * Transform backend user to frontend user format
 */
export function transformUser(backendUser: any): {
  id: string;
  name: string;
  phone: string;
  role: UserRole;
  email?: string;
  location?: string;
  subCounty?: string;
  createdAt?: string;
  lastLogin?: string;
  preferredLanguage?: 'en' | 'sw' | null;
  effectiveLanguage?: 'en' | 'sw';
} {
  return {
    id: backendUser.id,
    name: backendUser.profile
      ? `${backendUser.profile.firstName} ${backendUser.profile.lastName}`
      : backendUser.email,
    phone: backendUser.phone,
    role: mapUserRole(backendUser.role),
    email: backendUser.email,
    location: backendUser.profile?.county,
    subCounty: backendUser.profile?.subCounty,
    createdAt: backendUser.createdAt,
    lastLogin: backendUser.lastLogin,
    preferredLanguage: normalizeLanguage(backendUser.preferredLanguage),
    effectiveLanguage: normalizeLanguage(backendUser.effectiveLanguage) ?? undefined,
  };
}

/** User-facing message for an auth failure (rate limits get a friendly text). */
function authErrorMessage(error: unknown, fallback: string): string {
  if (isApiError(error) && error.status === 429) {
    return 'Too many requests, try again later.';
  }
  return getErrorMessage(error, fallback);
}

/** Shared result shape for auth actions. */
export interface AuthActionResult {
  success: boolean;
  message?: string;
  error?: string;
}

/**
 * Login user - backend sets HttpOnly cookies
 */
export async function login(
  identifier: string,
  password: string
): Promise<{ success: boolean; user?: ReturnType<typeof transformUser>; error?: string; status?: number }> {
  try {
    const trimmed = identifier.trim();
    const body: Record<string, string> = { password };
    if (trimmed.includes("@")) {
      body.email = trimmed;
    } else {
      body.phone = trimmed.replace(/\s+/g, "").replace(/-/g, "");
    }

    const data = await apiPost<AuthResponse>('/auth/login', body, { showErrorToast: false });
    const user = transformUser(data.user);
    // Store only user info locally (tokens are in HttpOnly cookies)
    storeLocalUser(user);
    resetSessionInvalidation();
    return { success: true, user };
  } catch (error) {
    return {
      success: false,
      error: authErrorMessage(error, 'Invalid phone number or password'),
      // HTTP status (0 = network) so the sign-in screen can show its own translated message.
      status: isApiError(error) ? error.status : undefined,
    };
  }
}

/**
 * Register new user - backend sets HttpOnly cookies
 */
export async function register(
  registerData: RegisterRequest
): Promise<{ success: boolean; user?: ReturnType<typeof transformUser>; error?: string }> {
  try {
    const data = await apiPost<AuthResponse>('/auth/register', registerData, { showErrorToast: false });
    const user = transformUser(data.user);
    storeLocalUser(user);
    resetSessionInvalidation();
    return { success: true, user };
  } catch (error) {
    return { success: false, error: authErrorMessage(error, 'Registration failed') };
  }
}

/**
 * Get current authenticated user from cookie.
 * Called on startup whether or not a cached user exists, so a valid cookie
 * session is restored. An expired access token is refreshed once; a missing
 * session resolves quietly to { success: false } (no toast, no redirect).
 */
export async function getCurrentUser(
  signal?: AbortSignal
): Promise<{ success: boolean; user?: ReturnType<typeof transformUser>; error?: string; status?: number }> {
  try {
    const backendUser = await apiGet<any>('/auth/me', undefined, {
      showErrorToast: false,
      silentAuthFailure: true,
      signal,
    });
    if (!backendUser) {
      return { success: false, error: 'Not authenticated' };
    }

    const user = transformUser(backendUser);
    storeLocalUser(user);
    resetSessionInvalidation();
    return { success: true, user };
  } catch (error) {
    const status = isApiError(error) ? error.status : undefined;
    const aborted = error instanceof DOMException && error.name === 'AbortError';
    if (status !== 401 && status !== 429 && !aborted) {
      console.warn('Session check failed:', getErrorMessage(error));
    }
    return {
      success: false,
      status,
      error: aborted ? 'Request timed out' : getErrorMessage(error, 'Not authenticated'),
    };
  }
}

/**
 * Refresh access token - backend reads refresh_token cookie and sets new cookies.
 * Shares the api-client's single in-flight refresh.
 */
export async function refreshToken(): Promise<{ success: boolean; error?: string }> {
  try {
    const ok = await refreshAccessToken();
    if (!ok) clearLocalAuth();
    return ok ? { success: true } : { success: false, error: 'Token refresh failed' };
  } catch (error) {
    return { success: false, error: getErrorMessage(error, 'Token refresh failed') };
  }
}

// ==================== Password reset (two-step) ====================
// Request bodies for the password-reset flow are built ONLY here so field
// names can be reconciled with the backend in one place.

function buildForgotPasswordBody(identifier: string) {
  return { identifier: identifier.trim() };
}

function buildResetPasswordBody(identifier: string, code: string, newPassword: string) {
  // code: the 6-digit code sent by SMS/email; newPassword: 8-72 characters
  return { identifier: identifier.trim(), code: code.replace(/\s+/g, ''), newPassword };
}

/**
 * Step 1: request a reset code (sent by SMS/email).
 * The backend always answers 200 with a generic message (no account enumeration).
 */
export async function forgotPassword(identifier: string): Promise<AuthActionResult> {
  try {
    const data = await apiPost<{ message?: string } | null>(
      '/auth/forgot-password',
      buildForgotPasswordBody(identifier),
      { showErrorToast: false },
    );
    return {
      success: true,
      message:
        data?.message ||
        'If an account exists for these details, a reset code has been sent.',
    };
  } catch (error) {
    return { success: false, error: authErrorMessage(error, 'Failed to request a reset code') };
  }
}

/**
 * Step 2: reset the password with the code received.
 */
export async function resetPassword(
  identifier: string,
  code: string,
  newPassword: string
): Promise<AuthActionResult> {
  try {
    const data = await apiPost<{ message?: string } | null>(
      '/auth/reset-password',
      buildResetPasswordBody(identifier, code, newPassword),
      { showErrorToast: false },
    );
    return { success: true, message: data?.message || 'Password reset successfully' };
  } catch (error) {
    return { success: false, error: authErrorMessage(error, 'Failed to reset password') };
  }
}

/**
 * Change password for the currently logged-in user.
 * A wrong current password is reported by the backend (400 "Current password is
 * incorrect"); it is never treated as a session expiry.
 */
export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<AuthActionResult> {
  try {
    await apiPost('/auth/change-password', { currentPassword, newPassword }, { showErrorToast: false });
    return { success: true };
  } catch (error) {
    let message = authErrorMessage(error, 'Failed to change password');
    // Older backends answered 401 for a wrong current password.
    if (isApiError(error) && error.status === 401 && /invalid|incorrect|wrong/i.test(message)) {
      message = 'Current password is incorrect';
    }
    return { success: false, error: message };
  }
}

/**
 * Logout user - backend clears HttpOnly cookies.
 */
export async function logout(): Promise<{ success: boolean }> {
  try {
    await apiPost('/auth/logout', undefined, { showErrorToast: false });
  } catch (error) {
    // Ignore errors - we'll clear local data anyway
    console.warn('Logout request failed:', getErrorMessage(error));
  } finally {
    clearLocalAuth();
  }
  return { success: true };
}

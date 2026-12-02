import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import {
  login as apiLogin,
  logout as apiLogout,
  getCurrentUser,
} from "@/services/authService";
import { unsubscribeCurrentDevice } from "@/services/pushNotificationService";
import { storeLocalUser, clearLocalAuth, getLocalUser, setSessionExpiredHandler } from "@/lib/api-client";

export type UserRole =
  | "farmer"
  | "lead_farmer"
  | "buyer"
  | "officer"
  | "extension_officer"
  | "county_officer"  // Backend EXTENSION_OFFICER; used by user API and staff UI
  | "staff"
  | "admin" // Backend ADMIN: everything staff can do, plus admin-only powers
  | "aggregation_manager"
  | "input_provider"
  | "transport_provider"
  | "unknown"; // Backend role the frontend doesn't recognise: no route allows it

export interface User {
  id: string;
  name: string;
  phone: string;
  role: UserRole;
  email?: string;
  location?: string;
  subCounty?: string;
  createdAt?: string;
  lastLogin?: string;
  /** Language the user chose (null = not chosen yet). UX_API_CONTRACT §1. */
  preferredLanguage?: "en" | "sw" | null;
  /** Server-computed language: preferredLanguage, else "sw" for farmers, else "en". */
  effectiveLanguage?: "en" | "sw";
}

interface AuthContextType {
  // Auth State
  isAuthenticated: boolean;
  user: User | null;
  isLoading: boolean;

  // Auth Methods
  login: (identifier: string, password: string) => Promise<{ success: boolean; error?: string; role?: UserRole; status?: number }>;
  logout: () => Promise<void>;
  
  // User Methods
  updateUser: (updates: Partial<User>) => void;
  
  // Convenience getters
  role: UserRole | null;
  userId: string | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const SESSION_VERIFY_TIMEOUT_MS = 10_000;

// Session restore lock: StrictMode mounts effects twice, share one /auth/me call.
let sessionRestorePromise: Promise<RestoreResult> | null = null;

interface RestoreResult {
  user: User | null;
  /** True when the server could not be reached and the cached user was kept. */
  unverified: boolean;
}

/** The user cached by the last successful sign-in / session check (same shape as User). */
function cachedUser(): User | null {
  const local = getLocalUser() as Partial<User> | null;
  return local && typeof local.id === "string" && typeof local.role === "string" ? (local as User) : null;
}

/**
 * Ask the backend who is signed in. Only a real 401/403 (after the api-client's
 * refresh attempt failed) signs the user out. Network errors, timeouts, 429 and
 * 5xx keep the cached user signed in (field users on 2G must not be thrown to
 * /login by a bad connection); the session is re-checked when back online.
 */
async function verifySession(): Promise<RestoreResult> {
  // Nobody signed in on this device (no cached user, storage works): skip the
  // /auth/me + /auth/refresh probe — on 2G that is four round trips before the
  // login page settles. Every sign-in stores the user, so a live session
  // always has one; if the cache was wiped, signing in again restores it.
  if (!cachedUser() && storageWorks()) return { user: null, unverified: false };
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), SESSION_VERIFY_TIMEOUT_MS);
  try {
    // Always ask the backend: the HttpOnly cookie may hold a valid session even
    // when localStorage has no cached user (new tab, cleared storage, ...).
    const result = await getCurrentUser(controller.signal);
    if (result.success && result.user) return { user: result.user as User, unverified: false };
    if (result.status === 401 || result.status === 403) {
      clearLocalAuth();
      return { user: null, unverified: false };
    }
    const cached = cachedUser();
    return { user: cached, unverified: !!cached };
  } catch {
    const cached = cachedUser();
    return { user: cached, unverified: !!cached };
  } finally {
    clearTimeout(timeoutId);
  }
}

function storageWorks(): boolean {
  try {
    const key = "ofsp.storage-check";
    localStorage.setItem(key, "1");
    localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

function restoreSessionOnce(): Promise<RestoreResult> {
  if (!sessionRestorePromise) {
    sessionRestorePromise = verifySession().finally(() => {
      // Allow a later re-check (e.g. after logout + login in the same tab)
      setTimeout(() => {
        sessionRestorePromise = null;
      }, 0);
    });
  }
  return sessionRestorePromise;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [unverified, setUnverified] = useState(false);

  // Restore session on mount by verifying the cookie with /auth/me.
  useEffect(() => {
    let cancelled = false;
    restoreSessionOnce().then((restored) => {
      if (cancelled) return;
      setUser(restored.user);
      setUnverified(restored.unverified);
      setIsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Kept signed in from the cache because the server was unreachable: re-check
  // when the connection comes back (and every minute meanwhile).
  useEffect(() => {
    if (!unverified) return;
    let cancelled = false;
    const recheck = () => {
      if (!navigator.onLine) return;
      restoreSessionOnce().then((restored) => {
        if (cancelled || restored.unverified) return;
        setUser(restored.user);
        setUnverified(false);
      });
    };
    window.addEventListener("online", recheck);
    const id = window.setInterval(recheck, 60_000);
    return () => {
      cancelled = true;
      window.removeEventListener("online", recheck);
      window.clearInterval(id);
    };
  }, [unverified]);

  // When the api-client can't refresh an expired session, drop the user:
  // Layout then redirects to /login and per-user providers unmount.
  useEffect(() => {
    setSessionExpiredHandler(() => {
      clearLocalAuth();
      setUser(null);
    });
    return () => setSessionExpiredHandler(null);
  }, []);

  const login = useCallback(async (identifier: string, password: string): Promise<{ success: boolean; error?: string; role?: UserRole; status?: number }> => {
    const result = await apiLogin(identifier, password);
    if (result.success && result.user) {
      setUser(result.user as User);
      setUnverified(false);
      return { success: true, role: result.user.role };
    }
    return { success: false, error: result.error || "Invalid credentials", status: result.status };
  }, []);

  const logout = useCallback(async () => {
    try {
      // Remove this device's push subscription while the session is still valid.
      await unsubscribeCurrentDevice();
      await apiLogout();
    } catch (error) {
      console.warn("Logout error:", error);
    } finally {
      clearLocalAuth();
      setUser(null);
      setUnverified(false);
    }
  }, []);

  const updateUser = useCallback((updates: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updatedUser = { ...prev, ...updates };
      storeLocalUser(updatedUser);
      return updatedUser;
    });
  }, []);

  const value: AuthContextType = {
    isAuthenticated: !!user,
    user,
    isLoading,
    login,
    logout,
    updateUser,
    role: user?.role || null,
    userId: user?.id || null,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}


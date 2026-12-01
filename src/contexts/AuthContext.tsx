import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import {
  login as apiLogin,
  logout as apiLogout,
  getCurrentUser,
} from "@/services/authService";
import { unsubscribeCurrentDevice } from "@/services/pushNotificationService";
import { storeLocalUser, clearLocalAuth, setSessionExpiredHandler } from "@/lib/api-client";

export type UserRole =
  | "farmer"
  | "lead_farmer"
  | "buyer"
  | "officer"
  | "extension_officer"
  | "county_officer"  // Backend EXTENSION_OFFICER; used by user API and staff UI
  | "staff"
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
}

interface AuthContextType {
  // Auth State
  isAuthenticated: boolean;
  user: User | null;
  isLoading: boolean;

  // Auth Methods
  login: (identifier: string, password: string) => Promise<{ success: boolean; error?: string; role?: UserRole }>;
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
let sessionRestorePromise: Promise<User | null> | null = null;

function restoreSessionOnce(): Promise<User | null> {
  if (!sessionRestorePromise) {
    sessionRestorePromise = (async () => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), SESSION_VERIFY_TIMEOUT_MS);
      try {
        // Always ask the backend: the HttpOnly cookie may hold a valid session even
        // when localStorage has no cached user (new tab, cleared storage, ...).
        const result = await getCurrentUser(controller.signal);
        if (result.success && result.user) return result.user as User;
        clearLocalAuth();
        return null;
      } catch {
        clearLocalAuth();
        return null;
      } finally {
        clearTimeout(timeoutId);
      }
    })().finally(() => {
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

  // Restore session on mount by verifying the cookie with /auth/me.
  useEffect(() => {
    let cancelled = false;
    restoreSessionOnce().then((restored) => {
      if (cancelled) return;
      setUser(restored);
      setIsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // When the api-client can't refresh an expired session, drop the user:
  // Layout then redirects to /login and per-user providers unmount.
  useEffect(() => {
    setSessionExpiredHandler(() => {
      clearLocalAuth();
      setUser(null);
    });
    return () => setSessionExpiredHandler(null);
  }, []);

  const login = useCallback(async (identifier: string, password: string): Promise<{ success: boolean; error?: string; role?: UserRole }> => {
    const result = await apiLogin(identifier, password);
    if (result.success && result.user) {
      setUser(result.user as User);
      return { success: true, role: result.user.role };
    }
    return { success: false, error: result.error || "Invalid credentials" };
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


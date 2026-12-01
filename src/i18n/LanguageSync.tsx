import { useEffect, useRef } from "react";
import { useAuth, type UserRole } from "@/contexts/AuthContext";
import { updateMyPreferredLanguage } from "@/services/userService";
import { useI18nInternal } from "./context";
import type { Language } from "./core";

/** Contract §1: farmers and lead farmers default to Kiswahili, everyone else to English. */
function defaultLanguageForRole(role: UserRole | undefined): Language {
  return role === "farmer" || role === "lead_farmer" ? "sw" : "en";
}

/**
 * Keeps the app language and the signed-in user's `preferredLanguage` in step
 * (UX_API_CONTRACT §1). Render once inside AuthProvider; renders nothing.
 *
 * After sign-in: the server value wins if set; otherwise a choice made on this
 * device is pushed to the server; otherwise the role default is used.
 * Saving is best effort: a backend that rejects the field (400) changes nothing
 * for the user, the choice stays stored locally.
 */
export function LanguageSync() {
  const { user, updateUser } = useAuth();
  const { setLanguage, explicitLanguage, registerRemoteSaver } = useI18nInternal();
  const reconciledFor = useRef<string | null>(null);
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId) {
      registerRemoteSaver(null);
      return;
    }
    registerRemoteSaver(async (lang) => {
      try {
        await updateMyPreferredLanguage(lang);
        updateUser({ preferredLanguage: lang, effectiveLanguage: lang });
      } catch (error) {
        if (import.meta.env.DEV) console.info("[i18n] Could not save preferredLanguage (kept locally):", error);
      }
    });
    return () => registerRemoteSaver(null);
  }, [userId, registerRemoteSaver, updateUser]);

  useEffect(() => {
    if (!user) {
      reconciledFor.current = null;
      return;
    }
    if (reconciledFor.current === user.id) return;
    reconciledFor.current = user.id;

    if (user.preferredLanguage) {
      setLanguage(user.preferredLanguage, "server");
    } else if (explicitLanguage) {
      updateMyPreferredLanguage(explicitLanguage)
        .then(() => updateUser({ preferredLanguage: explicitLanguage, effectiveLanguage: explicitLanguage }))
        .catch(() => {
          /* backend not ready yet: keep the local choice */
        });
    } else {
      setLanguage(user.effectiveLanguage ?? defaultLanguageForRole(user.role), "default");
    }
  }, [user, explicitLanguage, setLanguage, updateUser]);

  return null;
}

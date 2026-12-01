import { useState } from "react";
import { IconBell, IconX } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { showError, showSuccess } from "@/lib/toast";
import { FIRST_ACTION_KEY } from "./farmer-utils";
import "@/i18n/ns/farmer";

/** Same key as the global prompt, so dismissing either hides both. */
const DISMISSED_KEY = "push_notification_prompt_dismissed";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: the card simply shows again next time */
  }
}

/**
 * Farmers get the push-notification offer as a small dismissible card on Home,
 * only after their first successful action — never as an overlay on content.
 */
export function FarmerPushCard() {
  const [eligible] = useState(
    () => read(DISMISSED_KEY) !== "true" && read(FIRST_ACTION_KEY) === "1" && typeof Notification !== "undefined" && Notification.permission === "default",
  );
  // The push hook makes requests: only mount it when the card may show.
  return eligible ? <PushCard /> : null;
}

function PushCard() {
  const t = useT();
  const { isSupported, permission, isSubscribed, isLoading, requestPermission, subscribe } = usePushNotifications();
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);

  if (hidden || !isSupported || isSubscribed || permission !== "default") return null;

  const dismiss = () => {
    write(DISMISSED_KEY, "true");
    setHidden(true);
  };

  const enable = async () => {
    setBusy(true);
    try {
      const result = await requestPermission();
      if (result !== "granted") {
        showError(t("farmer.push.denied"));
        dismiss();
        return;
      }
      await subscribe();
      showSuccess(t("farmer.push.enabled"));
      dismiss();
    } catch {
      showError(t("farmer.push.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="farmer-push-title" className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
      <IconBell aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <h2 id="farmer-push-title" className="text-base font-semibold">
          {t("farmer.push.title")}
        </h2>
        <p className="text-base text-muted-foreground">{t("farmer.push.body")}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={enable} disabled={busy || isLoading}>
            {t("farmer.push.enable")}
          </Button>
          <Button variant="ghost" onClick={dismiss}>
            {t("farmer.push.notNow")}
          </Button>
        </div>
      </div>
      <Button variant="ghost" size="icon" aria-label={t("common.actions.close")} onClick={dismiss} className="-mt-2 -mr-2">
        <IconX aria-hidden="true" />
      </Button>
    </section>
  );
}

/**
 * Phone notifications (web push) for the profile page, every role. Real subscribe/unsubscribe
 * through `usePushNotifications` (/notifications/push/*). States in plain words: not possible in
 * this browser, blocked in the browser settings, on, or off.
 */
import { useState } from "react";
import { IconBell, IconBellOff } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { useT } from "@/i18n";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";

export function PushNotificationSettings() {
  const t = useT();
  const { isSupported, permission, isSubscribed, isLoading, requestPermission, subscribe, unsubscribe } = usePushNotifications();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enable = async () => {
    setBusy(true);
    setError(null);
    try {
      const granted = await requestPermission();
      if (granted !== "granted") {
        setError(t("auth.profile.pushDenied"));
        return;
      }
      await subscribe();
      showSuccess(t("auth.profile.pushOn"));
      announce(t("auth.profile.pushOn"));
    } catch {
      setError(t("auth.profile.pushFailed"));
    } finally {
      setBusy(false);
    }
  };
  const disable = async () => {
    setBusy(true);
    setError(null);
    try {
      await unsubscribe();
      showSuccess(t("auth.profile.pushOff"));
      announce(t("auth.profile.pushOff"));
    } catch {
      setError(t("auth.profile.pushFailed"));
    } finally {
      setBusy(false);
    }
  };

  if (!isSupported) return <p className="text-base text-muted-foreground">{t("auth.profile.pushUnsupported")}</p>;

  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-center gap-2 text-base font-semibold">
        {isSubscribed ? (
          <IconBell aria-hidden="true" className="size-5 shrink-0 text-success" />
        ) : (
          <IconBellOff aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
        )}
        {isSubscribed ? t("auth.profile.pushStateOn") : permission === "denied" ? t("auth.profile.pushStateBlocked") : t("auth.profile.pushStateOff")}
      </p>
      {permission === "denied" && !isSubscribed && (
        <p className="rounded-lg bg-warning-tint p-3 text-base text-warning-ink">{t("auth.profile.pushBlockedHelp")}</p>
      )}
      <div role="alert" aria-live="assertive">
        {error && <p className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">{error}</p>}
      </div>
      {isSubscribed ? (
        <Button variant="outline" className="w-full md:w-auto md:self-start" disabled={busy || isLoading} onClick={disable}>
          {t("auth.profile.pushTurnOff")}
        </Button>
      ) : (
        permission !== "denied" && (
          <Button className="w-full md:w-auto md:self-start" disabled={busy || isLoading} onClick={enable}>
            {busy ? t("common.states.saving") : t("auth.profile.pushTurnOn")}
          </Button>
        )
      )}
    </div>
  );
}

export default PushNotificationSettings;

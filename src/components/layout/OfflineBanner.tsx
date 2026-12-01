import { useEffect, useRef, useState } from "react";
import { IconWifi, IconWifiOff } from "@tabler/icons-react";
import { useT } from "@/i18n";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

/**
 * "You are offline" strip (and a short "back online" note). Rendered inside the
 * sticky top bar and on public pages. Announced politely to screen readers.
 */
export function OfflineBanner() {
  const t = useT();
  const online = useOnlineStatus();
  const [showBack, setShowBack] = useState(false);
  const wasOffline = useRef(!online);

  useEffect(() => {
    if (!online) {
      wasOffline.current = true;
      return;
    }
    if (!wasOffline.current) return;
    wasOffline.current = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- transient "back online" note
    setShowBack(true);
    const id = window.setTimeout(() => setShowBack(false), 4000);
    return () => window.clearTimeout(id);
  }, [online]);

  return (
    <div role="status" aria-live="polite" data-slot="offline-banner">
      {!online && (
        <p className="flex items-start gap-2 bg-warning-tint px-4 py-2 text-sm font-semibold text-warning-ink">
          <IconWifiOff aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warning" />
          {t("common.offline.banner")}
        </p>
      )}
      {online && showBack && (
        <p className="flex items-center gap-2 bg-success-tint px-4 py-2 text-sm font-semibold text-success-ink">
          <IconWifi aria-hidden="true" className="size-5 shrink-0 text-success" />
          {t("common.offline.backOnline")}
        </p>
      )}
    </div>
  );
}

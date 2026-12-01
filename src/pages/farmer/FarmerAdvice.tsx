// PLACEHOLDER — farmer advice inbox (GET /advisories/mine, UX_API_CONTRACT §5).
// To be replaced by the farmer page engineer. Keep the export name.
import { IconPhone } from "@tabler/icons-react";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";
import { useT } from "@/i18n";
import { USSD_CODE, telHref } from "@/lib/config";

export function FarmerAdvice() {
  const t = useT();
  return (
    <PlaceholderPage title={t("common.nav.advice")} links={[]}>
      <a
        href={telHref(USSD_CODE)}
        className="flex min-h-12 items-center gap-3 rounded-lg border border-input/60 bg-card px-4 text-base font-semibold text-foreground hover:bg-accent"
      >
        <IconPhone aria-hidden="true" className="size-6 text-primary" />
        {t("common.help.dialUssd", { code: USSD_CODE })}
      </a>
    </PlaceholderPage>
  );
}

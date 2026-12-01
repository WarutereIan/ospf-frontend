// PLACEHOLDER — transporter "Jobs" queue (requests + pickup runs). To be replaced
// by the operational page engineer. Keep the export name.
import { IconChartBar, IconFileText, IconPackage, IconTruckDelivery } from "@tabler/icons-react";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";
import { useT } from "@/i18n";
import { PATHS } from "@/lib/navigation";

export function TransporterJobs() {
  const t = useT();
  return (
    <PlaceholderPage
      title={t("common.nav.jobs")}
      links={[
        { to: PATHS.transportRequests, labelKey: "common.nav.transportRequests", icon: IconFileText },
        { to: PATHS.transportSchedules, labelKey: "common.nav.pickupSchedules", icon: IconTruckDelivery },
        { to: PATHS.transportCollection, labelKey: "common.nav.collection", icon: IconPackage },
        { to: PATHS.transportOverview, labelKey: "common.nav.overview", icon: IconChartBar },
      ]}
    />
  );
}

// PLACEHOLDER — farmer Home ("Today"). To be replaced by the farmer page engineer
// with the GET /farmer/home screen (UX_API_CONTRACT §2). Keep the export name.
import { IconCash, IconChartBar, IconClipboardList, IconPlant2, IconTruck } from "@tabler/icons-react";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";
import { useT } from "@/i18n";
import { PATHS } from "@/lib/navigation";

export function FarmerHome() {
  const t = useT();
  return (
    <PlaceholderPage
      title={t("common.nav.today")}
      links={[
        { to: PATHS.farmerOrders, labelKey: "common.nav.orders", icon: IconClipboardList },
        { to: PATHS.payments, labelKey: "common.nav.payments", icon: IconCash },
        { to: PATHS.farmerPickups, labelKey: "common.nav.pickups", icon: IconTruck },
        { to: PATHS.farmerSell, labelKey: "common.nav.sell", icon: IconPlant2 },
        { to: PATHS.farmerMarketInfo, labelKey: "common.nav.marketInfo", icon: IconChartBar },
      ]}
    />
  );
}

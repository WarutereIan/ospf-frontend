// PLACEHOLDER — farmer "Sell" (buyer requests + my produce + post produce). To be
// replaced by the farmer page engineer. Keep the export name.
import { IconChartBar, IconPackage, IconShoppingBag } from "@tabler/icons-react";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";
import { useT } from "@/i18n";
import { PATHS } from "@/lib/navigation";

export function FarmerSell() {
  const t = useT();
  return (
    <PlaceholderPage
      title={t("common.nav.sell")}
      links={[
        { to: PATHS.farmerBuyerRequests, labelKey: "common.nav.buyerRequests", icon: IconShoppingBag },
        { to: PATHS.farmerProduce, labelKey: "common.nav.myProduce", icon: IconPackage },
        { to: PATHS.farmerMarketInfo, labelKey: "common.nav.marketInfo", icon: IconChartBar },
      ]}
    />
  );
}

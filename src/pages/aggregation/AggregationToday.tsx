// PLACEHOLDER — aggregation centre "Today" work queue. To be replaced by the
// operational page engineer. Keep the export name.
import { IconBuildingWarehouse, IconChartBar, IconClipboardList, IconPackageExport, IconPackageImport } from "@tabler/icons-react";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";
import { useT } from "@/i18n";
import { PATHS } from "@/lib/navigation";

export function AggregationToday() {
  const t = useT();
  return (
    <PlaceholderPage
      title={t("common.nav.today")}
      links={[
        { to: PATHS.aggOverview, labelKey: "common.nav.overview", icon: IconChartBar },
        { to: PATHS.aggStockIn, labelKey: "common.nav.stockIn", icon: IconPackageImport },
        { to: PATHS.aggOrders, labelKey: "common.nav.orders", icon: IconClipboardList },
        { to: PATHS.aggStock, labelKey: "common.nav.stock", icon: IconBuildingWarehouse },
        { to: PATHS.aggStockOut, labelKey: "common.nav.stockOut", icon: IconPackageExport },
      ]}
    />
  );
}

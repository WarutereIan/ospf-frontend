import { PageHeader } from "@/components/ui/page-header";
import { MoreMenu } from "@/components/layout/MoreMenu";
import { useT } from "@/i18n";

/** /dashboard/more: the "More" menu as a page (deep link, new tab, desktop). */
export function MorePage() {
  const t = useT();
  return (
    <div className="mx-auto w-full max-w-2xl">
      <PageHeader title={t("common.nav.more")} />
      <div className="-mx-4 border-y border-border bg-card md:mx-0 md:rounded-xl md:border">
        <MoreMenu />
      </div>
    </div>
  );
}

import { useT } from "@/i18n";
import { LanguageSwitch } from "@/components/i18n/LanguageSwitch";
import { BrandMark } from "./BrandMark";
import { NotificationBell } from "./NotificationBell";
import { OfflineBanner } from "./OfflineBanner";

/**
 * Phone top bar for field roles: logo + "OFSP Marketplace" with the page title
 * under it, the language switch and the notifications bell. The title is plain
 * text (the page's <h1> lives in <PageHeader>).
 */
export function MobileTopBar({ title }: { title: string }) {
  const t = useT();
  const brand = t("common.brand.name");
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card">
      {/* Wraps at large text sizes (200 %): the language switch and bell move to a second row. */}
      <div className="flex min-h-[var(--topbar-height)] flex-wrap items-center gap-2 py-1 pr-2 pl-3">
        <BrandMark className="ml-1" />
        <div className="min-w-[7rem] flex-1">
          <p className="text-sm leading-tight text-muted-foreground">{brand}</p>
          <p className="line-clamp-2 text-lg leading-tight font-bold break-words text-foreground">{title}</p>
        </div>
        <LanguageSwitch variant="compact" className="ml-auto" />
        <NotificationBell />
      </div>
      <OfflineBanner />
    </header>
  );
}

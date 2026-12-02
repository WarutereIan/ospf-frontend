import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";
import { activeNavKey, type NavItem } from "@/lib/navigation";
import { BrandMark } from "./BrandMark";
import { NavBadge } from "./NavBadge";

/** Vertical list of nav links (real hrefs, aria-current on the active item). */
export function SidebarNav({ items, onNavigate, className }: { items: NavItem[]; onNavigate?: () => void; className?: string }) {
  const t = useT();
  const { pathname } = useLocation();
  const active = activeNavKey(items, pathname);
  return (
    <nav aria-label={t("common.nav.mainNavigation")} className={className}>
      <ul className="flex flex-col gap-1 p-2">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.key;
          return (
            <li key={item.key}>
              <Link
                to={item.path}
                onClick={onNavigate}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex min-h-12 items-center gap-3 rounded-lg px-3 py-2 text-base font-semibold transition-colors lg:min-h-11",
                  isActive ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-accent",
                )}
              >
                <Icon aria-hidden="true" className={cn("size-5 shrink-0", !isActive && "text-primary")} />
                <span className="min-w-0 flex-1">
                  {t(item.labelKey)}
                  <NavBadge badgeKey={item.badgeKey} labelKey={item.badgeLabelKey} srOnly />
                </span>
                <NavBadge badgeKey={item.badgeKey} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Desktop left sidebar (lg, 1024 px and up). Below that it is display:none (nothing focusable, no gutter); the header drawer takes over. */
export function DesktopSidebar({ items, homePath, tag }: { items: NavItem[]; homePath: string; /** Small label under the brand, e.g. "Admin". */ tag?: string }) {
  const t = useT();
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
      <Link to={homePath} className="flex min-h-16 items-center gap-2 border-b border-sidebar-border px-4 text-lg font-bold text-foreground">
        <BrandMark />
        {t("common.brand.name")}
      </Link>
      {tag && (
        <p className="px-4 pt-3">
          <span className="inline-flex rounded-full bg-foreground px-3 py-0.5 text-sm font-semibold text-background">{tag}</span>
        </p>
      )}
      <SidebarNav items={items} className="min-h-0 flex-1 overflow-y-auto" />
    </aside>
  );
}

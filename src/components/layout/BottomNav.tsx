import { useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { IconDots } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";
import { Sheet } from "@/components/ui/sheet";
import { PATHS, activeNavKey, type NavItem } from "@/lib/navigation";
import { MoreMenu } from "./MoreMenu";
import { NavBadge } from "./NavBadge";

const cellClass =
  "flex h-full min-h-14 w-full flex-col items-center justify-center gap-0.5 px-0 pt-1.5 pb-1 text-center text-[min(0.875rem,15px)] leading-tight font-semibold tracking-tight";

/**
 * Phone bottom navigation for field roles: ≤4 destinations + "More".
 * Each item is a real link (aria-current on the active one). "More" opens a
 * bottom sheet; it is also a real link to /dashboard/more (new tab, no JS).
 */
export function BottomNav({ items, moreItems }: { items: NavItem[]; moreItems: NavItem[] }) {
  const t = useT();
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLAnchorElement>(null);
  const navRef = useRef<HTMLElement>(null);

  // Labels can wrap (long Kiswahili words): publish the real height so the page
  // padding (--bottom-nav-height) never lets content hide behind the bar.
  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav || typeof ResizeObserver === "undefined") return;
    const root = document.documentElement;
    const update = () => root.style.setProperty("--bottom-nav-height", `${nav.getBoundingClientRect().height}px`);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(nav);
    return () => {
      ro.disconnect();
      root.style.removeProperty("--bottom-nav-height");
    };
  }, []);
  const active = activeNavKey([...items, ...moreItems, { key: "__more", labelKey: "common.nav.more", path: PATHS.more, icon: IconDots }], pathname);
  const moreActive = moreOpen || (active !== null && !items.some((i) => i.key === active));

  return (
    <>
      <nav
        ref={navRef}
        aria-label={t("common.nav.mainNavigation")}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="grid min-h-[4.25rem]" style={{ gridTemplateColumns: `repeat(${items.length + 1}, minmax(0, 1fr))` }}>
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = active === item.key && !moreOpen;
            return (
              <li key={item.key} className="min-w-0">
                <Link
                  to={item.path}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(cellClass, isActive ? "text-primary" : "text-muted-foreground hover:text-foreground")}
                >
                  <span className={cn("relative flex h-8 w-14 max-w-full items-center justify-center rounded-full", isActive && "bg-brand-orange-tint")}>
                    <Icon aria-hidden="true" className="size-6" stroke={isActive ? 2.25 : 1.75} />
                    <NavBadge badgeKey={item.badgeKey} className="absolute -top-1 right-0" />
                  </span>
                  <span className="max-w-full hyphens-auto [overflow-wrap:break-word]">
                    {t(item.labelKey)}
                    <NavBadge badgeKey={item.badgeKey} labelKey={item.badgeLabelKey} srOnly />
                  </span>
                </Link>
              </li>
            );
          })}
          <li className="min-w-0">
            <a
              ref={moreRef}
              href={PATHS.more}
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              aria-current={moreActive && !moreOpen ? "page" : undefined}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                setMoreOpen(true);
              }}
              className={cn(cellClass, moreActive ? "text-primary" : "text-muted-foreground hover:text-foreground")}
            >
              <span className={cn("flex h-8 w-14 max-w-full items-center justify-center rounded-full", moreActive && "bg-brand-orange-tint")}>
                <IconDots aria-hidden="true" className="size-6" />
              </span>
              <span className="max-w-full hyphens-auto [overflow-wrap:break-word]">{t("common.nav.more")}</span>
            </a>
          </li>
        </ul>
      </nav>
      <Sheet open={moreOpen} onOpenChange={setMoreOpen} title={t("common.shell.moreTitle")} finalFocus={moreRef}>
        <MoreMenu onNavigate={() => setMoreOpen(false)} />
      </Sheet>
    </>
  );
}

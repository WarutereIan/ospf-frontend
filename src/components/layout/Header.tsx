import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { IconLogout, IconMenu2, IconUserCircle } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useT } from "@/i18n";
import { useAuth } from "@/contexts/AuthContext";
import { useIsCompact } from "@/hooks/useMediaQuery";
import { LanguageSwitch } from "@/components/i18n/LanguageSwitch";
import { PATHS, roleLabelKey, type NavItem } from "@/lib/navigation";
import { BrandMark } from "./BrandMark";
import { MoreMenu } from "./MoreMenu";
import { NotificationBell } from "./NotificationBell";
import { OfflineBanner } from "./OfflineBanner";
import { SidebarNav } from "./Sidebar";
import { SignOutDialog } from "./SignOutDialog";

/**
 * Top bar for desktop (all roles), for officer/staff on phones, and for every
 * role on portrait tablets (768–1023 px). Below 1024 px the menu button opens
 * the navigation drawer (a modal sheet: focus trapped, Escape closes,
 * unmounted when closed) and no sidebar gutter is reserved.
 */
export function Header({ navItems, homePath, title }: { navItems: NavItem[]; homePath: string; title: string }) {
  const t = useT();
  const { user } = useAuth();
  // Phones and portrait tablets (<1024 px): menu button + drawer; the sidebar column starts at lg.
  const isCompact = useIsCompact();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card">
      {/* Wraps at large text sizes (200 %) so the language switch and bell never leave the screen. */}
      <div className="flex min-h-16 flex-wrap items-center gap-2 px-2 lg:px-6">
        {isCompact && (
          <>
            <Button
              ref={menuButton}
              variant="ghost"
              size="icon"
              aria-label={t("common.shell.openMenu")}
              aria-haspopup="dialog"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
            >
              <IconMenu2 aria-hidden="true" className="size-6" />
            </Button>
            <Link to={homePath} className="flex min-h-12 min-w-[7rem] flex-1 items-center gap-2 text-base font-bold text-foreground">
              <BrandMark />
              {/* Two lines rather than "Admin h…": long and Kiswahili titles stay readable. */}
              <span className="line-clamp-2 min-w-0 break-words leading-tight">{title}</span>
            </Link>
          </>
        )}
        {!isCompact && <p className="min-w-0 flex-1 truncate text-lg font-bold text-foreground">{title}</p>}
        <LanguageSwitch variant={isCompact ? "compact" : "full"} className="ml-auto" />
        <NotificationBell />
        {!isCompact && user && (
          <>
            <span className="hidden max-w-64 text-sm leading-tight text-muted-foreground xl:line-clamp-2">
              {user.name} · {t(roleLabelKey(user.role))}
            </span>
            <Link
              to={PATHS.profile}
              className="flex min-h-10 items-center gap-2 rounded-lg px-3 text-base font-semibold text-foreground hover:bg-muted"
            >
              <IconUserCircle aria-hidden="true" className="size-5" />
              {t("common.nav.profileLanguage")}
            </Link>
            <Button variant="outline" onClick={() => setConfirmSignOut(true)}>
              <IconLogout aria-hidden="true" />
              {t("common.actions.signOut")}
            </Button>
          </>
        )}
      </div>
      <OfflineBanner />
      {isCompact && (
        <Sheet open={drawerOpen} onOpenChange={setDrawerOpen} side="left" title={t("common.brand.name")} finalFocus={menuButton}>
          <SidebarNav items={navItems} onNavigate={() => setDrawerOpen(false)} />
          <MoreMenu onNavigate={() => setDrawerOpen(false)} className="border-t border-border" />
        </Sheet>
      )}
      <SignOutDialog open={confirmSignOut} onOpenChange={setConfirmSignOut} />
    </header>
  );
}

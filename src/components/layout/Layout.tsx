import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { getAllowedRolesForPath } from "@/lib/route-config";
import { activeNavKey, homePathForRole, isFieldRole, navigationForRole } from "@/lib/navigation";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { useT } from "@/i18n";
import { PageSkeleton } from "@/components/ui/skeleton";
import { prefetchRolePages } from "@/routes/prefetch";
import { ShellContext, type ShellContextValue } from "./shell-context";
import { SkipLink } from "./SkipLink";
import { MobileTopBar } from "./MobileTopBar";
import { BottomNav } from "./BottomNav";
import { DesktopSidebar } from "./Sidebar";
import { Header } from "./Header";
import { RouteErrorBoundary } from "./RouteErrorBoundary";

/** After navigation: scroll to top and move focus to the new page's <h1> (or <main>). */
function useRouteFocus(pathname: string) {
  const previous = useRef(pathname);
  useEffect(() => {
    // Only on a real route change (not on first load, not on StrictMode re-runs).
    if (previous.current === pathname) return;
    previous.current = pathname;
    window.scrollTo(0, 0);
    const main = document.getElementById("main-content");
    if (!main) return;
    const focusHeading = () => {
      const h1 = main.querySelector<HTMLElement>("h1");
      if (!h1) return false;
      if (!h1.hasAttribute("tabindex")) h1.setAttribute("tabindex", "-1");
      h1.focus({ preventScroll: true });
      return true;
    };
    if (focusHeading()) return;
    // The page may still be loading (lazy chunk / data): wait briefly for its heading.
    const observer = new MutationObserver(() => {
      if (focusHeading()) cleanup();
    });
    const timer = window.setTimeout(() => {
      cleanup();
      if (!main.contains(document.activeElement)) main.focus({ preventScroll: true });
    }, 3000);
    const cleanup = () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
    observer.observe(main, { childList: true, subtree: true });
    return cleanup;
  }, [pathname]);
}

/**
 * Signed-in app shell.
 * - Field roles on phones (<768 px): top bar + bottom navigation + "More" sheet.
 * - Desktop (≥1024 px): sidebar column + header. Below 1024 px (officer/staff
 *   on phones, every role on portrait tablets): header with a menu drawer.
 * Provides <main id="main-content">, the skip link, route focus management,
 * a route-level error boundary and a skeleton Suspense fallback.
 */
export function Layout({ children }: { children?: ReactNode } = {}) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const { pathname } = useLocation();
  const t = useT();
  const isPhone = useIsPhone();
  const [pageTitle, setPageTitle] = useState<string | null>(null);
  const role = user?.role ?? null;
  const nav = navigationForRole(role);
  const mobileShell = isPhone && isFieldRole(role);

  useRouteFocus(pathname);

  // Prefetch the role's core screens once the browser is idle after sign-in.
  useEffect(() => {
    if (user?.id) prefetchRolePages(user.role);
  }, [user?.id, user?.role]);

  // Lets fixed elements (toasts, prompts) sit above the bottom navigation.
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (mobileShell) root.style.setProperty("--shell-bottom-offset", "var(--bottom-nav-height)");
    else root.style.removeProperty("--shell-bottom-offset");
    return () => {
      root.style.removeProperty("--shell-bottom-offset");
    };
  }, [mobileShell]);

  // Guard: clear any stale inline overflow styles on body (e.g. leaked from select/dialog).
  useEffect(() => {
    document.body.style.overflow = "";
  }, [pathname]);

  const shell = useMemo<ShellContextValue>(
    () => ({ pageTitle, setPageTitle, titleInTopBar: mobileShell }),
    [pageTitle, mobileShell],
  );

  if (isLoading) {
    return (
      <div className="min-h-dvh bg-background p-4">
        <PageSkeleton />
      </div>
    );
  }
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!user || user.role === "unknown") return <Navigate to="/unauthorized" replace />;

  const allowedRoles = getAllowedRolesForPath(pathname);
  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return <Navigate to={homePathForRole(user.role)} replace />;
  }

  const allItems = [...nav.bottom, ...nav.more, ...nav.sidebar];
  const activeKey = activeNavKey(allItems, pathname);
  const activeItem = allItems.find((i) => i.key === activeKey);
  const title = pageTitle ?? (activeItem ? t(activeItem.labelKey) : t("common.brand.name"));

  return (
    <ShellContext.Provider value={shell}>
      <SkipLink />
      <div className="min-h-dvh bg-background lg:flex">
        <DesktopSidebar items={nav.sidebar} homePath={nav.home} tag={role === "admin" ? t("common.roles.adminTag") : undefined} />
        <div className="flex min-w-0 flex-1 flex-col">
          {mobileShell ? (
            <MobileTopBar title={title} />
          ) : (
            <Header navItems={nav.sidebar} homePath={nav.home} title={title} />
          )}
          <main
            id="main-content"
            tabIndex={-1}
            data-layout-main
            className="w-full min-w-0 flex-1 px-4 pt-4 pb-6 outline-none md:px-6 md:pt-6"
            style={mobileShell ? { paddingBottom: "calc(var(--bottom-nav-height) + 1.5rem)" } : undefined}
          >
            <RouteErrorBoundary resetKey={pathname}>
              <Suspense fallback={<PageSkeleton />}>
                {children ?? <Outlet />}
              </Suspense>
            </RouteErrorBoundary>
          </main>
        </div>
        {mobileShell && <BottomNav items={nav.bottom} moreItems={nav.more} />}
      </div>
    </ShellContext.Provider>
  );
}

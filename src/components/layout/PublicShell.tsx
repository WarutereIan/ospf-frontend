import { Suspense, type ReactNode } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { PageSkeleton } from "@/components/ui/skeleton";
import { OfflineBanner } from "./OfflineBanner";
import { RouteErrorBoundary } from "./RouteErrorBoundary";

/** Wrapper for public routes (login, verify, …): offline strip, error boundary, skeleton fallback. */
export function PublicShell({ children }: { children?: ReactNode } = {}) {
  const { pathname } = useLocation();
  return (
    <>
      <div className="sticky top-0 z-40">
        <OfflineBanner />
      </div>
      <RouteErrorBoundary resetKey={pathname} className="min-h-dvh">
        <Suspense fallback={<PageSkeleton className="p-4" />}>
          {children ?? <Outlet />}
        </Suspense>
      </RouteErrorBoundary>
    </>
  );
}

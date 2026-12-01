import { lazy, Suspense } from "react";
import { ANALYTICS_HOSTS } from "@/lib/config";

// Loaded only on the Vercel production host: elsewhere /_vercel/insights 404s.
const Analytics = lazy(() => import("@vercel/analytics/react").then((m) => ({ default: m.Analytics })));

export function VercelAnalytics() {
  if (!import.meta.env.PROD) return null;
  if (!ANALYTICS_HOSTS.includes(window.location.hostname.toLowerCase())) return null;
  return (
    <Suspense fallback={null}>
      <Analytics />
    </Suspense>
  );
}

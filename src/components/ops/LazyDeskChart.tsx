/**
 * The desk chart, downloaded only when it scrolls near the screen (keeps the
 * ~100 KB charting library off the first load of desk home pages, where the
 * trend sits below the numbers; the table next to it carries the same data).
 */
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import type { DeskChartProps } from "./DeskChart";

const Impl = lazy(() => import("./DeskChart"));

export function LazyDeskChart(props: DeskChartProps) {
  const height = props.height ?? 260;
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    if (near || !ref.current) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setNear(true);
      },
      { rootMargin: "200px" },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [near]);
  if (!near) return <div ref={ref} aria-hidden="true" className="w-full rounded-xl bg-muted/40" style={{ height }} />;
  return (
    <Suspense fallback={<Skeleton className="w-full rounded-xl" style={{ height }} />}>
      <Impl {...props} />
    </Suspense>
  );
}

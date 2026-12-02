/** The desk chart, downloaded only when it renders (keeps recharts out of page chunks). */
import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import type { DeskChartProps } from "./DeskChart";

const Impl = lazy(() => import("./DeskChart"));

export function LazyDeskChart(props: DeskChartProps) {
  return (
    <Suspense fallback={<Skeleton className="w-full rounded-xl" style={{ height: props.height ?? 260 }} />}>
      <Impl {...props} />
    </Suspense>
  );
}

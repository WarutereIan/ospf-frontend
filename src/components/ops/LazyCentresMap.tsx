/** The centres map, downloaded only when it renders (keeps leaflet out of page chunks). */
import { lazy, Suspense, type ComponentProps } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import type { CentresMap as CentresMapImpl } from "./CentresMap";

const Impl = lazy(() => import("./CentresMap"));

export function LazyCentresMap(props: ComponentProps<typeof CentresMapImpl>) {
  return (
    <Suspense fallback={<Skeleton className="h-80 w-full rounded-xl md:h-96" />}>
      <Impl {...props} />
    </Suspense>
  );
}

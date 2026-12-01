/**
 * Components that pull in heavy libraries (leaflet maps, PDF/canvas export),
 * loaded only when they render. Import these instead of the originals from
 * pages, so a page's chunk does not drag the library in (DESIGN.md: fast first
 * load on prepaid data).
 */
import { lazy, Suspense, type ComponentProps } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import type { LocationPicker as LocationPickerImpl } from "@/components/marketplace/LocationPicker";
import type { DeliveryTrackingMap as DeliveryTrackingMapImpl } from "@/components/transport/DeliveryTrackingMap";
import type { ReceiptGenerator as ReceiptGeneratorImpl } from "@/components/receipts/ReceiptGenerator";

const LazyLocationPicker = lazy(() =>
  import("@/components/marketplace/LocationPicker").then((m) => ({ default: m.LocationPicker })),
);
const LazyDeliveryTrackingMap = lazy(() =>
  import("@/components/transport/DeliveryTrackingMap").then((m) => ({ default: m.DeliveryTrackingMap })),
);
const LazyReceiptGenerator = lazy(() =>
  import("@/components/receipts/ReceiptGenerator").then((m) => ({ default: m.ReceiptGenerator })),
);

/** Map location picker (leaflet), loaded on first render. */
export function LocationPicker(props: ComponentProps<typeof LocationPickerImpl>) {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
      <LazyLocationPicker {...props} />
    </Suspense>
  );
}

/** Delivery tracking map (leaflet), loaded on first render. */
export function DeliveryTrackingMap(props: ComponentProps<typeof DeliveryTrackingMapImpl>) {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
      <LazyDeliveryTrackingMap {...props} />
    </Suspense>
  );
}

/** Printable / PDF receipt (html2canvas + jsPDF), loaded on first render. */
export function ReceiptGenerator(props: ComponentProps<typeof ReceiptGeneratorImpl>) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <LazyReceiptGenerator {...props} />
    </Suspense>
  );
}

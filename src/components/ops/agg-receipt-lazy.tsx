/**
 * Receipt sheet loaded on first open (QR, print and canvas code stay out of
 * the page chunks), plus the small "Receipt" button the lists use.
 */
import { lazy, Suspense, useState, type ComponentProps } from "react";
import { IconReceipt } from "@tabler/icons-react";
import { useT } from "@/i18n";
import { Button } from "@/components/ui/button";
import type { ReceiptSheet as ReceiptSheetImpl } from "@/components/ops/agg-receipt";
import "@/i18n/ns/ops";

const LazySheet = lazy(() => import("@/components/ops/agg-receipt").then((m) => ({ default: m.ReceiptSheet })));

export function ReceiptSheet(props: ComponentProps<typeof ReceiptSheetImpl>) {
  return (
    <Suspense fallback={null}>
      <LazySheet {...props} />
    </Suspense>
  );
}

/** "Receipt" button that opens the receipt for one stock movement. */
export function ReceiptButton({
  transactionId,
  centerName,
  label,
  variant = "outline",
  size,
  className,
}: {
  transactionId: string;
  centerName?: string;
  label?: string;
  variant?: "outline" | "default" | "ghost" | "link";
  size?: "sm" | "default";
  className?: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} size={size} className={className} onClick={() => setOpen(true)}>
        <IconReceipt aria-hidden="true" />
        {label ?? t("ops.aggregation.receipt.open")}
      </Button>
      {open && <ReceiptSheet transactionId={transactionId} centerName={centerName} onClose={() => setOpen(false)} />}
    </>
  );
}

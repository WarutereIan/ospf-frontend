/* eslint-disable react-refresh/only-export-components -- the code box plus its tiny helper */
/**
 * The batch code the manager writes on the bags: short codes (KNG-0212-07) shown big enough to copy
 * by hand, plus "Print bag label" (QR + code), loaded on first use so QR/print code stay out of pages.
 */
import { lazy, Suspense, useState } from "react";
import { IconQrcode } from "@tabler/icons-react";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { StockTxFull } from "@/services/aggParityApi";
import "@/i18n/ns/ops";

const LazyLabel = lazy(() => import("@/components/ops/agg-label-sheet").then((m) => ({ default: m.BatchLabelSheet })));

/** Short centre codes are ≤ 14 characters; old BATCH-… ids are long and wrap. */
export function isShortCode(code: string): boolean {
  return code.length <= 14;
}

export function BatchCodeBox({ code, tx, centerName, className }: { code: string; tx?: StockTxFull | null; centerName?: string; className?: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const short = isShortCode(code);
  return (
    <div className={cn("flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-primary p-4 text-center", className)}>
      <p className="text-base text-muted-foreground">{t("ops.aggregation.walkIn.writeOnBags")}</p>
      <p className={cn("font-bold tabular-nums", short ? "text-4xl tracking-wider" : "text-2xl tracking-wide break-all")}>{code}</p>
      <Button variant="outline" className="w-full sm:w-auto" onClick={() => setOpen(true)}>
        <IconQrcode aria-hidden="true" />
        {t("ops.aggregation.label.print")}
      </Button>
      {open && (
        <Suspense fallback={null}>
          <LazyLabel code={code} tx={tx ?? null} centerName={centerName} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}

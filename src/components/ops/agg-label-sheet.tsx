/**
 * Bag label for a batch: QR (opens the public /verify page), the code in large letters, variety,
 * grade, kg, farmer and date. Prints on its own (react-to-print); fits a small label or A6.
 */
import { useRef } from "react";
import QRCode from "react-qr-code";
import { useReactToPrint } from "react-to-print";
import { IconPrinter } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { getBatchVerifyUrl } from "@/services/traceabilityService";
import { num, personName } from "@/services/opsApi";
import type { StockTxFull } from "@/services/aggParityApi";
import { Button } from "@/components/ui/button";
import { OpsDialog, useGradeLabel, useVarietyLabel } from "@/components/ops/kit";
import "@/i18n/ns/ops";

const PRINT_PAGE_STYLE = "@page { size: auto; margin: 6mm; } body * { visibility: visible !important; } body { background: #fff; }";

export function BatchLabelSheet({ code, tx, centerName, onClose }: { code: string; tx: StockTxFull | null; centerName?: string; onClose: () => void }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const ref = useRef<HTMLDivElement>(null);
  const print = useReactToPrint({ contentRef: ref, documentTitle: `label-${code.replace(/[^\w-]+/g, "_")}`, pageStyle: PRINT_PAGE_STYLE });
  const farmer = tx ? personName(tx.farmer, tx.farmerName ?? "") : "";
  const what = tx ? [variety(tx.variety), tx.qualityGrade ? grade(tx.qualityGrade) : "", num(tx.quantity) > 0 ? f.kg(num(tx.quantity)) : ""].filter(Boolean).join(" · ") : "";
  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.aggregation.label.title")}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.close")}
          </Button>
          <Button className="w-full sm:w-auto" onClick={() => print()}>
            <IconPrinter aria-hidden="true" />
            {t("ops.aggregation.label.printNow")}
          </Button>
        </>
      }
    >
      <p className="text-base text-muted-foreground">{t("ops.aggregation.label.body")}</p>
      <div ref={ref} className="mx-auto flex w-full max-w-xs flex-col items-center gap-2 rounded-lg border border-border bg-white p-4 text-center text-black">
        <QRCode value={getBatchVerifyUrl(code)} size={160} aria-label={t("ops.aggregation.label.qr", { code })} role="img" />
        <p className="text-3xl font-bold tracking-wider break-all">{code}</p>
        {what && <p className="text-base font-semibold">{what}</p>}
        {(farmer || centerName) && <p className="text-sm">{[farmer, centerName].filter(Boolean).join(" · ")}</p>}
        {tx?.createdAt && <p className="text-sm">{f.date(tx.createdAt)}</p>}
      </div>
    </OpsDialog>
  );
}

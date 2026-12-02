/**
 * Receipt for a stock movement at the centre (produce received, received from
 * a ward centre, dispatch note, farmer pickup) with the batch QR code.
 * Built on the export approach of components/receipts/ReceiptGenerator.tsx —
 * react-to-print prints only the receipt; html2canvas + jsPDF download it as
 * PNG or PDF — with no handlers overridden, so Print and Download really work.
 * Loaded lazily (agg-receipt-lazy.tsx): QR and canvas code stay out of page chunks.
 */
import { useRef, useState } from "react";
import QRCode from "react-qr-code";
import { useReactToPrint } from "react-to-print";
import { IconDownload, IconFileText, IconPrinter } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { getBatchVerifyUrl } from "@/services/traceabilityService";
import { aggParityApi, type StockReceipt, type StockTxFull } from "@/services/aggParityApi";
import { isNotSupported, num, personName } from "@/services/opsApi";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { InlineError, OpsDialog, displayPhone, useGradeLabel, useLoad, useVarietyLabel } from "@/components/ops/kit";
import "@/i18n/ns/ops";

type ReceiptKind = StockReceipt["receiptType"];

/** The app's global print CSS hides everything but #receipt-content; the print frame shows only what we pass. */
const PRINT_PAGE_STYLE = "@page { size: auto; margin: 10mm; } body * { visibility: visible !important; } body { background: #fff; }";

/** A receipt from the server, or built from the movement we just saved (older server). */
function fromTx(tx: StockTxFull, centerName: string): StockReceipt {
  const type = String(tx.type ?? "").toUpperCase();
  const kind: ReceiptKind = type === "STOCK_OUT" ? "DISPATCH" : type === "TRANSFER" ? "TRANSFER_IN" : "STOCK_IN";
  return {
    receiptType: kind,
    receiptNumber: tx.transactionNumber ?? tx.batchId ?? "",
    issuedAt: tx.createdAt,
    status: tx.status,
    center: { id: tx.centerId, name: tx.center?.name ?? centerName },
    farmer: tx.farmer || tx.farmerName ? { id: tx.farmerId ?? "", name: personName(tx.farmer, tx.farmerName ?? ""), phone: tx.farmer?.phone } : null,
    buyer: tx.buyerName ? { name: tx.buyerName, phone: tx.buyerPhone } : null,
    order: tx.order?.orderNumber ? { id: tx.order.id, orderNumber: tx.order.orderNumber } : null,
    batch: { batchId: tx.batchId ?? "", batchCode: tx.batchCode ?? tx.batchId, qrCode: tx.qrCode, qrValue: tx.qrValue },
    variety: tx.variety,
    qualityGrade: tx.qualityGrade,
    quantity: tx.quantity,
    pricePerKg: tx.pricePerKg,
    totalAmount: tx.pricePerKg ? num(tx.pricePerKg) * num(tx.quantity) : null,
    gradingDetails: tx.gradingDetails,
    dispatchDetails: tx.dispatchDetails,
    notes: tx.notes,
    photos: tx.photos,
  };
}

export function ReceiptSheet({
  transactionId,
  fallback,
  centerName = "",
  onClose,
}: {
  transactionId: string;
  fallback?: StockTxFull | null;
  centerName?: string;
  onClose: () => void;
}) {
  const t = useT();
  const state = useLoad(async () => {
    try {
      return await aggParityApi.receipt(transactionId);
    } catch (e) {
      if (fallback && isNotSupported(e)) return fromTx(fallback, centerName);
      throw e;
    }
  }, [transactionId]);
  const receipt = state.data;
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<"png" | "pdf" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileBase = `receipt-${(receipt?.receiptNumber || transactionId).replace(/[^\w-]+/g, "_")}`;
  const print = useReactToPrint({ contentRef: ref, documentTitle: fileBase, pageStyle: PRINT_PAGE_STYLE });

  const capture = async () => {
    const { default: html2canvas } = await import("html2canvas");
    if (!ref.current) throw new Error("no receipt");
    return html2canvas(ref.current, { scale: 2, backgroundColor: "#ffffff", useCORS: true, logging: false });
  };
  const downloadPng = async () => {
    setBusy("png");
    setError(null);
    try {
      const canvas = await capture();
      const a = document.createElement("a");
      a.download = `${fileBase}.png`;
      a.href = canvas.toDataURL("image/png");
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      setError(t("ops.aggregation.receipt.downloadFailed"));
    } finally {
      setBusy(null);
    }
  };
  const downloadPdf = async () => {
    setBusy("pdf");
    setError(null);
    try {
      const [canvas, { jsPDF }] = await Promise.all([capture(), import("jspdf")]);
      const widthMm = 105;
      const heightMm = (canvas.height / canvas.width) * widthMm;
      const pdf = new jsPDF({ unit: "mm", format: [widthMm, Math.max(heightMm, 60)] });
      pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, widthMm, heightMm, undefined, "FAST");
      pdf.save(`${fileBase}.pdf`);
    } catch {
      setError(t("ops.aggregation.receipt.downloadFailed"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.aggregation.receipt.title")}
      footer={
        receipt ? (
          <>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <Button variant="outline" className="w-full min-w-0 px-2 sm:w-auto sm:px-4" disabled={!!busy} onClick={downloadPng}>
                <IconDownload aria-hidden="true" />
                {busy === "png" ? t("ops.aggregation.receipt.preparing") : t("ops.aggregation.receipt.png")}
              </Button>
              <Button variant="outline" className="w-full min-w-0 px-2 sm:w-auto sm:px-4" disabled={!!busy} onClick={downloadPdf}>
                <IconFileText aria-hidden="true" />
                {busy === "pdf" ? t("ops.aggregation.receipt.preparing") : t("ops.aggregation.receipt.pdf")}
              </Button>
            </div>
            <Button className="w-full sm:w-auto" disabled={!!busy} onClick={() => print()}>
              <IconPrinter aria-hidden="true" />
              {t("ops.aggregation.receipt.print")}
            </Button>
          </>
        ) : undefined
      }
    >
      {state.error ? (
        <ErrorState error={state.error} onRetry={state.reload} />
      ) : !receipt ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : (
        <ReceiptBody receipt={receipt} innerRef={ref} />
      )}
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

function Row({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <div className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 border-b border-dashed border-border py-1.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right text-base font-semibold break-words">{value}</dd>
    </div>
  );
}

function ReceiptBody({ receipt: r, innerRef }: { receipt: StockReceipt; innerRef: React.RefObject<HTMLDivElement | null> }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const batchId = r.batch?.batchId || r.batch?.batchCode || "";
  const qr = batchId ? getBatchVerifyUrl(batchId) : "";
  const d = r.dispatchDetails;
  const price = num(r.pricePerKg);
  const total = num(r.totalAmount);
  return (
    <div ref={innerRef} className="mx-auto w-full max-w-md rounded-xl border border-border bg-white p-4 text-foreground print:border-0">
      <div className="flex flex-col items-center gap-1 border-b border-border pb-3 text-center">
        <p className="text-lg font-bold">{t("ops.aggregation.receipt.brand")}</p>
        <p className="text-base font-semibold">{r.center?.name}</p>
        {(r.center?.location || r.center?.county) && <p className="text-sm text-muted-foreground">{[r.center.location, r.center.county].filter(Boolean).join(", ")}</p>}
        <p className="mt-2 rounded-full bg-muted px-3 py-1 text-base font-bold">{t(`ops.aggregation.receipt.types.${r.receiptType}`)}</p>
      </div>
      <dl className="flex flex-col py-2">
        <Row label={t("ops.aggregation.receipt.number")} value={r.receiptNumber} />
        <Row label={t("ops.aggregation.receipt.date")} value={f.dateTime(r.issuedAt)} />
        <Row label={t("ops.common.farmer")} value={r.farmer ? [r.farmer.name, r.farmer.phone && displayPhone(r.farmer.phone)].filter(Boolean).join(" · ") : null} />
        <Row label={t("ops.common.buyer")} value={r.buyer?.name ? [r.buyer.name, r.buyer.phone && displayPhone(r.buyer.phone)].filter(Boolean).join(" · ") : null} />
        <Row label={t("ops.common.order")} value={r.order?.orderNumber} />
        <Row label={t("ops.aggregation.receipt.from")} value={r.sourceCenter?.name} />
        <Row label={t("ops.aggregation.receipt.to")} value={r.destinationCenter?.name} />
        <Row label={t("ops.common.variety.label")} value={variety(r.variety)} />
        <Row label={t("ops.aggregation.stockIn.grade")} value={grade(r.qualityGrade)} />
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-dashed border-border py-2">
          <dt className="text-sm text-muted-foreground">{t("ops.common.quantity")}</dt>
          <dd className="text-2xl font-bold tabular-nums">{f.kg(num(r.quantity))}</dd>
        </div>
        {price > 0 && <Row label={t("ops.aggregation.receipt.pricePerKg")} value={f.money(price)} />}
        {total > 0 && <Row label={t("ops.common.total")} value={f.money(total)} />}
        <Row label={t("ops.aggregation.dispatch.vehicle")} value={d?.vehicleReg} />
        <Row label={t("ops.aggregation.dispatch.driverName")} value={d?.driverName} />
        <Row label={t("ops.aggregation.dispatch.driverPhone")} value={d?.driverPhone ? displayPhone(d.driverPhone) : null} />
        <Row label={t("ops.aggregation.dispatch.notes")} value={d?.notes} />
        <Row label={t("ops.common.notes")} value={r.notes} />
        <Row label={t("ops.aggregation.receipt.recordedBy")} value={r.recordedBy?.name} />
      </dl>
      {batchId && (
        <div className="flex flex-col items-center gap-2 pt-2 text-center">
          <p className="text-sm text-muted-foreground">{t("ops.aggregation.receipt.batchLabel")}</p>
          <p className="text-xl font-bold tracking-wide break-all">{r.batch.batchCode || batchId}</p>
          {qr && (
            <div className="rounded-lg border border-border bg-white p-3">
              <QRCode value={qr} size={148} aria-label={t("ops.aggregation.receipt.qrLabel")} />
            </div>
          )}
          <p className="text-sm text-muted-foreground">{t("ops.aggregation.receipt.scan")}</p>
        </div>
      )}
      <p className="mt-3 border-t border-border pt-3 text-center text-sm text-muted-foreground">{t("ops.aggregation.receipt.keep")}</p>
    </div>
  );
}

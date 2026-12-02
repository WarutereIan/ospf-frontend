/**
 * Receipts for the transporter: the farm-pickup receipt (GET /transport/receipts?bookingId=) and
 * the delivery receipt of a job (GET /transport/requests/:id/receipt, parity). Plain facts in a
 * sheet, with Print (a clean page with only the receipt, also "Save as PDF" in the browser).
 */
import { IconPrinter } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { num } from "@/services/opsApi";
import { transportParityApi, type DeliveryReceipt } from "@/services/parityOpsApi";
import { getImageFullUrl } from "@/services/uploadService";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonText } from "@/components/ui/skeleton";
import { Fact, Facts, OpsDialog, useGradeLabel, useLoad, useVarietyLabel } from "@/components/ops/kit";
import "@/i18n/ns/ops";

type Row = [label: string, value: string];

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Prints only the receipt through a hidden frame (the app page stays as it is). */
function printReceipt(title: string, rows: Row[], footer: string) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  if (!doc) return frame.remove();
  doc.open();
  doc.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
body{font-family:system-ui,sans-serif;color:#0F172A;margin:24px;font-size:14px}
h1{font-size:20px;margin:0 0 4px}p.brand{margin:0 0 16px;color:#4B5563}
table{border-collapse:collapse;width:100%;max-width:520px}td{padding:6px 8px;border-bottom:1px solid #D1D5DB;vertical-align:top}
td:first-child{color:#4B5563;width:45%}footer{margin-top:16px;color:#4B5563}
</style></head><body><h1>${esc(title)}</h1><p class="brand">OFSP Marketplace</p><table>${rows
      .map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`)
      .join("")}</table><footer>${esc(footer)}</footer></body></html>`,
  );
  doc.close();
  setTimeout(() => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 1000);
  }, 50);
}

function ReceiptBody({ title, rows, photos, footer, onClose }: { title: string; rows: Row[]; photos?: string[] | null; footer: string; onClose: () => void }) {
  const t = useT();
  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={title}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.close")}
          </Button>
          <Button className="w-full sm:w-auto" onClick={() => printReceipt(title, rows, footer)}>
            <IconPrinter aria-hidden="true" />
            {t("ops.transport.receipts.print")}
          </Button>
        </>
      }
    >
      <Facts className="sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <Fact key={k} label={k}>
            {v}
          </Fact>
        ))}
      </Facts>
      {photos && photos.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">{t("ops.transport.receipts.photos")}</p>
          <ul className="flex flex-wrap gap-2">
            {photos.map((src, i) => (
              <li key={src}>
                <a href={getImageFullUrl(src)} target="_blank" rel="noreferrer">
                  <img src={getImageFullUrl(src)} alt={t("ops.transport.receipts.photoAlt", { n: i + 1 })} className="size-24 rounded-lg border border-border object-cover" loading="lazy" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-sm text-muted-foreground">{footer}</p>
    </OpsDialog>
  );
}

function Loading({ title, onClose, error, onRetry }: { title: string; onClose: () => void; error?: unknown; onRetry: () => void }) {
  return (
    <OpsDialog open onOpenChange={(o) => !o && onClose()} title={title}>
      {error ? <ErrorState error={error} onRetry={onRetry} /> : <SkeletonText lines={5} />}
    </OpsDialog>
  );
}

export function PickupReceiptDialog({ bookingId, onClose }: { bookingId: string; onClose: () => void }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const r = useLoad(() => transportParityApi.pickupReceipt(bookingId), [bookingId]);
  const title = t("ops.transport.receipts.pickupTitle");
  if (!r.data) return <Loading title={title} onClose={onClose} error={r.error || undefined} onRetry={r.reload} />;
  const x = r.data;
  const rows: Row[] = [
    [t("ops.transport.receipts.number"), x.receiptNumber],
    [t("ops.transport.receipts.date"), [x.pickupDate ? f.date(x.pickupDate) : "", x.pickupTime && /^\d{2}:\d{2}$/.test(x.pickupTime) ? f.time(`2026-01-01T${x.pickupTime}:00+03:00`) : ""].filter(Boolean).join(", ")],
    [t("ops.transport.receipts.produce"), [variety(x.variety), x.qualityGrade ? grade(x.qualityGrade) : ""].filter(Boolean).join(" · ")],
    [t("ops.transport.receipts.weight"), f.kg(num(x.quantity))],
    [t("ops.transport.receipts.from"), x.pickupLocation ?? ""],
    [t("ops.transport.receipts.to"), x.aggregationCenter?.name ?? ""],
    ...(x.batchId ? ([[t("ops.transport.receipts.code"), x.batchId]] as Row[]) : []),
  ].filter(([, v]) => !!v) as Row[];
  return <ReceiptBody title={title} rows={rows} photos={x.photos} footer={t("ops.transport.receipts.pickupFooter")} onClose={onClose} />;
}

export function DeliveryReceiptDialog({ requestId, onClose }: { requestId: string; onClose: () => void }) {
  const t = useT();
  const f = useFormat();
  const r = useLoad(() => transportParityApi.receipt(requestId), [requestId]);
  const title = t("ops.transport.receipts.deliveryTitle");
  if (r.data === null)
    return (
      <OpsDialog open onOpenChange={(o) => !o && onClose()} title={title}>
        <p className="text-base">{t("ops.common.notAvailableYet")}</p>
      </OpsDialog>
    );
  if (!r.data) return <Loading title={title} onClose={onClose} error={r.error || undefined} onRetry={r.reload} />;
  const x: DeliveryReceipt = r.data;
  const kg = num(x.weightKg ?? x.kg);
  const done = x.completedAt ?? x.deliveredAt;
  const rows: Row[] = [
    // The server's receipt number is the job number with a prefix; show it only when it adds something.
    [t("ops.transport.receipts.number"), x.receiptNumber && !(x.requestNumber && x.receiptNumber.endsWith(x.requestNumber)) ? x.receiptNumber : ""],
    [t("ops.transport.receipts.job"), x.jobNumber ?? x.requestNumber ?? ""],
    [t("ops.transport.receipts.order"), x.orderNumber ?? ""],
    [t("ops.transport.receipts.from"), x.pickupLocation ?? ""],
    [t("ops.transport.receipts.to"), x.deliveryLocation ?? ""],
    [t("ops.transport.receipts.weight"), kg > 0 ? f.kg(kg) : ""],
    [t("ops.transport.jobs.agreedPrice"), num(x.agreedCost) > 0 ? f.money(num(x.agreedCost)) : ""],
    [t("ops.transport.receipts.deliveredOn"), done ? f.dateTime(done) : ""],
    [t("ops.transport.receipts.transporter"), x.providerName ?? x.provider?.name ?? ""],
    [t("ops.transport.receipts.customer"), x.requesterName ?? x.requester?.name ?? ""],
    [t("ops.transport.receipts.note"), x.lastUpdate ? [x.lastUpdate.location, x.lastUpdate.notes].filter(Boolean).join(" · ") : (x.lastTrackingNote ?? x.lastNote ?? "")],
    [
      t("ops.transport.receipts.payment"),
      x.paymentStatus === "PAID"
        ? [t("ops.transport.earnings.paid"), x.paidAt ? f.date(x.paidAt) : "", x.paymentReference ?? ""].filter(Boolean).join(" · ")
        : x.paymentStatus === "PENDING"
          ? t("ops.transport.earnings.pending")
          : "",
    ],
  ].filter(([, v]) => !!v) as Row[];
  return <ReceiptBody title={title} rows={rows} photos={x.proofOfDeliveryPhotos ?? x.proofPhotos ?? x.photos} footer={t("ops.transport.receipts.deliveryFooter")} onClose={onClose} />;
}

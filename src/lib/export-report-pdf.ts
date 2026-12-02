/**
 * Export a report (DOM blocks with tables / charts) to an A4 PDF that reads
 * like a document: a branded header with the report title and its period on
 * the first page, 15 mm margins, each block kept whole on a page when it fits
 * (taller blocks are split), and "Page n of N" with the brand on every page.
 * Uses html2canvas + jsPDF (loaded lazily by the caller).
 */

import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 15;
const CONTENT_W = PAGE_W - MARGIN * 2;
const FOOTER_H = 10;
const GAP = 4;
const SCALE = 2; // higher = sharper text/charts, larger file
/** Brand colour (DESIGN.md primary) as RGB. */
const BRAND: [number, number, number] = [168, 67, 0];
const INK: [number, number, number] = [15, 23, 42];
const MUTED: [number, number, number] = [75, 85, 99];

export interface ExportReportPdfOptions {
  filename?: string;
  /** Report title, e.g. "Orders and money". */
  title?: string;
  /** Period and date line, e.g. "Last 30 days · 2 Nov 2026 – 2 Dec 2026 · made 2 Dec 2026, 9:14 am". */
  subtitle?: string;
  /** Brand name shown in the header and footer. */
  brand?: string;
  /** Footer page label with {page} and {pages}, e.g. "Page {page} of {pages}". */
  pageLabel?: string;
  onStart?: () => void;
  onComplete?: () => void;
  onError?: (err: Error) => void;
}

/** The app icon as a PNG data URL (jsPDF cannot draw SVG); null if it cannot be drawn. */
async function brandIcon(): Promise<string | null> {
  try {
    const img = new Image();
    img.src = "/sweet-potato_1.svg";
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 96;
    canvas.height = 96;
    canvas.getContext("2d")?.drawImage(img, 0, 0, 96, 96);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

/** jsPDF's built-in fonts only know Latin-1: replace the few typographic characters they lack. */
const pdfText = (s: string) =>
  s
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u00A0\u202F]/g, " ");

/**
 * Capture the report and download it as a PDF. Each direct child of `element`
 * is one block (header line, summary card, table card…).
 */
export async function exportReportToPdf(element: HTMLElement, options: ExportReportPdfOptions = {}): Promise<void> {
  const { filename = "report.pdf", title, subtitle, brand = "OFSP Marketplace", pageLabel = "Page {page} of {pages}", onStart, onComplete, onError } = options;

  try {
    onStart?.();
    const pdf = new jsPDF({ unit: "mm", format: "a4", hotfixes: ["pxScaler"] });
    let y = MARGIN;

    // Header (first page): icon + brand, title, period, rule.
    const icon = await brandIcon();
    if (icon) pdf.addImage(icon, "PNG", MARGIN, y - 1, 8, 8);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    pdf.setTextColor(...BRAND);
    pdf.text(pdfText(brand), MARGIN + (icon ? 10 : 0), y + 5);
    y += 13;
    if (title) {
      pdf.setFontSize(18);
      pdf.setTextColor(...INK);
      const lines = pdf.splitTextToSize(pdfText(title), CONTENT_W) as string[];
      pdf.text(lines, MARGIN, y + 2);
      y += lines.length * 7.5;
    }
    if (subtitle) {
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10.5);
      pdf.setTextColor(...MUTED);
      const lines = pdf.splitTextToSize(pdfText(subtitle), CONTENT_W) as string[];
      pdf.text(lines, MARGIN, y + 1);
      y += lines.length * 5;
    }
    pdf.setDrawColor(...BRAND);
    pdf.setLineWidth(0.6);
    pdf.line(MARGIN, y + 1, PAGE_W - MARGIN, y + 1);
    y += 6;

    const bottom = PAGE_H - MARGIN - FOOTER_H;
    const blocks = Array.from(element.children).filter((el): el is HTMLElement => el instanceof HTMLElement && el.offsetHeight > 0 && !el.hasAttribute("data-pdf-skip"));
    for (const block of blocks) {
      const canvas = await html2canvas(block, {
        scale: SCALE,
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
        windowWidth: Math.max(element.scrollWidth, 1000),
      });
      const mmPerPx = CONTENT_W / canvas.width;
      const heightMm = canvas.height * mmPerPx;
      const fullPage = bottom - MARGIN;
      if (heightMm <= bottom - y) {
        pdf.addImage(canvas.toDataURL("image/png"), "PNG", MARGIN, y, CONTENT_W, heightMm, undefined, "FAST");
        y += heightMm + GAP;
        continue;
      }
      if (heightMm <= fullPage) {
        pdf.addPage();
        y = MARGIN;
        pdf.addImage(canvas.toDataURL("image/png"), "PNG", MARGIN, y, CONTENT_W, heightMm, undefined, "FAST");
        y += heightMm + GAP;
        continue;
      }
      // Taller than a page: cut it into page-high slices.
      let offsetPx = 0;
      while (offsetPx < canvas.height) {
        if (bottom - y < 20) {
          pdf.addPage();
          y = MARGIN;
        }
        const slicePx = Math.min(canvas.height - offsetPx, Math.floor((bottom - y) / mmPerPx));
        const slice = document.createElement("canvas");
        slice.width = canvas.width;
        slice.height = slicePx;
        slice.getContext("2d")?.drawImage(canvas, 0, offsetPx, canvas.width, slicePx, 0, 0, canvas.width, slicePx);
        pdf.addImage(slice.toDataURL("image/png"), "PNG", MARGIN, y, CONTENT_W, slicePx * mmPerPx, undefined, "FAST");
        y += slicePx * mmPerPx + GAP;
        offsetPx += slicePx;
      }
    }

    // Footer on every page: brand · title on the left, page number on the right.
    const pages = pdf.getNumberOfPages();
    for (let page = 1; page <= pages; page++) {
      pdf.setPage(page);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9);
      pdf.setTextColor(...MUTED);
      pdf.setDrawColor(209, 213, 219);
      pdf.setLineWidth(0.2);
      pdf.line(MARGIN, PAGE_H - MARGIN - 5, PAGE_W - MARGIN, PAGE_H - MARGIN - 5);
      pdf.text(pdfText([brand, title].filter(Boolean).join(" - ")), MARGIN, PAGE_H - MARGIN);
      pdf.text(pageLabel.replace("{page}", String(page)).replace("{pages}", String(pages)), PAGE_W - MARGIN, PAGE_H - MARGIN, { align: "right" });
    }

    pdf.save(filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
    onComplete?.();
  } catch (err) {
    const error = err instanceof Error ? err : new Error(String(err));
    onError?.(error);
    throw error;
  }
}

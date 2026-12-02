/**
 * Traceability Service
 *
 * Public batch/QR traceability lookup. No auth required.
 * Backend: GET /api/v1/traceability/batch/:identifier
 * Identifier can be batchId (e.g. BATCH-20260128-123456-ABC) or QR value (e.g. QR-BATCH-...).
 */

import { apiUrl } from "@/lib/config";

export interface TraceabilityStep {
  id: string;
  stage: string;
  location: string;
  timestamp: string;
  actor: string;
  actorRole?: string;
  status: "completed" | "pending" | "current";
  notes?: string;
  photos?: string[];
  metadata?: {
    temperature?: string;
    humidity?: string;
    qualityGrade?: string;
    quantity?: number;
    duration?: string;
  };
}

export interface BatchTraceabilityInfo {
  batchId: string;
  qrCode?: string;
  variety: string;
  quantity: number;
  qualityGrade: "A" | "B" | "C";
  farmerId: string;
  farmerName: string;
  farmerLocation: string;
  farmerPhone?: string;
  aggregationCenter: string;
  aggregationCenterType?: "main" | "satellite";
  receiptId?: string;
  steps: TraceabilityStep[];
  currentStatus: string;
  currentLocation?: string;
}

/**
 * Build the public verify URL for a batch (for use in QR codes).
 * Scanning the QR opens the verify page with this batch.
 */
export function getBatchVerifyUrl(batchIdOrQr: string): string {
  if (typeof window === "undefined") return "";
  const base = window.location.origin;
  return `${base}/verify?q=${encodeURIComponent((batchIdOrQr || "").trim())}`;
}

/**
 * Fetch batch traceability by batch ID or QR code value.
 * Public endpoint - no auth required. Use from verify page or in-app.
 * Resolves null when the batch does not exist (404); throws on any other failure.
 */
export async function getBatchTraceability(
  identifier: string
): Promise<BatchTraceabilityInfo | null> {
  const trimmed = (identifier || "").trim();
  if (!trimmed) return null;

  const url = apiUrl(`/traceability/batch/${encodeURIComponent(trimmed)}`);
  let res: Response;
  try {
    res = await fetch(url, { credentials: "omit" });
  } catch {
    throw new Error("Unable to reach the traceability service. Check your connection and try again.");
  }
  if (res.status === 404) return null;
  // Audit round 3 servers may answer 200 with { found: false }.
  if (!res.ok) {
    throw new Error(`Traceability lookup failed (${res.status}). Please try again.`);
  }
  const json = await res.json();
  const data = json?.data ?? json;
  return data as BatchTraceabilityInfo;
}

/** What the public batch page shows: only real values (no "N/A", "Unknown" or 0 kg placeholders). */
export interface BatchView {
  code: string;
  variety: string;
  varietyLabel: string;
  grade: string;
  kg: number;
  farmer: string;
  centre: string;
  receivedAt: string;
  harvestDate: string;
  receipt: string;
  events: { type: string; at: string; place: string }[];
}

const PLACEHOLDER = /^(n\/?a|unknown|none|null|undefined|-|farmer|aggregation center)$/i;
const real = (v: unknown): string => {
  const s = typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "";
  return s && !PLACEHOLDER.test(s) ? s : "";
};

/** Event type code from the server's `type` (new) or step `stage` text (older servers). */
function eventType(raw: unknown): string {
  const s = String(raw ?? "").toUpperCase();
  if (/QUALITY/.test(s)) return "QUALITY_CHECKED";
  if (/WAST|LOSS/.test(s)) return "WASTAGE";
  if (/PICKUP|PICKED/.test(s)) return "PICKED_UP";
  if (/TRANSFER/.test(s)) return "TRANSFERRED";
  if (/STOCK.?OUT|DISPATCH|RELEASE/.test(s)) return "DISPATCHED";
  if (/STORAGE|STORED/.test(s)) return "STORED";
  if (/STOCK.?IN|RECEIV|WEIGH/.test(s)) return "RECEIVED";
  if (/ORDER|SALE|SOLD/.test(s)) return "SOLD";
  if (/DELIVER/.test(s)) return "DELIVERED";
  return "OTHER";
}

/**
 * Accepts the audit-round-3 response ({ found, batchId, shortCode, variety, varietyLabel, grade,
 * quantityKg, centre, farmer: { publicName }, receivedAt, harvestDate, receiptNumber, events }) and
 * the older one ({ variety, quantity, qualityGrade, farmerName, aggregationCenter, receiptId, steps }).
 */
export function normalizeBatch(raw: unknown): BatchView | null {
  if (!raw || typeof raw !== "object") return null;
  type RawEvent = { type?: unknown; stage?: unknown; at?: unknown; timestamp?: unknown; place?: unknown; location?: unknown };
  const r = raw as Record<string, unknown> & {
    farmer?: { publicName?: unknown } | null;
    centre?: { name?: unknown; county?: unknown } | null;
    events?: RawEvent[];
    steps?: RawEvent[];
  };
  if (r.found === false) return null;
  const code = real(r.shortCode) || real(r.batchId);
  if (!code) return null;
  const steps: RawEvent[] = Array.isArray(r.events) ? r.events : Array.isArray(r.steps) ? r.steps : [];
  const events = steps
    .map((e) => ({ type: eventType(e.type ?? e.stage), at: String(e.at ?? e.timestamp ?? ""), place: real(e.place ?? e.location) }))
    .filter((e) => e.at && !Number.isNaN(new Date(e.at).getTime()))
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  const kg = Number(r.quantityKg ?? r.quantity ?? 0) || 0;
  const firstIn = events.find((e) => e.type === "RECEIVED" || e.type === "STORED");
  return {
    code,
    variety: real(r.variety),
    varietyLabel: real(r.varietyLabel),
    grade: real(r.grade ?? r.qualityGrade),
    kg,
    farmer: real(r.farmer?.publicName) || real(r.farmerName),
    centre: [real(r.centre?.name) || real(r.aggregationCenter), real(r.centre?.county)].filter(Boolean).join(", "),
    receivedAt: real(r.receivedAt) || firstIn?.at || "",
    // A server that does not know the harvest day falls back to the stock-in day: do not show that as "Harvested".
    harvestDate: real(r.harvestDate) && real(r.harvestDate).slice(0, 10) !== (real(r.receivedAt) || firstIn?.at || "").slice(0, 10) && r.harvestDateKnown !== false ? real(r.harvestDate) : "",
    receipt: real(r.receiptNumber) || real(r.receiptId),
    events,
  };
}

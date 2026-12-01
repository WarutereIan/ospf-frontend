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
  if (!res.ok) {
    throw new Error(`Traceability lookup failed (${res.status}). Please try again.`);
  }
  const json = await res.json();
  const data = json?.data ?? json;
  return data as BatchTraceabilityInfo;
}

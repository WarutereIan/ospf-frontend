/** Upload helpers for the document picker (kept apart so Documents.tsx only exports components). */
import { isNetworkFailure } from "@/components/ui/error-state";
import { ApiError } from "@/lib/api-client";
import type { useT } from "@/i18n";
import type { DocProblem } from "@/services/documentTransfer";

export interface PickedFile {
  key: string;
  file: File;
  problem: DocProblem | null;
  /** 0–1 while uploading. */
  progress: number | null;
  state: "waiting" | "uploading" | "done" | "failed";
  error?: string | null;
}

/** Plain-words message for an upload error. */
export function uploadErrorText(t: ReturnType<typeof useT>, e: unknown): string {
  if (isNetworkFailure(e)) return t("common.documents.uploadOffline");
  if (e instanceof ApiError) {
    if (e.status === 413) return t("common.documents.tooBig");
    if (e.status === 400 && /type|allowed|format/i.test(e.message)) return t("common.documents.wrongType");
    if (e.status === 400 && /max|limit|most/i.test(e.message)) return t("common.documents.tooMany");
  }
  return t("common.documents.uploadFailed");
}

/**
 * Uploads every waiting file in order, updating progress through `setFiles`.
 * Returns true when all of them were sent.
 */
export async function uploadPicked(
  files: PickedFile[],
  setFiles: (updater: (prev: PickedFile[]) => PickedFile[]) => void,
  upload: (file: File, onProgress: (f: number) => void) => Promise<unknown>,
  t: ReturnType<typeof useT>,
): Promise<boolean> {
  let ok = true;
  for (const p of files) {
    if (p.problem || p.state === "done") continue;
    if (p.state === "failed" && p.error === t("common.documents.tooMany")) {
      ok = false;
      continue;
    }
    const patch = (fields: Partial<PickedFile>) => setFiles((prev) => prev.map((x) => (x.key === p.key ? { ...x, ...fields } : x)));
    patch({ state: "uploading", progress: 0, error: null });
    try {
      await upload(p.file, (progress) => patch({ progress }));
      patch({ state: "done", progress: 1 });
    } catch (e) {
      ok = false;
      patch({ state: "failed", progress: null, error: uploadErrorText(t, e) });
    }
  }
  return ok;
}

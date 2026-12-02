/**
 * Request-for-quotes documents: a list with secure downloads (blob from the
 * authorized endpoint, never a public URL) and a picker that checks type and
 * size in plain words and shows upload progress per file.
 */
import { useId, useRef, useState } from "react";
import {
  IconDownload,
  IconFile,
  IconFileSpreadsheet,
  IconFileText,
  IconFileTypePdf,
  IconLoader2,
  IconPaperclip,
  IconPhoto,
  IconRefresh,
  IconTrash,
  type Icon,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { isNetworkFailure } from "@/components/ui/error-state";
import { useFormat, useT } from "@/i18n";
import { showError } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { ApiError } from "@/lib/api-client";
import { checkDocument, DOC_ACCEPT, docKind, downloadDocument, type DocProblem } from "@/services/documentTransfer";
import type { RfqDocument } from "@/services/rfqService";

const KIND_ICON: Record<ReturnType<typeof docKind>, Icon> = {
  pdf: IconFileTypePdf,
  word: IconFileText,
  sheet: IconFileSpreadsheet,
  image: IconPhoto,
  other: IconFile,
};

function useSize() {
  const f = useFormat();
  return (bytes: number | null | undefined) => {
    const b = Number(bytes ?? 0);
    if (!(b > 0)) return "";
    if (b < 1024 * 1024) return `${f.number(Math.max(1, Math.round(b / 1024)), 0)} KB`;
    return `${f.number(Math.round((b / (1024 * 1024)) * 10) / 10, 1)} MB`;
  };
}

/** Documents with a Download button each (and Remove when `onRemove` is given). */
export function DocumentList({
  documents,
  onRemove,
  emptyText,
  label,
}: {
  documents: RfqDocument[];
  onRemove?: (doc: RfqDocument) => Promise<void> | void;
  emptyText?: string;
  label: string;
}) {
  const t = useT();
  const size = useSize();
  const [busy, setBusy] = useState<string | null>(null);

  if (documents.length === 0) {
    return emptyText ? <p className="text-base text-muted-foreground">{emptyText}</p> : null;
  }

  const download = async (doc: RfqDocument) => {
    setBusy(doc.id);
    try {
      await downloadDocument(doc);
    } catch (e) {
      showError(
        isNetworkFailure(e)
          ? t("common.documents.downloadOffline")
          : e instanceof ApiError && e.status === 404
            ? t("common.documents.downloadGone")
            : t("common.documents.downloadFailed"),
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <ul aria-label={label} className="flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
      {documents.map((doc) => {
        const KindIcon = KIND_ICON[docKind(doc.originalName, doc.mimeType)];
        return (
          <li key={doc.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3">
            <KindIcon aria-hidden="true" className="size-7 shrink-0 text-primary" />
            <span className="min-w-[min(10rem,100%)] flex-1">
              <span className="block text-base font-semibold break-all">{doc.originalName}</span>
              {doc.sizeBytes ? <span className="block text-sm text-muted-foreground">{size(doc.sizeBytes)}</span> : null}
            </span>
            <span className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => download(doc)} disabled={busy === doc.id} aria-label={t("common.documents.downloadNamed", { name: doc.originalName })}>
                {busy === doc.id ? <IconLoader2 aria-hidden="true" className="animate-spin" /> : <IconDownload aria-hidden="true" />}
                {t("common.documents.download")}
              </Button>
              {onRemove && (
                <Button
                  variant="ghost"
                 
                  disabled={busy === doc.id}
                  aria-label={t("common.documents.removeNamed", { name: doc.originalName })}
                  onClick={async () => {
                    setBusy(doc.id);
                    try {
                      await onRemove(doc);
                    } finally {
                      setBusy(null);
                    }
                  }}
                >
                  <IconTrash aria-hidden="true" />
                  {t("common.actions.remove")}
                </Button>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export interface PickedFile {
  key: string;
  file: File;
  problem: DocProblem | null;
  /** 0–1 while uploading. */
  progress: number | null;
  state: "waiting" | "uploading" | "done" | "failed";
  error?: string | null;
}

let seq = 0;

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
 * Lets the user pick documents. Problems (type, size) show right away in plain
 * words; the caller uploads and reports progress through `files`.
 */
export function DocumentPicker({
  files,
  onChange,
  max,
  already = 0,
  disabled,
  onRetry,
  legend,
  hint,
}: {
  files: PickedFile[];
  onChange: (files: PickedFile[]) => void;
  /** Most documents allowed in total (including `already` uploaded ones). */
  max: number;
  already?: number;
  disabled?: boolean;
  onRetry?: (file: PickedFile) => void;
  legend: string;
  hint?: string;
}) {
  const t = useT();
  const size = useSize();
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const usable = files.filter((f) => !f.problem && f.state !== "failed").length;
  const room = Math.max(0, max - already - usable);

  const problemText = (p: DocProblem) =>
    p === "size" ? t("common.documents.tooBig") : p === "empty" ? t("common.documents.empty") : t("common.documents.wrongType");

  const add = (list: FileList | null) => {
    if (!list) return;
    const picked = Array.from(list).map<PickedFile>((file) => ({ key: `f${++seq}`, file, problem: checkDocument(file), progress: null, state: "waiting" }));
    let free = room;
    const accepted = picked.map((p) => {
      if (p.problem) return p;
      if (free <= 0) return { ...p, state: "failed" as const, error: t("common.documents.tooMany") };
      free -= 1;
      return p;
    });
    onChange([...files, ...accepted]);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={`${id}-hint`}>
      <legend className="mb-1 text-base font-semibold">{legend}</legend>
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">
        {hint ?? t("common.documents.hint", { count: max })}
      </p>
      <input
        ref={inputRef}
        id={`${id}-input`}
        type="file"
        multiple
        accept={DOC_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => add(e.target.files)}
      />
      {files.length > 0 && (
        <ul className="flex flex-col gap-2" aria-live="polite">
          {files.map((p) => {
            const KindIcon = KIND_ICON[docKind(p.file.name, p.file.type)];
            const bad = !!p.problem || p.state === "failed";
            return (
              <li key={p.key} className={cn("flex flex-col gap-2 rounded-xl border bg-card p-3", bad ? "border-destructive" : "border-border")}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <KindIcon aria-hidden="true" className="size-6 shrink-0 text-primary" />
                  <span className="min-w-[min(9rem,100%)] flex-1">
                    <span className="block text-base font-semibold break-all">{p.file.name}</span>
                    <span className="block text-sm text-muted-foreground">{size(p.file.size)}</span>
                  </span>
                  {p.state !== "uploading" && p.state !== "done" && (
                    <Button
                      type="button"
                      variant="ghost"
                     
                      disabled={disabled}
                      aria-label={t("common.documents.removeNamed", { name: p.file.name })}
                      onClick={() => onChange(files.filter((x) => x.key !== p.key))}
                    >
                      <IconTrash aria-hidden="true" />
                      {t("common.actions.remove")}
                    </Button>
                  )}
                </div>
                {p.state === "uploading" && (
                  <div className="flex flex-col gap-1">
                    <div
                      role="progressbar"
                      aria-label={t("common.documents.uploadingNamed", { name: p.file.name })}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round((p.progress ?? 0) * 100)}
                      className="h-3 w-full overflow-hidden rounded-full bg-muted"
                    >
                      <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${Math.round((p.progress ?? 0) * 100)}%` }} />
                    </div>
                    <p className="text-sm text-muted-foreground">{t("common.documents.uploading", { percent: Math.round((p.progress ?? 0) * 100) })}</p>
                  </div>
                )}
                {p.state === "done" && <p className="text-sm font-semibold text-success-ink">{t("common.documents.uploaded")}</p>}
                {p.problem && <p className="text-sm font-semibold text-destructive">{problemText(p.problem)}</p>}
                {!p.problem && p.state === "failed" && (
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-destructive">{p.error || t("common.documents.uploadFailed")}</p>
                    {onRetry && (
                      <Button type="button" variant="outline" onClick={() => onRetry(p)} disabled={disabled}>
                        <IconRefresh aria-hidden="true" />
                        {t("common.actions.tryAgain")}
                      </Button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Button type="button" variant="outline" className="w-full sm:w-auto sm:self-start" disabled={disabled || room <= 0} onClick={() => inputRef.current?.click()}>
        <IconPaperclip aria-hidden="true" />
        {room <= 0 ? t("common.documents.full", { count: max }) : t("common.documents.add")}
      </Button>
    </fieldset>
  );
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

/**
 * Secure document upload (with progress) and download for requests for quotes.
 *
 * Downloads never use a raw public URL: the file is fetched from the
 * authorized endpoint (`/marketplace/documents/:id/download`, session cookie
 * sent with `credentials: "include"`), turned into a blob and saved. A 401
 * refreshes the session once and retries, like every other API call.
 */
import { ApiError, NetworkError, refreshAccessToken } from "@/lib/api-client";
import { apiUrl } from "@/lib/config";

/** What the server accepts (PARITY_CONTRACT_MARKETPLACE §1); checked again from the file content on the server. */
export const DOC_EXTENSIONS = ["pdf", "doc", "docx", "xls", "xlsx", "csv", "jpg", "jpeg", "png", "webp"] as const;
export const DOC_MAX_BYTES = 10 * 1024 * 1024;
export const DOC_ACCEPT = [
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".csv",
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
].join(",");

export type DocProblem = "type" | "size" | "empty";

/** Why a picked file cannot be sent, or null when it looks fine. */
export function checkDocument(file: File): DocProblem | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!(DOC_EXTENSIONS as readonly string[]).includes(ext)) return "type";
  if (file.size === 0) return "empty";
  if (file.size > DOC_MAX_BYTES) return "size";
  return null;
}

/** Document kind for the icon: pdf / word / sheet / image / other. */
export function docKind(name: string, mimeType?: string | null): "pdf" | "word" | "sheet" | "image" | "other" {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const mime = (mimeType ?? "").toLowerCase();
  if (ext === "pdf" || mime.includes("pdf")) return "pdf";
  if (ext === "doc" || ext === "docx" || mime.includes("word")) return "word";
  if (["xls", "xlsx", "csv"].includes(ext) || mime.includes("sheet") || mime.includes("excel") || mime.includes("csv")) return "sheet";
  if (["jpg", "jpeg", "png", "webp"].includes(ext) || mime.startsWith("image/")) return "image";
  return "other";
}

function messageOf(body: unknown, status: number): string {
  if (body && typeof body === "object") {
    const m = (body as { message?: unknown }).message;
    if (Array.isArray(m)) return m.join(", ");
    if (typeof m === "string" && m) return m;
  }
  return status === 413 ? "File too large" : "Upload failed";
}

function sendOnce<T>(path: string, file: File, onProgress?: (fraction: number) => void, signal?: AbortSignal): Promise<{ status: number; body: unknown }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", apiUrl(path));
    xhr.withCredentials = true;
    xhr.responseType = "text";
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.min(1, e.loaded / e.total));
    };
    xhr.onload = () => {
      let body: unknown = {};
      try {
        body = xhr.responseText ? JSON.parse(xhr.responseText) : {};
      } catch {
        body = {};
      }
      resolve({ status: xhr.status, body: body as T });
    };
    xhr.onerror = () => reject(new NetworkError());
    xhr.onabort = () => reject(new DOMException("Aborted", "AbortError"));
    signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    const form = new FormData();
    form.append("file", file);
    xhr.send(form);
  });
}

/** Uploads one file (multipart field `file`) and returns the server's `data`. Throws ApiError (413 = too big). */
export async function uploadWithProgress<T>(path: string, file: File, onProgress?: (fraction: number) => void, signal?: AbortSignal): Promise<T> {
  let res = await sendOnce<T>(path, file, onProgress, signal);
  if (res.status === 401 && (await refreshAccessToken())) {
    onProgress?.(0);
    res = await sendOnce<T>(path, file, onProgress, signal);
  }
  if (res.status < 200 || res.status >= 300) throw new ApiError(messageOf(res.body, res.status), res.status);
  const body = res.body as { data?: T } | T;
  return (body && typeof body === "object" && "data" in (body as object) ? (body as { data: T }).data : body) as T;
}

/** The API path of a document's download (accepts the contract's `/api/v1/...` form or a bare id). */
function downloadPath(doc: { id: string; downloadUrl?: string | null }): string {
  const url = doc.downloadUrl ?? "";
  const m = url.match(/\/marketplace\/documents\/[^/]+\/download/);
  return m ? m[0] : `/marketplace/documents/${encodeURIComponent(doc.id)}/download`;
}

/** Fetches a document through the authorized endpoint and saves it under its original name. */
export async function downloadDocument(doc: { id: string; originalName: string; downloadUrl?: string | null }): Promise<void> {
  const url = apiUrl(downloadPath(doc));
  const get = async () => {
    try {
      return await fetch(url, { credentials: "include" });
    } catch {
      throw new NetworkError();
    }
  };
  let res = await get();
  if (res.status === 401 && (await refreshAccessToken())) res = await get();
  if (!res.ok) throw new ApiError(res.status === 404 ? "Document not found" : "Download failed", res.status);
  const blob = await res.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = doc.originalName || "document";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

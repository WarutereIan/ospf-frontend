/**
 * Photos at the centre: take one with the camera or pick from the phone, each
 * uploaded at once to POST /upload/image (the server keeps the URL with the
 * stock movement). Thumbnails can be removed before saving. At most 6.
 */
import { useRef, useState } from "react";
import { IconCamera, IconPhoto, IconX } from "@tabler/icons-react";
import { useT } from "@/i18n";
import { getImageFullUrl } from "@/services/uploadService";
import { apiPostFormData } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { InlineError, useErrorText } from "@/components/ops/kit";
import "@/i18n/ns/ops";

const MAX_PHOTOS = 6;

/** POST /upload/image without the global error toast (the picker shows its own error). */
async function uploadImage(file: File): Promise<{ url: string }> {
  const form = new FormData();
  form.append("file", file);
  const r = await apiPostFormData<{ url?: string }>("/upload/image", form, { showErrorToast: false });
  if (!r?.url) throw new Error("upload failed");
  return { url: r.url };
}
const MAX_BYTES = 10 * 1024 * 1024;

export function PhotoPicker({ value, onChange, label }: { value: string[]; onChange: (urls: string[]) => void; label?: string }) {
  const t = useT();
  const errorText = useErrorText();
  const cameraRef = useRef<HTMLInputElement>(null);
  const pickRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const room = MAX_PHOTOS - value.length;

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setError(null);
    const chosen = Array.from(files).slice(0, Math.max(0, room));
    const tooBig = chosen.filter((f) => f.size > MAX_BYTES || !f.type.startsWith("image/"));
    if (tooBig.length) setError(t("ops.aggregation.photos.tooBig"));
    const ok = chosen.filter((f) => f.size <= MAX_BYTES && f.type.startsWith("image/"));
    if (!ok.length) return;
    setUploading((n) => n + ok.length);
    const urls: string[] = [];
    for (const file of ok) {
      try {
        urls.push((await uploadImage(file)).url);
      } catch (e) {
        setError(errorText(e, "ops.aggregation.photos.uploadFailed"));
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (urls.length) onChange([...value, ...urls].slice(0, MAX_PHOTOS));
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p className="text-base font-semibold">
        {label ?? t("ops.aggregation.photos.label")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
      </p>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={t("ops.aggregation.photos.added", { count: value.length })}>
          {value.map((url, i) => (
            <li key={url} className="relative">
              <img src={getImageFullUrl(url)} alt={t("ops.aggregation.photos.photoN", { n: i + 1 })} className="size-20 rounded-lg border border-border object-cover" />
              <button
                type="button"
                aria-label={t("ops.aggregation.photos.remove", { n: i + 1 })}
                onClick={() => onChange(value.filter((u) => u !== url))}
                className="absolute -top-2 -right-2 flex size-12 items-center justify-center"
              >
                <span className="flex size-7 items-center justify-center rounded-full bg-foreground text-background">
                  <IconX aria-hidden="true" className="size-4" />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {room > 0 && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="button" variant="outline" className="w-full sm:w-auto" disabled={uploading > 0} onClick={() => cameraRef.current?.click()}>
            <IconCamera aria-hidden="true" />
            {t("ops.aggregation.photos.take")}
          </Button>
          <Button type="button" variant="outline" className="w-full sm:w-auto" disabled={uploading > 0} onClick={() => pickRef.current?.click()}>
            <IconPhoto aria-hidden="true" />
            {t("ops.aggregation.photos.choose")}
          </Button>
        </div>
      )}
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          void add(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={pickRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          void add(e.target.files);
          e.target.value = "";
        }}
      />
      {uploading > 0 && (
        <p role="status" className="text-base text-muted-foreground">
          {t("ops.aggregation.photos.uploading")}
        </p>
      )}
      <p className="text-sm text-muted-foreground">{t("ops.aggregation.photos.hint", { max: MAX_PHOTOS })}</p>
      <InlineError>{error}</InlineError>
    </div>
  );
}

/** Read-only thumbnails (open the full photo in a new tab). */
export function PhotoStrip({ photos, label }: { photos: string[] | null | undefined; label?: string }) {
  const t = useT();
  if (!photos?.length) return null;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p className="text-sm text-muted-foreground">{label ?? t("ops.aggregation.photos.label")}</p>
      <ul className="flex flex-wrap gap-2">
        {photos.map((url, i) => (
          <li key={url}>
            <a href={getImageFullUrl(url)} target="_blank" rel="noreferrer" className="block rounded-lg focus-visible:ring-2 focus-visible:ring-primary">
              <img src={getImageFullUrl(url)} alt={t("ops.aggregation.photos.photoN", { n: i + 1 })} className="size-16 rounded-lg border border-border object-cover" loading="lazy" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Optional photos (proof of delivery, product pictures): take or choose up to `max` photos; each
 * uploads right away (POST /upload/image) and shows as a thumbnail with a Remove button.
 * `onBusyChange` lets the form wait for uploads before saving.
 */
import { useId, useState } from "react";
import { IconCamera, IconX } from "@tabler/icons-react";
import { useT } from "@/i18n";
import { getImageFullUrl, uploadImage } from "@/services/uploadService";
import { Button } from "@/components/ui/button";
import { InlineError } from "@/components/ops/kit";
import "@/i18n/ns/ops";

const MAX_BYTES = 10 * 1024 * 1024;

export function PhotoPicker({
  value,
  onChange,
  max = 6,
  label,
  hint,
  onBusyChange,
}: {
  value: string[];
  onChange: (urls: string[]) => void;
  max?: number;
  label: string;
  hint?: string;
  onBusyChange?: (busy: boolean) => void;
}) {
  const t = useT();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const setUploading = (b: boolean) => {
    setBusy(b);
    onBusyChange?.(b);
  };
  const pick = async (files: FileList | null) => {
    if (!files?.length) return;
    setError(null);
    const room = max - value.length;
    const chosen = Array.from(files).slice(0, room);
    if (chosen.some((f) => f.size > MAX_BYTES)) return setError(t("ops.transport.photo.photoTooBig"));
    setUploading(true);
    const urls: string[] = [];
    try {
      for (const file of chosen) urls.push((await uploadImage(file)).url);
    } catch {
      setError(t("ops.transport.photo.photoUploadFailed"));
    } finally {
      if (urls.length) onChange([...value, ...urls]);
      setUploading(false);
    }
  };
  return (
    <div className="flex flex-col gap-2">
      <span className="text-base font-semibold" id={`${id}-label`}>
        {label} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
      </span>
      {hint && <span className="text-sm text-muted-foreground">{hint}</span>}
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-labelledby={`${id}-label`}>
          {value.map((src, i) => (
            <li key={src} className="relative">
              <img src={getImageFullUrl(src)} alt={t("ops.transport.photo.photoN", { n: i + 1 })} className="size-24 rounded-lg border border-border object-cover" />
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="absolute -top-2 -right-2 bg-card"
                aria-label={t("ops.transport.photo.removePhotoN", { n: i + 1 })}
                onClick={() => onChange(value.filter((x) => x !== src))}
              >
                <IconX aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {value.length < max && (
        <label
          htmlFor={id}
          className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-input/60 bg-card px-5 text-base font-semibold hover:bg-accent focus-within:ring-2 focus-within:ring-ring md:w-auto md:self-start"
        >
          <IconCamera aria-hidden="true" className="size-5" />
          {busy ? t("ops.transport.photo.photoUploading") : value.length ? t("ops.transport.photo.addAnotherPhoto") : t("ops.transport.photo.addPhoto")}
          <input id={id} type="file" accept="image/*" multiple={max > 1} className="sr-only" disabled={busy} onChange={(e) => { void pick(e.target.files); e.target.value = ""; }} />
        </label>
      )}
      <InlineError>{error}</InlineError>
    </div>
  );
}

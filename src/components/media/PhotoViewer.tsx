/**
 * Full-screen photo viewer (audit round 3: the lead farmer could not enlarge
 * produce photos). Opens on a tap, shows "1 of 3", swipes left/right on phones,
 * arrow keys and 48 px Previous / Next buttons elsewhere; Esc or Close returns
 * focus to the photo that opened it (base-ui Dialog handles the focus trap).
 */
import { useEffect, useRef, useState } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { IconChevronLeft, IconChevronRight, IconX } from "@tabler/icons-react";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

export interface ViewerPhoto {
  src: string;
  alt: string;
}

export function PhotoViewer({ photos, index, onIndex, onClose }: { photos: ViewerPhoto[]; index: number | null; onIndex: (i: number) => void; onClose: () => void }) {
  const t = useT();
  const startX = useRef<number | null>(null);
  const [dragX, setDragX] = useState(0);
  const open = index !== null && photos.length > 0;
  const i = index ?? 0;
  const n = photos.length;
  const go = (d: number) => onIndex((i + d + n) % n);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") onIndex((i + 1) % n);
      if (e.key === "ArrowLeft") onIndex((i - 1 + n) % n);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, i, n, onIndex]);

  if (!open) return null;
  const photo = photos[i];
  return (
    <DialogPrimitive.Root open onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/90" />
        <DialogPrimitive.Popup
          aria-label={t("common.photoViewer.label")}
          className="fixed inset-0 z-50 flex flex-col text-white outline-none"
        >
          <div className="flex items-center justify-between gap-2 px-3 pt-[max(0.5rem,env(safe-area-inset-top))]">
            <p aria-live="polite" className="text-base font-semibold tabular-nums">
              {t("common.photoViewer.count", { current: i + 1, total: n })}
            </p>
            <DialogPrimitive.Close
              aria-label={t("common.actions.close")}
              className="flex size-12 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white"
            >
              <IconX aria-hidden="true" className="size-6" />
            </DialogPrimitive.Close>
          </div>
          <div
            className="relative flex min-h-0 flex-1 touch-pan-y items-center justify-center overflow-hidden px-2"
            onPointerDown={(e) => {
              startX.current = e.clientX;
            }}
            onPointerMove={(e) => {
              if (startX.current !== null) setDragX(e.clientX - startX.current);
            }}
            onPointerUp={(e) => {
              if (startX.current === null) return;
              const dx = e.clientX - startX.current;
              startX.current = null;
              setDragX(0);
              if (n > 1 && Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
            }}
            onPointerCancel={() => {
              startX.current = null;
              setDragX(0);
            }}
          >
            <img
              key={photo.src}
              src={photo.src}
              alt={photo.alt}
              draggable={false}
              className="max-h-full max-w-full rounded-lg object-contain select-none"
              style={{ transform: dragX ? `translateX(${dragX}px)` : undefined }}
            />
          </div>
          {n > 1 && (
            <div className="flex items-center justify-between gap-3 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
              <button
                type="button"
                onClick={() => go(-1)}
                className="flex min-h-12 items-center gap-1 rounded-full bg-white/10 px-4 text-base font-semibold hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white"
              >
                <IconChevronLeft aria-hidden="true" className="size-6" />
                {t("common.photoViewer.previous")}
              </button>
              <div aria-hidden="true" className="flex gap-1.5">
                {photos.map((p, k) => (
                  <span key={p.src + k} className={cn("size-2 rounded-full", k === i ? "bg-white" : "bg-white/40")} />
                ))}
              </div>
              <button
                type="button"
                onClick={() => go(1)}
                className="flex min-h-12 items-center gap-1 rounded-full bg-white/10 px-4 text-base font-semibold hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white"
              >
                {t("common.photoViewer.next")}
                <IconChevronRight aria-hidden="true" className="size-6" />
              </button>
            </div>
          )}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

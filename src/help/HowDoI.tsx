/**
 * "How do I…?" link for busy screens. Opens the guides for this screen in a
 * sheet, without leaving the screen. Tiny on purpose: the guides, search and
 * pictures load only when it is pressed.
 *
 *   <HowDoI guides={["answer-order", "confirm-payment"]} />
 */
import "@/i18n/ns/help";
import { lazy, Suspense, useRef, useState } from "react";
import { IconHelpCircle } from "@tabler/icons-react";
import { useT } from "@/i18n";
import { Sheet } from "@/components/ui/sheet";
import { SkeletonText } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const ContextHelpPanel = lazy(() => import("./ContextHelpPanel"));

export function HowDoI({ guides, className }: { guides: string[]; className?: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={opener}
        type="button"
        data-help-link={guides[0]}
        onClick={() => setOpen(true)}
        className={cn(
          "-ml-2 mb-3 inline-flex min-h-12 w-fit items-center gap-2 rounded-lg px-2 text-base font-semibold text-primary underline-offset-4 hover:bg-accent hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring",
          className,
        )}
      >
        <IconHelpCircle aria-hidden="true" className="size-5" />
        {t("help.howDoI")}
      </button>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title={t("help.howDoITitle")}
        finalFocus={opener}
        className="md:inset-x-auto md:right-4 md:bottom-4 md:left-auto md:w-[min(40rem,calc(100vw-2rem))] md:rounded-xl"
      >
        {open ? (
          <Suspense fallback={<div className="p-4"><SkeletonText lines={5} /></div>}>
            <ContextHelpPanel guides={guides} onClose={() => setOpen(false)} />
          </Suspense>
        ) : null}
      </Sheet>
    </>
  );
}

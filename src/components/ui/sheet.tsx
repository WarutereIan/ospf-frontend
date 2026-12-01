import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { IconX } from "@tabler/icons-react"

import { cn } from "@/lib/utils"
import { useT } from "@/i18n"

interface SheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Accessible (and visible) title of the sheet. */
  title: string
  /** `bottom` (phone "More" menu, step sheets) or `left` (navigation drawer). */
  side?: "bottom" | "left"
  children: React.ReactNode
  className?: string
  /** Element to focus when the sheet closes (defaults to the opener). */
  finalFocus?: React.RefObject<HTMLElement | null>
}

/**
 * Modal sheet. Focus is trapped inside while open, Escape and the backdrop
 * close it, and when closed it is unmounted (nothing hidden stays focusable).
 */
export function Sheet({ open, onOpenChange, title, side = "bottom", children, className, finalFocus }: SheetProps) {
  const t = useT()
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/50 transition-opacity duration-150 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <DialogPrimitive.Popup
          finalFocus={finalFocus}
          className={cn(
            "fixed z-50 flex flex-col bg-card text-card-foreground shadow-xl outline-none transition-transform duration-200 ease-out",
            side === "bottom" &&
              "inset-x-0 bottom-0 max-h-[85dvh] rounded-t-xl pb-[env(safe-area-inset-bottom)] data-[ending-style]:translate-y-full data-[starting-style]:translate-y-full",
            side === "left" &&
              "inset-y-0 left-0 w-[min(20rem,85vw)] data-[ending-style]:-translate-x-full data-[starting-style]:-translate-x-full",
            className
          )}
        >
          <div className="flex min-h-14 items-center justify-between gap-2 border-b border-border py-1 pr-1 pl-4">
            <DialogPrimitive.Title className="text-lg font-bold">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label={t("common.actions.close")}
              className="flex size-12 items-center justify-center rounded-lg text-foreground hover:bg-muted"
            >
              <IconX aria-hidden="true" className="size-6" />
            </DialogPrimitive.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

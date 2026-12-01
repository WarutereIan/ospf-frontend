import type { ReactNode } from "react"
import type { Icon } from "@tabler/icons-react"
import { IconInbox, IconWifiOff } from "@tabler/icons-react"
import { useOnlineStatus } from "@/hooks/useOnlineStatus"
import { cn } from "@/lib/utils"
import { useT } from "@/i18n"

interface EmptyStateProps {
  /** Plain words: what is missing ("No orders yet"). Defaults to a generic title. */
  title?: string
  /** What will make something appear, or what to do next. */
  description?: string
  icon?: Icon
  /** Usually one <Button> (full width on phones). */
  action?: ReactNode
  className?: string
  /**
   * While the device is offline an empty list is most likely "not loaded", so
   * the state says "Couldn't load — you're offline" instead (default true).
   * Pass false for lists that really are known to be empty.
   */
  offlineAware?: boolean
}

/** Empty list/screen: icon on a soft tint, a title, one sentence, one action. */
export function EmptyState({ title, description, icon, action, className, offlineAware = true }: EmptyStateProps) {
  const t = useT()
  const online = useOnlineStatus()
  if (offlineAware && !online) {
    title = t("common.empty.offlineTitle")
    description = t("common.empty.offlineBody")
    icon = IconWifiOff
    action = undefined
  }
  const IconComponent = icon ?? IconInbox
  return (
    <div
      data-slot="empty-state"
      className={cn("flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-card px-4 py-10 text-center", className)}
    >
      <span className="flex size-14 items-center justify-center rounded-full bg-brand-orange-tint">
        <IconComponent aria-hidden="true" className="size-7 text-brand-orange" stroke={1.75} />
      </span>
      <p className="text-lg font-bold text-foreground">{title ?? t("common.empty.title")}</p>
      {(description ?? (!title ? t("common.empty.body") : undefined)) && (
        <p className="max-w-prose text-base text-muted-foreground">{description ?? t("common.empty.body")}</p>
      )}
      {action && <div className="mt-2 flex w-full flex-col items-stretch gap-2 sm:w-auto sm:flex-row">{action}</div>}
    </div>
  )
}

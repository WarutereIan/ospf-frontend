import { createElement } from "react"
import type { Icon } from "@tabler/icons-react"
import { cn } from "@/lib/utils"
import { useT } from "@/i18n"
import { statusMeta, toneIcon, type StatusKind, type StatusTone } from "@/lib/status"

const TONE_CLASS: Record<StatusTone, string> = {
  success: "bg-success-tint text-success-ink [&>svg]:text-success",
  warning: "bg-warning-tint text-warning-ink [&>svg]:text-warning",
  danger: "bg-destructive-tint text-destructive-ink [&>svg]:text-destructive",
  info: "bg-info-tint text-info-ink [&>svg]:text-info",
  neutral: "bg-muted text-foreground [&>svg]:text-muted-foreground",
}

type ChipBaseProps = {
  size?: "sm" | "md"
  className?: string
}

type ExplicitChipProps = ChipBaseProps & {
  /** Already translated text. Status is never colour-only. */
  label: string
  tone: StatusTone
  /** Defaults to the tone's icon. Pass `null` for no icon. */
  icon?: Icon | null
  kind?: never
  status?: never
}

type StatusKindChipProps = ChipBaseProps & {
  /** Which vocabulary to use (see src/lib/status.ts). */
  kind: StatusKind
  /** Backend status, any case: "ORDER_PLACED", "order_placed". */
  status: string | null | undefined
  label?: never
  tone?: never
  icon?: never
}

export type StatusChipProps = ExplicitChipProps | StatusKindChipProps

/**
 * Status pill: tinted background, ≥7:1 text, an icon and a text label.
 *
 *   <StatusChip kind="farmerOrder" status={order.status} />
 *   <StatusChip tone="success" label={t("status.payment.CONFIRMED_BY_FARMER")} />
 */
export function StatusChip(props: StatusChipProps) {
  const t = useT()
  const { size = "md", className } = props
  let label: string
  let tone: StatusTone
  let IconComponent: Icon | null
  if (props.kind) {
    const meta = statusMeta(props.kind, props.status)
    label = t.dynamic(meta.labelKey, undefined, t("status.unknown"))
    tone = meta.tone
    IconComponent = meta.icon
  } else {
    label = props.label
    tone = props.tone
    IconComponent = props.icon === undefined ? toneIcon(tone) : props.icon
  }
  return (
    <span
      data-slot="status-chip"
      data-tone={tone}
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-full font-semibold leading-tight",
        size === "md" ? "min-h-8 px-3 py-1 text-sm" : "min-h-7 px-2.5 py-0.5 text-sm",
        TONE_CLASS[tone],
        className
      )}
    >
      {IconComponent && createElement(IconComponent, { "aria-hidden": true, className: "size-4 shrink-0", stroke: 2.25 })}
      <span className="min-w-0">{label}</span>
    </span>
  )
}

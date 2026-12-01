import { cn } from "@/lib/utils"
import { useFormat } from "@/i18n"

const SIZE_CLASS = {
  sm: "text-base",
  md: "text-xl",
  lg: "text-2xl",
  xl: "text-[1.75rem] leading-tight",
} as const

type DisplaySize = keyof typeof SIZE_CLASS

interface AmountProps {
  /** sm 16 px (inline), md 20 px (default), lg 24 px, xl 28 px. */
  size?: DisplaySize
  className?: string
  /** Optional caption read before the value, e.g. "Total". */
  label?: string
}

/**
 * Money in KSh, bold tabular numerals, foreground colour (17:1):
 * `<Money amount={3850} />` → "KSh 3,850". `perKg` → "KSh 45 per kg".
 */
export function Money({
  amount,
  perKg = false,
  size = "md",
  className,
  label,
}: AmountProps & { amount: number | string | null | undefined; perKg?: boolean }) {
  const f = useFormat()
  const text = perKg ? f.pricePerKg(amount) : f.money(amount)
  return (
    <span data-numeric className={cn("font-bold tabular-nums text-foreground", SIZE_CLASS[size], className)}>
      {label && <span className="sr-only">{label}: </span>}
      {text}
    </span>
  )
}

/** Weight in kg, bold tabular numerals: `<Quantity kg={120} />` → "120 kg". */
export function Quantity({ kg, size = "md", className, label }: AmountProps & { kg: number | string | null | undefined }) {
  const f = useFormat()
  return (
    <span data-numeric className={cn("font-bold tabular-nums text-foreground", SIZE_CLASS[size], className)}>
      {label && <span className="sr-only">{label}: </span>}
      {f.kg(kg)}
    </span>
  )
}

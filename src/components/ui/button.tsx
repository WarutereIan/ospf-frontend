import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import type { ComponentProps } from "react"

import { cn } from "@/lib/utils"

/**
 * Buttons (DESIGN.md): 48 px tall on phones (`sm` 44 px), 10 px radius, labels
 * may wrap instead of being clipped. Primary actions on phones are full width:
 * pass `className="w-full md:w-auto"`.
 *
 * Icon-only sizes (`icon`, `icon-sm`, `icon-lg`, `icon-xs`) REQUIRE an
 * accessible name: `aria-label` (or `aria-labelledby`). TypeScript enforces it.
 */
const buttonVariants = cva(
  "group/button inline-flex max-w-full shrink-0 select-none items-center justify-center gap-2 rounded-lg border border-transparent bg-clip-padding text-center text-base font-semibold leading-tight transition-colors disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-hover",
        outline: "border-input/60 bg-card text-foreground hover:bg-accent aria-expanded:bg-accent",
        secondary: "bg-secondary text-secondary-foreground hover:bg-[#D3EAD6] aria-expanded:bg-[#D3EAD6]",
        ghost: "text-foreground hover:bg-muted aria-expanded:bg-muted",
        destructive: "bg-destructive text-destructive-foreground hover:bg-[#991B1B]",
        "destructive-outline": "border-destructive bg-card text-destructive hover:bg-destructive-tint",
        success: "bg-success text-success-foreground hover:bg-[#14532D]",
        link: "text-primary underline underline-offset-4 hover:text-primary-hover",
      },
      size: {
        default: "min-h-12 px-5 py-2 md:min-h-10 md:px-4",
        sm: "min-h-11 px-4 py-1.5 text-sm md:min-h-9 md:px-3",
        /** @deprecated Too small for touch; renders like `sm`. */
        xs: "min-h-11 px-3 py-1 text-sm md:min-h-8 md:px-2.5 [&_svg:not([class*='size-'])]:size-4",
        lg: "min-h-14 px-6 py-3 text-lg md:min-h-12",
        icon: "size-12 md:size-10",
        "icon-sm": "size-11 md:size-9",
        /** @deprecated Too small for touch; renders like `icon-sm` on phones. */
        "icon-xs": "size-11 md:size-8 [&_svg:not([class*='size-'])]:size-4",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

type ButtonVariant = VariantProps<typeof buttonVariants>["variant"]
type TextSize = "default" | "sm" | "lg" | "xs" | null | undefined
type IconSize = "icon" | "icon-sm" | "icon-lg" | "icon-xs"

type ButtonBaseProps = ComponentProps<typeof ButtonPrimitive> & {
  variant?: ButtonVariant
  /** Accepted for shadcn compatibility; base-ui uses the `render` prop instead. */
  asChild?: boolean
}

export type ButtonProps = ButtonBaseProps &
  (
    | { size?: TextSize }
    | { size: IconSize; "aria-label": string }
    | { size: IconSize; "aria-labelledby": string }
  )

function Button({ className, variant = "default", size = "default", asChild, ...props }: ButtonProps) {
  void asChild
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export { Button, buttonVariants }

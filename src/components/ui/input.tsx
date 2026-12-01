import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@/lib/utils"
import { useFieldControlProps } from "@/components/ui/field-context"

/**
 * Text input: 48 px tall, 16 px text (no zoom on phones), 4.8:1 outline.
 * Inside <Field> it is labelled automatically; outside, pass `id` + <Label htmlFor>
 * or `aria-label`.
 */
const inputClassName =
  "h-12 min-h-12 w-full min-w-0 rounded-lg border border-input bg-card px-3 py-2 text-base text-foreground transition-colors placeholder:text-[#6B7280] focus-visible:border-ring aria-invalid:border-destructive aria-invalid:border-2 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60 file:inline-flex file:h-8 file:border-0 file:bg-transparent file:text-sm file:font-semibold file:text-foreground"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  const a11y = useFieldControlProps(props)
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(inputClassName, className)}
      {...props}
      {...a11y}
    />
  )
}

export { Input }

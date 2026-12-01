import * as React from "react"

import { cn } from "@/lib/utils"
import { useFieldControlProps } from "@/components/ui/field-context"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  const a11y = useFieldControlProps(props)
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex min-h-24 w-full field-sizing-content resize-y rounded-lg border border-input bg-card px-3 py-3 text-base text-foreground transition-colors placeholder:text-[#6B7280] focus-visible:border-ring aria-invalid:border-2 aria-invalid:border-destructive disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60",
        className
      )}
      {...props}
      {...a11y}
    />
  )
}

export { Textarea }

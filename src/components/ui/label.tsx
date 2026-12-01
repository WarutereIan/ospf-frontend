import * as React from "react"

import { cn } from "@/lib/utils"
import { useFieldContext } from "@/components/ui/field-context"

/** Form label: 16 px semibold on phones. Inside <Field>, `htmlFor` is filled in. */
function Label({ className, htmlFor, ...props }: React.ComponentProps<"label">) {
  const field = useFieldContext()
  return (
    <label
      data-slot="label"
      htmlFor={htmlFor ?? field?.controlId}
      className={cn(
        "flex select-none items-center gap-2 text-base font-semibold leading-snug md:text-sm group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

export { Label }

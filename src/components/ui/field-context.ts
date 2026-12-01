import { createContext, useContext, useLayoutEffect } from "react"

/**
 * Wiring shared by <Field> and the controls inside it, so every input gets a
 * programmatic label and description without hand-written ids:
 *
 *   <Field>
 *     <FieldLabel>Phone number</FieldLabel>
 *     <Input />                      ← id, aria-describedby, aria-invalid filled in
 *     <FieldDescription>…</FieldDescription>
 *     <FieldError>…</FieldError>
 *   </Field>
 *
 * Explicit ids still work: an `id` on the control is picked up by the label.
 */
export interface FieldContextValue {
  controlId: string
  descriptionId: string
  errorId: string
  hasDescription: boolean
  hasError: boolean
  registerControlId: (id: string | undefined) => void
  setHasDescription: (value: boolean) => void
  setHasError: (value: boolean) => void
}

export const FieldContext = createContext<FieldContextValue | null>(null)

export function useFieldContext(): FieldContextValue | null {
  return useContext(FieldContext)
}

/**
 * Props a form control should spread (its own props win):
 * `const a11y = useFieldControlProps(props)` → { id, "aria-describedby", "aria-invalid" }.
 */
export function useFieldControlProps(props: {
  id?: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean | "true" | "false" | "grammar" | "spelling"
}) {
  const ctx = useFieldContext()
  const explicitId = props.id
  const register = ctx?.registerControlId
  useLayoutEffect(() => {
    if (register && explicitId) register(explicitId)
  }, [register, explicitId])
  if (!ctx) return {}
  const describedBy =
    [props["aria-describedby"], ctx.hasDescription ? ctx.descriptionId : null, ctx.hasError ? ctx.errorId : null]
      .filter(Boolean)
      .join(" ") || undefined
  return {
    id: explicitId ?? ctx.controlId,
    "aria-describedby": describedBy,
    "aria-invalid": props["aria-invalid"] ?? (ctx.hasError ? true : undefined),
  }
}

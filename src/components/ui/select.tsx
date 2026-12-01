import * as React from "react"
import { Select as SelectPrimitive } from "@base-ui/react/select"

import { cn } from "@/lib/utils"
import { IconSelector, IconCheck, IconChevronUp, IconChevronDown } from "@tabler/icons-react"
import { useFieldControlProps } from "@/components/ui/field-context"

type SelectItemsMap = ReadonlyArray<{ value: unknown; label: React.ReactNode }>

const SelectItemsContext = React.createContext<SelectItemsMap | Record<string, React.ReactNode> | undefined>(undefined)

function labelFor(items: SelectItemsMap | Record<string, React.ReactNode> | undefined, value: unknown): React.ReactNode {
  if (!items) return String(value)
  if (Array.isArray(items)) {
    const hit = (items as SelectItemsMap).find((i) => i.value === value)
    return hit ? hit.label : String(value)
  }
  const map = items as Record<string, React.ReactNode>
  return map[String(value)] ?? String(value)
}

/**
 * Collects `<SelectItem value>label</SelectItem>` children so the trigger shows
 * the item's (translated) label instead of the raw value ("all", "date_desc").
 * Items rendered by custom components are not found: pass `items` then.
 */
function collectItems(node: React.ReactNode, out: { value: unknown; label: React.ReactNode }[]) {
  React.Children.forEach(node, (child) => {
    if (!React.isValidElement(child)) return
    const props = child.props as { value?: unknown; children?: React.ReactNode }
    if (child.type === SelectItem) {
      if (props.value !== undefined && props.value !== null && typeof props.value !== "object") {
        out.push({ value: props.value, label: props.children })
      }
      return
    }
    if (props.children) collectItems(props.children, out)
  })
}

/**
 * Select root. The trigger always shows the selected item's label (derived from
 * the <SelectItem> children, or from `items`). For simple lists prefer
 * <OptionSelect options={[{ value, label }]} />.
 */
function Select<Value, Multiple extends boolean | undefined = false>({
  items,
  children,
  ...props
}: SelectPrimitive.Root.Props<Value, Multiple>) {
  const derived = React.useMemo<SelectItemsMap | undefined>(() => {
    if (items) return undefined
    const out: { value: unknown; label: React.ReactNode }[] = []
    collectItems(children, out)
    return out.length ? out : undefined
  }, [items, children])
  const resolved = items ?? derived
  return (
    <SelectItemsContext.Provider value={resolved}>
      <SelectPrimitive.Root items={resolved} {...props}>
        {children}
      </SelectPrimitive.Root>
    </SelectItemsContext.Provider>
  )
}

function SelectGroup({ className, ...props }: SelectPrimitive.Group.Props) {
  return (
    <SelectPrimitive.Group
      data-slot="select-group"
      className={cn("scroll-my-1 p-1", className)}
      {...props}
    />
  )
}

/** Shows the selected item's label; `placeholder` when nothing is selected. */
function SelectValue({
  className,
  placeholder,
  children,
  ...props
}: SelectPrimitive.Value.Props & { placeholder?: React.ReactNode }) {
  const items = React.useContext(SelectItemsContext)
  const content =
    children ??
    (placeholder !== undefined
      ? (value: unknown) =>
          value === null || value === undefined || value === "" ? (
            <span className="text-muted-foreground">{placeholder}</span>
          ) : (
            labelFor(items, value)
          )
      : undefined)
  return (
    <SelectPrimitive.Value
      data-slot="select-value"
      className={cn("flex flex-1 text-left", className)}
      {...props}
    >
      {content}
    </SelectPrimitive.Value>
  )
}

function SelectTrigger({
  className,
  size = "default",
  children,
  ...props
}: SelectPrimitive.Trigger.Props & {
  size?: "sm" | "default"
}) {
  // Inside <Field> the trigger is labelled by <FieldLabel>; otherwise pass `aria-label`.
  const a11y = useFieldControlProps(props as { id?: string })
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      data-size={size}
      className={cn(
        "flex w-fit max-w-full items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 py-2 text-left text-base text-foreground transition-colors data-[size=default]:min-h-12 data-[size=sm]:min-h-11 data-[size=sm]:text-sm data-[placeholder]:text-muted-foreground focus-visible:border-ring aria-invalid:border-2 aria-invalid:border-destructive disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-1.5 *:data-[slot=select-value]:line-clamp-2 [&_svg:not([class*='size-'])]:size-5 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className
      )}
      {...props}
      {...a11y}
    >
      {children}
      <SelectPrimitive.Icon
        render={
          <IconSelector aria-hidden="true" className="text-muted-foreground size-5 pointer-events-none" />
        }
      />
    </SelectPrimitive.Trigger>
  )
}

function SelectContent({
  className,
  children,
  side = "bottom",
  sideOffset = 4,
  align = "center",
  alignOffset = 0,
  alignItemWithTrigger = true,
  ...props
}: SelectPrimitive.Popup.Props &
  Pick<
    SelectPrimitive.Positioner.Props,
    "align" | "alignOffset" | "side" | "sideOffset" | "alignItemWithTrigger"
  >) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Positioner
        side={side}
        sideOffset={sideOffset}
        align={align}
        alignOffset={alignOffset}
        alignItemWithTrigger={alignItemWithTrigger}
        disableAnchorTracking
        positionMethod="fixed"
        className="isolate z-50"
      >
        <SelectPrimitive.Popup
          data-slot="select-content"
          className={cn(
            "bg-popover text-popover-foreground data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 data-closed:zoom-out-95 data-open:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 min-w-[var(--anchor-width)] max-w-[min(var(--available-width),28rem)] rounded-xl border border-border shadow-lg duration-100 relative isolate z-50 max-h-[min(var(--available-height),24rem)] origin-(--transform-origin) overflow-hidden flex flex-col",
            className
          )}
          {...props}
        >
          <SelectScrollUpButton />
          <SelectPrimitive.List
            data-slot="select-list"
            className="overflow-y-auto overscroll-contain flex-1 min-h-0 p-1"
          >
            {children}
          </SelectPrimitive.List>
          <SelectScrollDownButton />
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  )
}

function SelectLabel({
  className,
  ...props
}: SelectPrimitive.GroupLabel.Props) {
  return (
    <SelectPrimitive.GroupLabel
      data-slot="select-label"
      className={cn("text-muted-foreground px-3 py-2.5 text-sm font-semibold", className)}
      {...props}
    />
  )
}

function SelectItem({
  className,
  children,
  ...props
}: SelectPrimitive.Item.Props) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "focus:bg-accent focus:text-accent-foreground data-highlighted:bg-accent data-highlighted:text-accent-foreground data-selected:font-semibold gap-2.5 rounded-lg min-h-12 py-2.5 pr-10 pl-3 text-base [&_svg:not([class*='size-'])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2 relative flex w-full cursor-default items-center outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className
      )}
      {...props}
    >
      <SelectPrimitive.ItemText className="flex flex-1 gap-2 min-w-0 break-words whitespace-normal text-left">
        {children}
      </SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator
        render={<span className="pointer-events-none absolute right-3 flex size-5 items-center justify-center text-primary" />}
      >
        <IconCheck className="pointer-events-none" />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  )
}

function SelectSeparator({
  className,
  ...props
}: SelectPrimitive.Separator.Props) {
  return (
    <SelectPrimitive.Separator
      data-slot="select-separator"
      className={cn("bg-border/50 -mx-1 my-1 h-px pointer-events-none", className)}
      {...props}
    />
  )
}

function SelectScrollUpButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollUpArrow>) {
  return (
    <SelectPrimitive.ScrollUpArrow
      data-slot="select-scroll-up-button"
      className={cn("bg-popover z-10 flex cursor-default items-center justify-center py-1 [&_svg:not([class*='size-'])]:size-4 top-0 w-full", className)}
      {...props}
    >
      <IconChevronUp
      />
    </SelectPrimitive.ScrollUpArrow>
  )
}

function SelectScrollDownButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollDownArrow>) {
  return (
    <SelectPrimitive.ScrollDownArrow
      data-slot="select-scroll-down-button"
      className={cn("bg-popover z-10 flex cursor-default items-center justify-center py-1 [&_svg:not([class*='size-'])]:size-4 bottom-0 w-full", className)}
      {...props}
    >
      <IconChevronDown
      />
    </SelectPrimitive.ScrollDownArrow>
  )
}

export interface SelectOption<V extends string = string> {
  value: V
  /** Already translated label shown in the list and in the trigger. */
  label: React.ReactNode
  disabled?: boolean
}

/**
 * The simple way to render a select with a correct trigger label:
 *
 *   <OptionSelect aria-label={t("buyer.filters.sort")} value={sort} onValueChange={setSort}
 *     options={[{ value: "date_desc", label: t("buyer.filters.newest") }, …]} />
 *
 * Inside <Field> it is labelled by <FieldLabel>; otherwise `aria-label` is required.
 */
function OptionSelect<V extends string = string>({
  options,
  value,
  onValueChange,
  placeholder,
  disabled,
  id,
  className,
  name,
  required,
  size,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
}: {
  options: ReadonlyArray<SelectOption<V>>
  value: V | null | undefined
  onValueChange: (value: V) => void
  placeholder?: React.ReactNode
  disabled?: boolean
  id?: string
  className?: string
  name?: string
  required?: boolean
  size?: "sm" | "default"
  "aria-label"?: string
  "aria-labelledby"?: string
}) {
  const items = React.useMemo(() => options.map((o) => ({ value: o.value, label: o.label })), [options])
  return (
    <Select<V>
      items={items}
      value={value ?? null}
      onValueChange={(v) => {
        if (v !== null && v !== undefined) onValueChange(v as V)
      }}
      disabled={disabled}
      name={name}
      required={required}
    >
      <SelectTrigger id={id} size={size} className={className} aria-label={ariaLabel} aria-labelledby={ariaLabelledBy}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export {
  OptionSelect,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
}

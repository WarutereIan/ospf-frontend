import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { useIsPhone } from "@/hooks/useMediaQuery"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { SkeletonList } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorState } from "@/components/ui/error-state"

export interface DataColumn<T> {
  id: string
  /** Translated column heading. */
  header: ReactNode
  cell: (row: T) => ReactNode
  /**
   * Which desktop widths show the column: 1 (default) from md, 2 from lg (1024 px),
   * 3 from xl (1280 px). Phones never show the table: they get `renderCard`.
   */
  priority?: 1 | 2 | 3
  align?: "left" | "right" | "center"
  className?: string
}

export interface DataListProps<T> {
  items: readonly T[]
  getKey: (row: T) => string
  columns: ReadonlyArray<DataColumn<T>>
  /** Phone card: key facts large, one primary action (DESIGN.md "Lists are cards on phones"). */
  renderCard: (row: T) => ReactNode
  /** Names the list and the table's scroll region (e.g. "Your orders"). */
  label: string
  loading?: boolean
  error?: unknown
  errorMessage?: string | null
  onRetry?: () => void
  /** Shown when there are no items (and not loading / no error). */
  empty?: ReactNode
  className?: string
}

const PRIORITY_CLASS = { 1: "", 2: "hidden lg:table-cell", 3: "hidden xl:table-cell" } as const
const ALIGN_CLASS = { left: "text-left", right: "text-right", center: "text-center" } as const

/**
 * Responsive list: cards on phones (<768 px), a table from `md` up.
 *
 *   <DataList label={t("farmer.orders.listLabel")} items={orders} getKey={(o) => o.id}
 *     columns={[{ id: "ref", header: t("…"), cell: (o) => o.orderNumber }, …]}
 *     renderCard={(o) => <OrderCard order={o} />} loading={loading} error={error} onRetry={reload} />
 */
export function DataList<T>({
  items,
  getKey,
  columns,
  renderCard,
  label,
  loading,
  error,
  errorMessage,
  onRetry,
  empty,
  className,
}: DataListProps<T>) {
  const isPhone = useIsPhone()

  if (error !== undefined && error !== null && error !== false) {
    return <ErrorState error={error} message={errorMessage ?? (error instanceof Error ? error.message : String(error))} onRetry={onRetry} className={className} />
  }
  if (loading && items.length === 0) {
    return <SkeletonList count={3} className={className} />
  }
  if (items.length === 0) {
    return <div className={className}>{empty ?? <EmptyState />}</div>
  }

  if (isPhone) {
    return (
      <ul aria-label={label} className={cn("flex flex-col gap-3", className)}>
        {items.map((row) => (
          <li key={getKey(row)}>{renderCard(row)}</li>
        ))}
      </ul>
    )
  }

  return (
    <div className={cn("rounded-xl border border-border bg-card", className)}>
      <Table label={label}>
        <TableHeader>
          <TableRow>
            {columns.map((col) => (
              <TableHead
                key={col.id}
                scope="col"
                className={cn(PRIORITY_CLASS[col.priority ?? 1], ALIGN_CLASS[col.align ?? "left"], col.className)}
              >
                {col.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((row) => (
            <TableRow key={getKey(row)}>
              {columns.map((col) => (
                <TableCell
                  key={col.id}
                  className={cn("text-base", PRIORITY_CLASS[col.priority ?? 1], ALIGN_CLASS[col.align ?? "left"], col.className)}
                >
                  {col.cell(row)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

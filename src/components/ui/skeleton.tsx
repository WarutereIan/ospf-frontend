import { cn } from "@/lib/utils"
import { useT } from "@/i18n"

/** Grey placeholder block. Decorative: hidden from assistive tech. */
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-md bg-[#E7E5E0]", className)} {...props} />
}

/** Lines of text (last line shorter). */
function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div aria-hidden="true" className={cn("flex flex-col gap-2", className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn("h-4", i === lines - 1 && lines > 1 ? "w-2/3" : "w-full")} />
      ))}
    </div>
  )
}

/** A card-shaped placeholder: title, an amount line and a 48 px button. */
function SkeletonCard({ className, withAction = true }: { className?: string; withAction?: boolean }) {
  return (
    <div aria-hidden="true" className={cn("flex flex-col gap-3 rounded-xl border border-border bg-card p-4", className)}>
      <Skeleton className="h-5 w-1/2" />
      <Skeleton className="h-7 w-1/3" />
      <SkeletonText lines={2} />
      {withAction && <Skeleton className="mt-1 h-12 w-full rounded-lg" />}
    </div>
  )
}

/** A list of card placeholders (what phones show while a list loads). */
function SkeletonList({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div aria-hidden="true" className={cn("flex flex-col gap-3", className)}>
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  )
}

/**
 * Whole-page placeholder: used as the Suspense fallback so a slow chunk never
 * shows a blank screen. Announces "Loading…" politely to screen readers.
 */
function PageSkeleton({ className }: { className?: string }) {
  const t = useT()
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <span role="status" className="sr-only">
        {t("common.states.loading")}
      </span>
      <Skeleton className="h-8 w-48 max-w-full" />
      <Skeleton className="h-5 w-72 max-w-full" />
      <SkeletonList count={3} />
    </div>
  )
}

export { Skeleton, SkeletonText, SkeletonCard, SkeletonList, PageSkeleton }

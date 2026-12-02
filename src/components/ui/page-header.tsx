import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import { IconArrowLeft } from "@tabler/icons-react"
import { cn } from "@/lib/utils"
import { usePageTitle, useShell } from "@/components/layout/shell-context"

interface PageHeaderProps {
  /** The page's single <h1>. Also shown in the phone top bar and the browser tab. */
  title: string
  /** One sentence under the title. */
  description?: ReactNode
  /** Buttons/links for the page (a full-width primary action on phones is fine). */
  actions?: ReactNode
  /** A back link above the title, e.g. `{ to: "/dashboard/farmer/orders", label: t("common.nav.orders") }`. */
  back?: { to: string; label: string }
  /**
   * On phones, field roles see the title in the top bar, so the <h1> is visually
   * hidden by default ("bar"). Use "page" to also show the big heading (e.g. Home).
   */
  mobileTitle?: "bar" | "page"
  className?: string
  children?: ReactNode
}

/**
 * Page heading block: renders the page <h1> (one per page), publishes the title
 * to the top bar and document.title, and receives focus after navigation.
 *
 *   <PageHeader title={t("farmer.orders.title")} description={…} actions={<Button>…</Button>} />
 */
export function PageHeader({ title, description, actions, back, mobileTitle = "bar", className, children }: PageHeaderProps) {
  usePageTitle(title)
  const { titleInTopBar } = useShell()
  const hideHeading = titleInTopBar && mobileTitle === "bar"
  // Phone top bar shows the title and nothing else is in the header: keep the <h1> for screen
  // readers and focus, but take no space (no empty band above the content).
  const onlyHiddenHeading = hideHeading && !description && !actions && !back && !children
  return (
    <header data-slot="page-header" className={cn(onlyHiddenHeading ? "sr-only" : "mb-4 flex flex-col gap-3 md:mb-6", className)}>
      {back && (
        <Link
          to={back.to}
          className="-ml-2 inline-flex min-h-12 w-fit items-center gap-2 rounded-lg px-2 text-base text-primary hover:text-primary-hover"
        >
          <IconArrowLeft aria-hidden="true" className="size-5" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end md:justify-between">
        <div className={cn("min-w-0", hideHeading && !description && "sr-only")}>
          <h1
            id="page-title"
            tabIndex={-1}
            className={cn("text-2xl leading-tight font-bold md:text-[1.75rem]", hideHeading && "sr-only")}
          >
            {title}
          </h1>
          {description && <p className={cn("text-base text-muted-foreground", !hideHeading && "mt-1")}>{description}</p>}
        </div>
        {actions && <div className="flex max-w-full flex-col gap-2 sm:flex-row sm:flex-wrap md:justify-end">{actions}</div>}
      </div>
      {children}
    </header>
  )
}

import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { IconChevronRight, IconTools, type Icon } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { useT, type TranslationKey } from "@/i18n";

export interface PlaceholderLink {
  to: string;
  labelKey: TranslationKey;
  icon: Icon;
}

/**
 * PLACEHOLDER SCREEN (UX foundation). Marks a destination of the new navigation
 * whose real screen is being built by a page engineer. It links to the existing
 * screens that cover the job meanwhile, so nothing becomes unreachable.
 * Replace the page that renders this; do not ship new uses of it.
 */
export function PlaceholderPage({ title, links, children }: { title: string; links: PlaceholderLink[]; children?: ReactNode }) {
  const t = useT();
  return (
    <div data-placeholder-page className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <PageHeader title={title} mobileTitle="page" />
      <div className="flex items-start gap-3 rounded-xl border border-dashed border-input/60 bg-card p-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-orange-tint">
          <IconTools aria-hidden="true" className="size-5 text-brand-orange" />
        </span>
        <div className="flex flex-col gap-1">
          <span className="w-fit rounded-full bg-muted px-2.5 py-0.5 text-sm font-semibold text-foreground">{t("common.placeholder.badge")}</span>
          <p className="text-base text-muted-foreground">{t("common.placeholder.body")}</p>
        </div>
      </div>
      {links.length > 0 && (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {links.map((link) => {
            const LinkIcon = link.icon;
            return (
              <li key={link.to}>
                <Link to={link.to} className="flex min-h-14 items-center gap-3 px-4 py-2 text-base font-semibold text-foreground hover:bg-accent">
                  <LinkIcon aria-hidden="true" className="size-6 shrink-0 text-primary" />
                  <span className="flex-1">{t(link.labelKey)}</span>
                  <IconChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {children}
    </div>
  );
}

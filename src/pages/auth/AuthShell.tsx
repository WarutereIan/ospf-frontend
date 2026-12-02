import type { ReactNode } from "react";
import { IconEye, IconEyeOff } from "@tabler/icons-react";
import { useT } from "@/i18n";
import { LanguageSwitch } from "@/components/i18n/LanguageSwitch";
import { BrandMark } from "@/components/layout/BrandMark";

/**
 * Frame for the public auth screens: brand + language switch on top, one
 * centred column (phone first), the page's <h1> inside.
 */
export function AuthShell({ title, description, children, footer }: { title: string; description?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  const t = useT();
  return (
    <main id="main-content" className="flex min-h-dvh flex-col bg-background">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-4 py-2">
        <a href="/" className="flex min-h-12 min-w-0 items-center gap-2 rounded-lg pr-2 text-lg font-bold text-foreground [overflow-wrap:anywhere]">
          <BrandMark />
          <span>{t("common.brand.name")}</span>
        </a>
        <LanguageSwitch variant="compact" />
      </header>
      <div className="flex flex-1 flex-col items-center px-4 py-6 sm:py-10">
        <div className="flex w-full max-w-md flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h1 id="page-title" tabIndex={-1} className="text-2xl leading-tight font-bold outline-none">
              {title}
            </h1>
            {description && <p className="text-base text-muted-foreground">{description}</p>}
          </div>
          {children}
          {footer && <div className="flex flex-col gap-2 border-t border-border pt-4 text-base">{footer}</div>}
        </div>
      </div>
    </main>
  );
}

/** Password input with a 48 px show/hide button. */
export function PasswordToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  const t = useT();
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={shown ? t("auth.hidePassword") : t("auth.showPassword")}
      className="absolute top-0 right-0 flex size-12 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
    >
      {shown ? <IconEyeOff aria-hidden="true" className="size-6" /> : <IconEye aria-hidden="true" className="size-6" />}
    </button>
  );
}

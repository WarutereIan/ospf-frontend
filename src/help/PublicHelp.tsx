/**
 * Public help for signed-out people (/help, /help/:guideId): how to join,
 * signing in, login trouble, language and the farmer USSD guides.
 */
import "@/i18n/ns/help";
import type { ReactNode } from "react";
import { useT } from "@/i18n";
import { LanguageSwitch } from "@/components/i18n/LanguageSwitch";
import { BrandMark } from "@/components/layout/BrandMark";
import { HelpCentrePage, HelpGuidePage } from "./HelpCentre";

function PublicFrame({ children }: { children: ReactNode }) {
  const t = useT();
  return (
    <main id="main-content" className="flex min-h-dvh flex-col bg-background">
      <header className="flex items-center justify-between gap-2 border-b border-border bg-card px-4 py-2">
        <a href="/" className="flex min-h-12 items-center gap-2 rounded-lg pr-2 text-lg font-bold text-foreground">
          <BrandMark />
          <span>{t("common.brand.name")}</span>
        </a>
        <LanguageSwitch variant="compact" />
      </header>
      <div className="mx-auto w-full max-w-5xl px-4 py-6">{children}</div>
    </main>
  );
}

export function PublicHelpIndex() {
  return (
    <PublicFrame>
      <HelpCentrePage surface="public" />
    </PublicFrame>
  );
}

export function PublicHelpGuide() {
  return (
    <PublicFrame>
      <HelpGuidePage surface="public" />
    </PublicFrame>
  );
}

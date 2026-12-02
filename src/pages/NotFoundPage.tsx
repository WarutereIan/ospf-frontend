import { Link } from "react-router-dom";
import { IconHome } from "@tabler/icons-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { SignedInShell } from "@/components/layout/lazy-shell";
import { PublicShell } from "@/components/layout/PublicShell";
import { AuthShell } from "@/pages/auth/AuthShell";
import { useAuth } from "@/contexts/AuthContext";
import { homePathForRole } from "@/lib/navigation";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

/** "Page not found" inside the app shell (signed in): h1 in <main>, "Go to home" = the role's landing route. */
function SignedInNotFound() {
  const t = useT();
  const { role } = useAuth();
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col">
      <PageHeader title={t("common.notFound.title")} mobileTitle="page" />
      <p className="text-sm font-semibold text-muted-foreground">{t("common.notFound.code")}</p>
      <p className="mt-1 text-base text-foreground">{t("common.notFound.body")}</p>
      <Button size="lg" className="mt-6 w-full sm:w-fit" nativeButton={false} render={<Link to={homePathForRole(role)} />}>
        <IconHome aria-hidden="true" className="size-5" />
        {t("common.actions.goHome")}
      </Button>
    </div>
  );
}

/** Public "Page not found": brand + language switch, "Go to home" = the landing page. */
function PublicNotFound() {
  const t = useT();
  return (
    <AuthShell title={t("common.notFound.title")} description={t("common.notFound.body")}>
      <p className="text-sm font-semibold text-muted-foreground">{t("common.notFound.code")}</p>
      <a href="/" className={cn(buttonVariants({ size: "lg" }), "w-full")}>
        <IconHome aria-hidden="true" className="size-5" />
        {t("common.actions.goHome")}
      </a>
    </AuthShell>
  );
}

/** Route element for unknown paths (`*`). */
export function NotFoundRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <PageSkeleton className="min-h-dvh p-4" />;
  if (isAuthenticated) {
    return (
      <SignedInShell>
        <SignedInNotFound />
      </SignedInShell>
    );
  }
  return (
    <PublicShell>
      <PublicNotFound />
    </PublicShell>
  );
}

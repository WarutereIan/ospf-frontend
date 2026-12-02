import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { IconBook, IconChevronRight, IconLogout, IconPhone, IconPhoneCall } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";
import { useAuth } from "@/contexts/AuthContext";
import { PATHS, activeNavKey, navigationForRole, roleLabelKey } from "@/lib/navigation";
import { SUPPORT_PHONE, USSD_CODE, telHref } from "@/lib/config";
import { LanguageSwitch } from "@/components/i18n/LanguageSwitch";
import { SignOutDialog } from "./SignOutDialog";

const rowClass =
  "flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left text-base font-semibold text-foreground hover:bg-accent";

/**
 * Contents of the "More" sheet (phones) and the /dashboard/more page:
 * the role's secondary destinations, language, help (call / USSD) and sign out.
 */
export function MoreMenu({ onNavigate, className }: { onNavigate?: () => void; className?: string }) {
  const t = useT();
  const { role, user } = useAuth();
  const { pathname } = useLocation();
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const items = navigationForRole(role).more;
  const active = activeNavKey(items, pathname);

  return (
    <div className={cn("flex flex-col pb-4", className)}>
      {user?.name && <p className="px-4 pt-3 pb-1 text-sm text-muted-foreground">{t("common.shell.signedInAsRole", { name: user.name, role: t(roleLabelKey(user.role)) })}</p>}
      <nav aria-label={t("common.nav.more")}>
        <ul className="divide-y divide-border">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = active === item.key;
            return (
              <li key={item.key}>
                <Link
                  to={item.path}
                  onClick={onNavigate}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(rowClass, isActive && "bg-accent")}
                >
                  <Icon aria-hidden="true" className="size-6 shrink-0 text-primary" />
                  <span className="flex-1">{t(item.labelKey)}</span>
                  <IconChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <section aria-labelledby="more-language" className="flex flex-col gap-2 border-t border-border px-4 py-4">
        <h2 id="more-language" className="text-base font-semibold">
          {t("common.language.label")}
        </h2>
        <LanguageSwitch />
      </section>

      <section aria-labelledby="more-help" className="flex flex-col gap-2 border-t border-border px-4 py-4">
        <h2 id="more-help" className="text-base font-semibold">
          {t("common.help.title")}
        </h2>
        <Link to={PATHS.help} onClick={onNavigate} className="flex min-h-12 items-center gap-3 rounded-lg border border-input/60 px-4 text-base font-semibold text-foreground hover:bg-accent">
          <IconBook aria-hidden="true" className="size-6 text-primary" />
          <span className="flex-1">{t("common.help.guides")}</span>
          <IconChevronRight aria-hidden="true" className="size-5 text-muted-foreground" />
        </Link>
        {SUPPORT_PHONE && (
          <a href={telHref(SUPPORT_PHONE)} className="flex min-h-12 items-center gap-3 rounded-lg border border-input/60 px-4 text-base text-foreground hover:bg-accent">
            <IconPhoneCall aria-hidden="true" className="size-6 text-primary" />
            {t("common.help.callNumber", { phone: SUPPORT_PHONE })}
          </a>
        )}
        <a href={telHref(USSD_CODE)} className="flex min-h-12 items-center gap-3 rounded-lg border border-input/60 px-4 text-base text-foreground hover:bg-accent">
          <IconPhone aria-hidden="true" className="size-6 text-primary" />
          <span>{t("common.help.dialUssd", { code: USSD_CODE })}</span>
        </a>
        <p className="text-sm text-muted-foreground">{t("common.help.ussdHint", { code: USSD_CODE })}</p>
      </section>

      <div className="border-t border-border px-4 pt-4">
        <button
          type="button"
          onClick={() => setConfirmSignOut(true)}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-destructive px-4 text-base font-semibold text-destructive hover:bg-destructive-tint"
        >
          <IconLogout aria-hidden="true" className="size-5" />
          {t("common.actions.signOut")}
        </button>
      </div>
      <SignOutDialog open={confirmSignOut} onOpenChange={setConfirmSignOut} />
    </div>
  );
}

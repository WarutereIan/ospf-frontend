import { Link } from "react-router-dom";
import { IconBuildingStore, IconPhone, IconPlant2 } from "@tabler/icons-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";
import { SUPPORT_PHONE, USSD_CODE, telHref } from "@/lib/config";
import { AuthShell } from "./AuthShell";

/**
 * /register → "How to join". Accounts are opened by lead farmers, extension
 * officers and staff, so there is no self-registration form here.
 */
export function RegisterPage() {
  const t = useT();
  return (
    <AuthShell
      title={t("auth.join.title")}
      description={t("auth.join.description")}
      footer={
        <p>
          {t("auth.join.haveAccount")}{" "}
          <Link to="/login" className="inline-flex min-h-12 items-center px-1 font-semibold text-primary underline underline-offset-4">
            {t("auth.join.signIn")}
          </Link>
          {" · "}
          <Link to="/help" className="inline-flex min-h-12 items-center px-1 font-semibold text-primary underline underline-offset-4">
            {t("common.nav.help")}
          </Link>
        </p>
      }
    >
      <section aria-labelledby="join-farmers" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:p-6">
        <h2 id="join-farmers" className="flex items-center gap-2 text-xl font-bold">
          <IconPlant2 aria-hidden="true" className="size-6 text-success" />
          {t("auth.join.farmersTitle")}
        </h2>
        <p className="text-base">{t("auth.join.farmersBody", { code: USSD_CODE })}</p>
        <a href={telHref(USSD_CODE)} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full")}>
          <IconPhone aria-hidden="true" />
          {t("auth.join.dial", { code: USSD_CODE })}
        </a>
      </section>

      <section aria-labelledby="join-buyers" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:p-6">
        <h2 id="join-buyers" className="flex items-center gap-2 text-xl font-bold">
          <IconBuildingStore aria-hidden="true" className="size-6 text-primary" />
          {t("auth.join.buyersTitle")}
        </h2>
        <p className="text-base">{t("auth.join.buyersBody")}</p>
        {SUPPORT_PHONE ? (
          <a href={telHref(SUPPORT_PHONE)} className={cn(buttonVariants({ size: "lg" }), "w-full")}>
            <IconPhone aria-hidden="true" />
            {t("auth.join.callUs", { phone: SUPPORT_PHONE })}
          </a>
        ) : (
          <p className="text-base text-muted-foreground">{t("auth.join.buyersNoPhone")}</p>
        )}
      </section>
    </AuthShell>
  );
}

export default RegisterPage;

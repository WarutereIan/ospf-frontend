/**
 * Sell: today's prices, "Buyers looking for produce" (bulk requests and formal
 * quotes in one list, BuyersLooking.tsx), My produce (search, filters, actions by status; MyProduce.tsx)
 * and the big "Sell produce" button (full-screen step form, SellProduce.tsx).
 */
import { useEffect, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { IconPlant2 } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { Money } from "@/components/ui/money";
import { useAuth } from "@/contexts/AuthContext";
import { useT } from "@/i18n";
import { PATHS } from "@/lib/navigation";
import { getFarmerHome, getMyListings } from "@/services/farmerService";
import { useLoad, useVarietyLabel } from "@/components/farmer/farmer-utils";
import { MyProduce } from "@/components/farmer/MyProduce";
import { BuyersLooking } from "@/components/farmer/BuyersLooking";
import "@/i18n/ns/farmer";

function Section({ id, title, children, action }: { id: string; title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="flex scroll-mt-20 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`${id}-title`} className="text-xl font-bold">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

// ------------------------------------------------------------------ Page

export function FarmerSell() {
  const t = useT();
  const variety = useVarietyLabel();
  const { user } = useAuth();
  const { hash } = useLocation();
  const home = useLoad((signal) => getFarmerHome(signal), []);
  const listings = useLoad((signal) => (user?.id ? getMyListings(user.id, signal) : Promise.resolve([])), [user?.id]);

  // Home's "Fix listing" links to #my-produce: scroll there once it has loaded.
  useEffect(() => {
    if (hash && listings.data) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
  }, [hash, listings.data]);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col">
      <PageHeader title={t("farmer.sell.title")} description={t("farmer.sell.description")} />
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          <Button size="lg" className="w-full" nativeButton={false} render={<Link to={PATHS.farmerSellNew} />}>
            <IconPlant2 aria-hidden="true" />
            {t("farmer.sell.sellButton")}
          </Button>
          <p className="text-base text-muted-foreground">{t("farmer.sell.approvalNote")}</p>
          <p className="text-base text-muted-foreground">{t("farmer.sell.centreNote")}</p>
        </div>

        <Section id="sell-prices" title={t("farmer.sell.pricesTitle")}>
          {home.error && !home.data ? (
            <ErrorState error={home.error} message={t("farmer.common.loadFailed")} onRetry={home.reload} />
          ) : !home.data ? (
            <SkeletonList count={1} />
          ) : home.data.prices.length === 0 ? (
            <p className="rounded-xl border border-border bg-card p-4 text-base text-muted-foreground">{t("farmer.home.pricesNone")}</p>
          ) : (
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <ul className="divide-y divide-border">
                {home.data.prices.map((p) => (
                  <li key={`${p.variety}-${p.grade}`} className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2">
                    <span className="min-w-0 text-base font-semibold">{t("farmer.home.priceRow", { variety: variety(p.variety), grade: p.grade })}</span>
                    <Money amount={p.avgPricePerKg} perKg className="ml-auto min-w-0 text-right wrap-anywhere" />
                  </li>
                ))}
              </ul>
              <p className="border-t border-border px-4 py-2 text-sm text-muted-foreground">{t("farmer.home.pricesNote")}</p>
            </div>
          )}
        </Section>

        <Section id="sell-requests" title={t("farmer.a3.looking.title")}>
          <BuyersLooking myId={user?.id} />
        </Section>

        <Section id="my-produce" title={t("farmer.sell.myProduceTitle")}>
          <MyProduce listings={listings.data} error={listings.error} reload={listings.reload} prices={home.data?.prices} />
        </Section>
      </div>

    </div>
  );
}

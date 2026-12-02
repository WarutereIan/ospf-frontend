/**
 * Sell: today's prices, "Buyers looking for produce" (bulk requests and formal
 * quotes in one list, BuyersLooking.tsx), My produce (search, filters, actions by status; MyProduce.tsx)
 * and the big "Sell produce" button (full-screen step form, SellProduce.tsx).
 */
import { useEffect, type ReactNode } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { IconPlant2 } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { useT } from "@/i18n";
import { PATHS } from "@/lib/navigation";
import { getFarmerHome, getMyListings } from "@/services/farmerService";
import { useLoad } from "@/components/farmer/farmer-utils";
import { MyProduce } from "@/components/farmer/MyProduce";
import { BuyersLooking } from "@/components/farmer/BuyersLooking";
import { TodaysPrices } from "@/components/farmer/TodaysPrices";
import { HowDoI } from "@/help/HowDoI";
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
  const { user, role } = useAuth();
  const { hash } = useLocation();
  const [params] = useSearchParams();
  // Stock-in SMS / notification: /sell?confirm=<listingId> → the produce waiting for the farmer.
  const confirmId = params.get("confirm");
  const home = useLoad((signal) => getFarmerHome(signal), []);
  const listings = useLoad((signal) => (user?.id ? getMyListings(user.id, signal) : Promise.resolve([])), [user?.id]);

  // Home's "Fix listing" links to #my-produce: scroll there once it has loaded.
  useEffect(() => {
    if (!listings.data) return;
    if (confirmId) {
      const el = document.getElementById(`listing-${confirmId}`) ?? document.getElementById("my-produce");
      el?.scrollIntoView({ block: "start" });
      el?.focus({ preventScroll: true });
    } else if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
  }, [hash, confirmId, listings.data]);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col">
      <PageHeader title={t("farmer.sell.title")} description={t("farmer.sell.description")} />
      <HowDoI guides={["sell-produce", "ready-to-sell", "my-produce", "buyer-requests-farmer"]} />
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          <Button size="lg" className="w-full" nativeButton={false} render={<Link to={PATHS.farmerSellNew} />}>
            <IconPlant2 aria-hidden="true" />
            {t("farmer.sell.sellButton")}
          </Button>
          <p className="text-base text-muted-foreground">{role === "lead_farmer" ? t("farmer.a3.lead.approvalNote") : t("farmer.sell.approvalNote")}</p>
          <p className="text-base text-muted-foreground">{t("farmer.sell.centreNote")}</p>
        </div>

        <Section id="sell-prices" title={t("farmer.sell.pricesTitle")}>
          {home.error && !home.data ? (
            <ErrorState error={home.error} message={t("farmer.common.loadFailed")} onRetry={home.reload} />
          ) : !home.data ? (
            <SkeletonList count={1} />
          ) : (
            <TodaysPrices prices={home.data.prices} />
          )}
        </Section>

        <Section id="sell-requests" title={t("farmer.a3.looking.title")}>
          <BuyersLooking myId={user?.id} />
        </Section>

        <Section id="my-produce" title={t("farmer.sell.myProduceTitle")}>
          <MyProduce listings={listings.data} error={listings.error} reload={listings.reload} prices={home.data?.prices} highlightId={confirmId} />
        </Section>
      </div>

    </div>
  );
}

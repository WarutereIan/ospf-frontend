/**
 * Requests for quotes (farmer, under "More" and linked from Sell): buyers
 * asking for a price on a larger order. Open ones first; "My quotes" shows
 * what you sent and the result.
 */
import { Link, useSearchParams } from "react-router-dom";
import { IconChevronRight, IconClock, IconFileInvoice, IconMapPin, IconPaperclip } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { useFormat, useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { PATHS } from "@/lib/navigation";
import { personName } from "@/services/farmerService";
import { getFarmerRfqs, rfqIsOpen, type Rfq } from "@/services/rfqService";
import { useLoad, useVarietyLabel } from "@/components/farmer/farmer-utils";
import "@/i18n/ns/farmer";

type Tab = "open" | "mine";
const farmerRfqPath = (id: string) => `${PATHS.farmerRfqs}/${encodeURIComponent(id)}`;

function RfqCard({ rfq }: { rfq: Rfq }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const open = rfqIsOpen(rfq);
  const buyer = personName(rfq.buyer) || t("farmer.common.buyer");
  return (
    <Link to={farmerRfqPath(rfq.id)} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 hover:bg-accent">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-lg leading-snug font-bold break-words">
          {t("farmer.rfq.wants", { name: buyer, kg: f.kg(rfq.quantityKg), variety: variety(rfq.variety) })}
        </p>
        <IconChevronRight aria-hidden="true" className="mt-1 size-6 shrink-0 text-muted-foreground" />
      </div>
      <div className="flex flex-wrap gap-2">
        {rfq.myQuote ? <StatusChip kind="quote" status={rfq.myQuote.status} /> : <StatusChip kind="rfq" status={rfq.status} />}
      </div>
      <ul className="flex flex-col gap-1 text-base">
        {rfq.qualityGrade && <li>{t("farmer.sell.requestGrade", { grade: rfq.qualityGrade })}</li>}
        {rfq.targetPricePerKg ? <li className="font-semibold">{t("farmer.rfq.target", { price: f.pricePerKg(rfq.targetPricePerKg) })}</li> : null}
        {rfq.closesAt && (
          <li className="flex items-center gap-2">
            <IconClock aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            {open ? t("farmer.rfq.closes", { date: f.date(rfq.closesAt) }) : t("farmer.rfq.closed", { date: f.date(rfq.closesAt) })}
          </li>
        )}
        {(rfq.deliveryPlace || rfq.county) && (
          <li className="flex items-center gap-2">
            <IconMapPin aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 break-words">{[rfq.deliveryPlace, rfq.county].filter(Boolean).join(", ")}</span>
          </li>
        )}
        {(rfq.documents?.length ?? 0) > 0 && (
          <li className="flex items-center gap-2">
            <IconPaperclip aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            {t("farmer.rfq.docCount", { count: rfq.documents?.length ?? 0 })}
          </li>
        )}
      </ul>
      {rfq.myQuote && (
        <p className="text-base font-semibold">{t("farmer.rfq.youQuoted", { kg: f.kg(rfq.myQuote.quantityKg), price: f.pricePerKg(rfq.myQuote.pricePerKg) })}</p>
      )}
    </Link>
  );
}

export function FarmerRfqs() {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get("show") === "mine" ? "mine" : "open";
  const { data, error, reload } = useLoad((signal) => getFarmerRfqs(signal), []);
  const all = data ?? [];
  const open = all.filter((r) => rfqIsOpen(r) && !(r.myQuote && r.myQuote.status !== "WITHDRAWN")).sort((a, b) => Date.parse(a.closesAt ?? "") - Date.parse(b.closesAt ?? ""));
  const mine = all.filter((r) => r.myQuote).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const items = tab === "open" ? open : mine;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col">
      <PageHeader title={t("farmer.rfq.title")} description={t("farmer.rfq.description")} />
      <div role="group" aria-label={t("farmer.rfq.tabsLabel")} className="mb-4 flex flex-wrap gap-2">
        {(["open", "mine"] as const).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={k === tab}
            onClick={() => setParams(k === "open" ? {} : { show: k }, { replace: true })}
            className={cn(
              "min-h-12 rounded-full border px-4 text-base font-semibold",
              k === tab ? "border-primary bg-primary text-primary-foreground" : "border-input/60 bg-card hover:bg-accent",
            )}
          >
            {t(`farmer.rfq.tabs.${k}`)}
            {data && <span className={cn("ml-1.5 tabular-nums", k === tab ? "" : "text-muted-foreground")}>{k === "open" ? open.length : mine.length}</span>}
          </button>
        ))}
      </div>
      {error && !data ? (
        <ErrorState error={error} message={t("farmer.common.loadFailed")} onRetry={reload} />
      ) : !data ? (
        <SkeletonList count={2} />
      ) : items.length === 0 ? (
        <EmptyState icon={IconFileInvoice} title={tab === "open" ? t("farmer.rfq.emptyOpen") : t("farmer.rfq.emptyMine")} description={tab === "open" ? t("farmer.rfq.emptyOpenBody") : undefined} />
      ) : (
        <ul aria-label={t(`farmer.rfq.tabs.${tab}`)} className="flex flex-col gap-3">
          {items.map((r) => (
            <li key={r.id}>
              <RfqCard rfq={r} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default FarmerRfqs;

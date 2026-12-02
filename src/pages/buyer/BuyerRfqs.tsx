/**
 * Requests for quotes (buyer, under "More"): a tender-like request with
 * documents and a closing date; farmers send quotes, the buyer compares and
 * awards. List with status chips; "New request for quotes" opens the steps.
 */
import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { IconCalendar, IconChevronRight, IconClock, IconPaperclip, IconPlus } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusChip } from "@/components/ui/status-chip";
import { buttonVariants } from "@/components/ui/button";
import { useLoad } from "@/hooks/useLoad";
import { useFormat, useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { getMyRfqs, rfqCanAward, rfqIsOpen, type Rfq } from "@/services/rfqService";
import { useBuyerLabels } from "./shared/ui";
import { BUYER_RFQ_NEW, rfqPath } from "./shared/rfq";
import "@/i18n/ns/buyer";

type Group = "active" | "finished";
const GROUPS: Group[] = ["active", "finished"];
const groupOf = (r: Rfq): Group => (["AWARDED", "CANCELLED"].includes(r.status) ? "finished" : "active");

export function BuyerRfqs() {
  const t = useT();
  const f = useFormat();
  const labels = useBuyerLabels();
  const [params, setParams] = useSearchParams();
  const group: Group = params.get("show") === "finished" ? "finished" : "active";
  const { data, error, loading, reload } = useLoad(() => getMyRfqs(), []);
  const all = useMemo(() => [...(data ?? [])].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)), [data]);
  const items = all.filter((r) => groupOf(r) === group);
  const counts = { active: all.filter((r) => groupOf(r) === "active").length, finished: all.filter((r) => groupOf(r) === "finished").length };

  const title = (r: Rfq) => `${f.kg(r.quantityKg)} · ${labels.variety(r.variety)}${r.qualityGrade ? ` · ${labels.grade(r.qualityGrade)}` : ""}`;
  const nextStep = (r: Rfq): string | null => {
    if (r.status === "DRAFT") return t("buyer.rfq.list.draftNext");
    if (rfqCanAward(r) && (r.quoteCount ?? 0) > 0 && !rfqIsOpen(r)) return t("buyer.rfq.list.chooseNext", { count: r.quoteCount ?? 0 });
    return null;
  };

  const newButton = (
    <Link to={BUYER_RFQ_NEW} className={cn(buttonVariants(), "w-full md:w-auto")}>
      <IconPlus aria-hidden="true" />
      {t("buyer.rfq.new")}
    </Link>
  );

  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader title={t("buyer.rfq.title")} description={t("buyer.rfq.description")} actions={newButton} />

      <div role="group" aria-label={t("buyer.rfq.list.groupsLabel")} className="mb-4 flex flex-wrap gap-2">
        {GROUPS.map((g) => (
          <button
            key={g}
            type="button"
            aria-pressed={g === group}
            onClick={() => setParams(g === "active" ? {} : { show: g }, { replace: true })}
            className={cn(
              "min-h-12 rounded-full border px-4 text-base font-semibold",
              g === group ? "border-primary bg-primary text-primary-foreground" : "border-input/60 bg-card text-foreground hover:bg-accent",
            )}
          >
            {t(`buyer.rfq.list.groups.${g}`)}
            {!loading && <span className={cn("ml-1.5 tabular-nums", g === group ? "" : "text-muted-foreground")}>{counts[g]}</span>}
          </button>
        ))}
      </div>

      <DataList<Rfq>
        label={t("buyer.rfq.list.label")}
        items={items}
        getKey={(r) => r.id}
        loading={loading}
        error={error}
        onRetry={reload}
        empty={
          all.length === 0 ? (
            <EmptyState title={t("buyer.rfq.list.emptyTitle")} description={t("buyer.rfq.list.emptyBody")} action={newButton} />
          ) : (
            <EmptyState title={t("buyer.rfq.list.emptyGroup")} offlineAware={false} />
          )
        }
        columns={[
          {
            id: "what",
            header: t("buyer.rfq.list.what"),
            cell: (r) => (
              <Link to={rfqPath(r.id)} className="font-semibold text-primary underline-offset-4 hover:underline">
                {title(r)}
              </Link>
            ),
          },
          { id: "status", header: t("buyer.orders.columns.status"), cell: (r) => <StatusChip kind="rfq" status={r.status} /> },
          { id: "closes", header: t("buyer.rfq.list.closes"), cell: (r) => (r.closesAt ? f.date(r.closesAt) : "—"), priority: 2 },
          { id: "quotes", header: t("buyer.rfq.list.quotes"), cell: (r) => t("buyer.rfq.quoteCount", { count: r.quoteCount ?? 0 }), priority: 2 },
          { id: "next", header: t("buyer.rfq.list.next"), cell: (r) => nextStep(r) ?? "—", priority: 3 },
        ]}
        renderCard={(r) => {
          const step = nextStep(r);
          return (
            <Link to={rfqPath(r.id)} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 hover:bg-accent">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-lg leading-tight font-bold break-words">{title(r)}</p>
                  {r.rfqNumber && <p className="text-sm text-muted-foreground">{r.rfqNumber}</p>}
                </div>
                <IconChevronRight aria-hidden="true" className="mt-1 size-6 shrink-0 text-muted-foreground" />
              </div>
              <div>
                <StatusChip kind="rfq" status={r.status} />
              </div>
              <ul className="flex flex-col gap-1.5 text-base">
                {r.closesAt && r.status !== "AWARDED" && r.status !== "CANCELLED" && (
                  <li className="flex items-center gap-2">
                    <IconClock aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                    {rfqIsOpen(r) ? t("buyer.rfq.closesOn", { date: f.date(r.closesAt) }) : t("buyer.rfq.closedOn", { date: f.date(r.closesAt) })}
                  </li>
                )}
                {r.neededBy && (
                  <li className="flex items-center gap-2">
                    <IconCalendar aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                    {t("buyer.rfq.neededBy", { date: f.date(r.neededBy) })}
                  </li>
                )}
                {(r.documents?.length ?? 0) > 0 && (
                  <li className="flex items-center gap-2">
                    <IconPaperclip aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                    {t("buyer.rfq.docCount", { count: r.documents?.length ?? 0 })}
                  </li>
                )}
                <li className="font-semibold">{t("buyer.rfq.quoteCount", { count: r.quoteCount ?? 0 })}</li>
              </ul>
              {step && <p className="rounded-lg bg-warning-tint px-3 py-2 text-base font-semibold text-warning-ink">{step}</p>}
            </Link>
          );
        }}
      />
    </div>
  );
}

export default BuyerRfqs;

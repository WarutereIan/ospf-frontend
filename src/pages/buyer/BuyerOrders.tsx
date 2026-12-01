import { useMemo } from "react";
import { useLoad } from "@/hooks/useLoad";
import { Link, useSearchParams } from "react-router-dom";
import { IconChevronRight } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Money } from "@/components/ui/money";
import { buttonVariants } from "@/components/ui/button";
import { useFormat, useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { PATHS } from "@/lib/navigation";
import { getOrders, personName, type Order } from "@/services/buyerService";
import { BUYER_GROUPS, buyerGroup, buyerStage, orderPath, type BuyerGroup, type BuyerStage } from "./shared/stage";
import { StageChip, useBuyerLabels } from "./shared/ui";
import "@/i18n/ns/buyer";

const NEEDS_YOU = new Set<BuyerStage>(["payNow", "readyToCollect", "collected", "delivered"]);

/** Orders: cards on phones, a table from md; four filter groups. One request. */
export function BuyerOrders() {
  const t = useT();
  const f = useFormat();
  const labels = useBuyerLabels();
  const [params, setParams] = useSearchParams();
  const groupParam = params.get("show") as BuyerGroup | null;
  const group: BuyerGroup = groupParam && BUYER_GROUPS.includes(groupParam) ? groupParam : "active";
  const { data, error, loading, reload: load } = useLoad(getOrders, []);
  const orders = useMemo(() => data ?? [], [data]);

  const withStage = useMemo(
    () =>
      orders
        .map((o) => ({ order: o, stage: buyerStage(o) }))
        // Orders that need the buyer come first, then newest first.
        .sort((a, b) => Number(NEEDS_YOU.has(b.stage)) - Number(NEEDS_YOU.has(a.stage)) || Date.parse(b.order.createdAt) - Date.parse(a.order.createdAt)),
    [orders],
  );
  const counts = useMemo(() => {
    const c: Record<BuyerGroup, number> = { active: 0, ready: 0, done: 0, cancelled: 0 };
    for (const { stage } of withStage) c[buyerGroup(stage)] += 1;
    return c;
  }, [withStage]);
  const items = withStage.filter((x) => buyerGroup(x.stage) === group);
  type Row = (typeof items)[number];

  const title = (o: Order) => `${f.kg(o.quantity)} · ${labels.variety(o.variety)}`;

  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader title={t("buyer.orders.title")} />

      <div role="group" aria-label={t("buyer.groups.label")} className="mb-4 flex flex-wrap gap-2">
        {BUYER_GROUPS.map((g) => {
          const active = g === group;
          return (
            <button
              key={g}
              type="button"
              aria-pressed={active}
              onClick={() => setParams(g === "active" ? {} : { show: g }, { replace: true })}
              className={cn(
                "min-h-12 shrink-0 rounded-full border px-4 text-base font-semibold whitespace-nowrap",
                active ? "border-primary bg-primary text-primary-foreground" : "border-input/60 bg-card text-foreground hover:bg-accent",
              )}
            >
              {t(`buyer.groups.${g}`)}
              {!loading && <span className={cn("ml-1.5 tabular-nums", active ? "" : "text-muted-foreground")}>{counts[g]}</span>}
            </button>
          );
        })}
      </div>

      <DataList<Row>
        label={t("buyer.orders.listLabel")}
        items={items}
        getKey={(x) => x.order.id}
        loading={loading}
        error={error}
        onRetry={load}
        empty={
          orders.length === 0 ? (
            <EmptyState
              title={t("buyer.orders.emptyTitle")}
              description={t("buyer.orders.emptyBody")}
              action={
                <Link to={PATHS.buyerBuy} className={cn(buttonVariants(), "w-full sm:w-auto")}>
                  {t("buyer.orders.goBuy")}
                </Link>
              }
            />
          ) : (
            <EmptyState title={t("buyer.orders.emptyGroupTitle")} description={t("buyer.orders.emptyGroupBody")} offlineAware={false} />
          )
        }
        columns={[
          {
            id: "order",
            header: t("buyer.orders.columns.order"),
            cell: ({ order }) => (
              <Link to={orderPath(order.id)} className="font-semibold text-primary underline-offset-4 hover:underline">
                {order.orderNumber}
              </Link>
            ),
          },
          { id: "what", header: t("buyer.orders.columns.quantity"), cell: ({ order }) => title(order) },
          { id: "farmer", header: t("buyer.orders.columns.farmer"), cell: ({ order }) => personName(order.farmer) || "—", priority: 2 },
          { id: "total", header: t("buyer.orders.columns.total"), cell: ({ order }) => <Money amount={order.totalAmount} size="sm" />, align: "right" },
          { id: "status", header: t("buyer.orders.columns.status"), cell: ({ order, stage }) => <StageChip stage={stage} farmerName={personName(order.farmer)} /> },
          { id: "placed", header: t("buyer.orders.columns.placed"), cell: ({ order }) => f.date(order.placedAt ?? order.createdAt), priority: 3 },
        ]}
        renderCard={({ order, stage }) => (
          <Link
            to={orderPath(order.id)}
            aria-label={t("buyer.orders.open", { ref: order.orderNumber })}
            className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 hover:bg-accent"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-lg leading-tight font-bold break-words">{title(order)}</p>
                <p className="text-sm text-muted-foreground">
                  {order.orderNumber}
                  {personName(order.farmer) && ` · ${personName(order.farmer)}`}
                </p>
              </div>
              <IconChevronRight aria-hidden="true" className="mt-1 size-6 shrink-0 text-muted-foreground" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StageChip stage={stage} farmerName={personName(order.farmer)} />
              <Money amount={order.totalAmount} size="md" />
            </div>
            <p className="text-sm text-muted-foreground">{t("buyer.orders.placedOn", { date: f.date(order.placedAt ?? order.createdAt) })}</p>
          </Link>
        )}
      />
    </div>
  );
}

export default BuyerOrders;

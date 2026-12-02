/**
 * Farmer orders: cards on phones (ORD, buyer, produce · kg · KSh total, status,
 * one primary action when the farmer must act), a table from md up.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { IconChevronRight, IconSearch } from "@tabler/icons-react";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { DataList, type DataColumn } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusChip } from "@/components/ui/status-chip";
import { Money } from "@/components/ui/money";
import { Button } from "@/components/ui/button";
import { useFormat, useT } from "@/i18n";
import { PATHS } from "@/lib/navigation";
import { farmerOrderGroup } from "@/lib/status";
import { cn } from "@/lib/utils";
import { getFarmerOrders, personName, type FarmerOrder } from "@/services/farmerService";
import { farmerOrderAction, useLoad, useVarietyLabel } from "@/components/farmer/farmer-utils";
import "@/i18n/ns/farmer";

type Filter = "all" | "needsYou" | "active" | "finished";
const FILTERS: Filter[] = ["all", "needsYou", "active", "finished"];

function filterOf(order: FarmerOrder): Exclude<Filter, "all"> {
  if (farmerOrderAction(order)) return "needsYou";
  const group = farmerOrderGroup(order.status);
  if (["COMPLETED", "CANCELLED", "REJECTED"].includes(group)) return "finished";
  return "active";
}

const detailPath = (o: FarmerOrder) => `${PATHS.farmerOrders}/${encodeURIComponent(o.id)}`;

function OrderCard({ order }: { order: FarmerOrder }) {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const action = farmerOrderAction(order);
  return (
    <Link
      to={detailPath(order)}
      className={cn(
        "flex flex-col gap-3 rounded-xl bg-card p-4 hover:bg-accent/40",
        action ? "border-2 border-warning" : "border border-border",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-muted-foreground tabular-nums">{order.orderNumber}</span>
        <StatusChip kind="farmerOrderShort" status={order.status} />
      </div>
      <div>
        <p className="text-lg font-bold">{personName(order.buyer) || t("farmer.common.buyer")}</p>
        <p className="text-base">{t("farmer.orders.produceLine", { variety: variety(order.variety), kg: f.kg(order.quantity) })}</p>
      </div>
      <Money amount={order.totalAmount} size="lg" label={t("farmer.order.total")} />
      {action ? (
        <span className="flex min-h-12 w-full items-center justify-center rounded-lg bg-primary px-4 text-base font-semibold text-primary-foreground">
          {t(action)}
        </span>
      ) : (
        <span className="flex items-center gap-1 text-base font-semibold text-primary">
          {t("common.actions.viewDetails")}
          <IconChevronRight aria-hidden="true" className="size-5" />
        </span>
      )}
    </Link>
  );
}

export function FarmerOrders() {
  const t = useT();
  const f = useFormat();
  const variety = useVarietyLabel();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const { data, error, loading, reload } = useLoad((signal) => getFarmerOrders(signal), []);

  const orders = useMemo(() => {
    const list = [...(data ?? [])];
    list.sort((a, b) => {
      const an = filterOf(a) === "needsYou" ? 0 : 1;
      const bn = filterOf(b) === "needsYou" ? 0 : 1;
      if (an !== bn) return an - bn;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    const q = query.trim().toLowerCase();
    const matches = (o: FarmerOrder) =>
      !q || [o.orderNumber, personName(o.buyer), variety(o.variety ?? "")].some((v) => String(v ?? "").toLowerCase().includes(q));
    return list.filter((o) => (filter === "all" || filterOf(o) === filter) && matches(o));
  }, [data, filter, query, variety]);

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: data?.length ?? 0, needsYou: 0, active: 0, finished: 0 };
    (data ?? []).forEach((o) => (c[filterOf(o)] += 1));
    return c;
  }, [data]);

  const columns: DataColumn<FarmerOrder>[] = [
    {
      id: "order",
      header: t("farmer.orders.columns.order"),
      cell: (o) => (
        <Link to={detailPath(o)} className="font-semibold text-primary underline-offset-4 hover:underline">
          {o.orderNumber}
        </Link>
      ),
    },
    { id: "buyer", header: t("farmer.orders.columns.buyer"), cell: (o) => personName(o.buyer) || t("farmer.common.buyer") },
    {
      id: "produce",
      header: t("farmer.orders.columns.produce"),
      cell: (o) => t("farmer.orders.produceLine", { variety: variety(o.variety), kg: f.kg(o.quantity) }),
      priority: 2,
    },
    { id: "total", header: t("farmer.orders.columns.total"), cell: (o) => <Money amount={o.totalAmount} size="sm" />, align: "right" },
    { id: "status", header: t("farmer.orders.columns.status"), cell: (o) => <StatusChip kind="farmerOrderShort" status={o.status} size="sm" /> },
    {
      id: "action",
      header: <span className="sr-only">{t("farmer.orders.columns.action")}</span>,
      cell: (o) => {
        const action = farmerOrderAction(o);
        return (
          <Button size="sm" variant={action ? "default" : "outline"} nativeButton={false} render={<Link to={detailPath(o)} />}>
            {action ? t(action) : t("common.actions.viewDetails")}
          </Button>
        );
      },
      align: "right",
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col">
      <PageHeader title={t("farmer.orders.title")} description={t("farmer.orders.description")} />
      {data && data.length > 3 && (
        <div className="relative mb-3">
          <label htmlFor="orders-search" className="sr-only">
            {t("farmer.ordersMore.searchLabel")}
          </label>
          <IconSearch aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input id="orders-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("farmer.ordersMore.searchPlaceholder")} className="pl-10" />
        </div>
      )}
      {data && data.length > 0 && (
        <div role="group" aria-label={t("farmer.orders.filterLabel")} className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
          {FILTERS.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={cn(
                "inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full border px-4 text-base font-semibold",
                filter === key ? "border-primary bg-primary text-primary-foreground" : "border-input/60 bg-card text-foreground hover:bg-accent",
              )}
            >
              {t(`farmer.orders.filters.${key}`)}
              <span className="tabular-nums">({counts[key]})</span>
            </button>
          ))}
        </div>
      )}
      <DataList
        label={t("farmer.orders.listLabel")}
        items={orders}
        getKey={(o) => o.id}
        columns={columns}
        renderCard={(o) => <OrderCard order={o} />}
        loading={loading && !data}
        error={error && !data ? error : undefined}
        errorMessage={t("farmer.common.loadFailed")}
        onRetry={reload}
        empty={
          data && data.length > 0 ? (
            <EmptyState title={t("farmer.orders.emptyFiltered")} offlineAware={false} />
          ) : (
            <EmptyState title={t("farmer.orders.emptyTitle")} description={t("farmer.orders.emptyBody")} />
          )
        }
      />
    </div>
  );
}

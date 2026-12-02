/**
 * Pickup schedules: the transporter's trips farmers can book, and a
 * one-column "Create and publish" form (the transporter picks the centre, time presets).
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { IconChevronRight, IconPlus } from "@tabler/icons-react";
import { useAuth } from "@/contexts/AuthContext";
import { useFormat, useT } from "@/i18n";
import { num, transportApi, type PickupSchedule } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusChip } from "@/components/ui/status-chip";
import { Button } from "@/components/ui/button";
import { OpsCard, useLoad } from "@/components/ops/kit";
import { useSchedulePrice, useScheduleWhen } from "@/components/ops/transport";
import { ScheduleDialog } from "@/components/ops/ScheduleDialog";
import { HowDoI } from "@/help/HowDoI";
import "@/i18n/ns/ops";

const PAST = ["COMPLETED", "CANCELLED"];

/** Upcoming = not finished and not before today (Nairobi). */
function isUpcoming(s: PickupSchedule): boolean {
  if (PAST.includes(String(s.status).toUpperCase())) return false;
  return String(s.scheduledDate).slice(0, 10) >= new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10);
}

export function PickupScheduleManagement() {
  const t = useT();
  const f = useFormat();
  const { user } = useAuth();
  const when = useScheduleWhen();
  const list = useLoad(() => transportApi.schedules(user?.id), [user?.id]);
  const price = useSchedulePrice();
  const [createOpen, setCreateOpen] = useState(false);
  const [view, setView] = useState<"upcoming" | "past">("upcoming");
  const all = list.data ?? [];
  const upcoming = all.filter(isUpcoming).sort((a, b) => new Date(a.scheduledDate).getTime() - new Date(b.scheduledDate).getTime());
  const past = all.filter((s) => !isUpcoming(s)).sort((a, b) => new Date(b.scheduledDate).getTime() - new Date(a.scheduledDate).getTime());
  const rows = view === "upcoming" ? upcoming : past;

  const card = (s: PickupSchedule) => (
    <OpsCard as="article">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-lg font-bold">{s.route}</h2>
          <p className="text-base text-muted-foreground">{s.aggregationCenter?.name}</p>
          <p className="text-base font-semibold">{when(s)}</p>
        </div>
        <StatusChip kind="pickupSchedule" status={s.status} />
      </div>
      <p className="text-base">
        {t("ops.transport.schedules.booked", { used: f.kg(num(s.usedCapacity)), total: f.kg(s.totalCapacity) })}
      </p>
      {price(s) && <p className="text-base">{price(s)}</p>}
      <Link
        to={`/dashboard/transport-provider/pickup-schedules/${s.id}`}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-input/60 bg-card px-5 text-base font-semibold hover:bg-accent md:min-h-10 md:w-auto md:self-start"
      >
        {t("ops.transport.schedules.openBookings")}
        <IconChevronRight aria-hidden="true" className="size-5" />
      </Link>
    </OpsCard>
  );

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t("ops.transport.schedules.title")}
        description={t("ops.transport.schedules.description")}
        actions={
          <Button className="w-full md:w-auto" onClick={() => setCreateOpen(true)}>
            <IconPlus aria-hidden="true" />
            {t("ops.transport.schedules.create")}
          </Button>
        }
      />
      <HowDoI guides={["transport-trip", "transport-bookings", "transport-change-trip"]} />
      <div role="group" aria-label={t("ops.transport.schedules.show")} className="flex flex-wrap gap-2">
        {(["upcoming", "past"] as const).map((v) => (
          <Button key={v} className="max-w-full whitespace-normal" variant={view === v ? "secondary" : "outline"} aria-pressed={view === v} onClick={() => setView(v)}>
            {t(`ops.transport.schedules.views.${v}`)} ({v === "upcoming" ? upcoming.length : past.length})
          </Button>
        ))}
      </div>
      <DataList<PickupSchedule>
        label={t("ops.transport.schedules.title")}
        items={rows}
        getKey={(s) => s.id}
        loading={list.loading}
        error={list.error || undefined}
        onRetry={list.reload}
        empty={
          view === "past" && all.length > 0 ? (
            <EmptyState title={t("ops.transport.schedules.noPast")} offlineAware={false} />
          ) : view === "upcoming" && past.length > 0 ? (
            <EmptyState title={t("ops.transport.schedules.noUpcoming")} description={t("ops.transport.schedules.noUpcomingBody", { count: past.length })} offlineAware={false} />
          ) : (
            <EmptyState title={t("ops.transport.schedules.empty")} description={t("ops.transport.schedules.emptyBody")} />
          )
        }
        renderCard={card}
        columns={[
          {
            id: "route",
            header: t("ops.transport.schedules.route"),
            cell: (s) => (
              <Link className="font-semibold text-primary underline-offset-4 hover:underline" to={`/dashboard/transport-provider/pickup-schedules/${s.id}`}>
                {s.route}
              </Link>
            ),
          },
          { id: "centre", header: t("ops.aggregation.centre"), cell: (s) => s.aggregationCenter?.name ?? "" },
          { id: "when", header: t("ops.common.when"), cell: (s) => when(s) },
          { id: "cap", header: t("ops.transport.schedules.capacity"), cell: (s) => `${f.kg(num(s.usedCapacity))} / ${f.kg(s.totalCapacity)}` },
          { id: "status", header: t("ops.common.status"), cell: (s) => <StatusChip kind="pickupSchedule" status={s.status} size="sm" /> },
        ]}
      />
      {createOpen && (
        <ScheduleDialog
          onClose={() => setCreateOpen(false)}
          onSaved={() => {
            setCreateOpen(false);
            void list.reload();
          }}
        />
      )}
    </div>
  );
}

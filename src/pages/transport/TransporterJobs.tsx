/**
 * Transporter home: one list of jobs. "My jobs" first — on the road, then
 * accepted, then delivered and waiting to be closed (each with its next step
 * pinned at the bottom while the card is in view) — farm pickups in the next
 * days, then open requests to accept with an agreed price.
 */
import { Link } from "react-router-dom";
import { nairobiToday } from "@/lib/format";
import { IconChevronRight } from "@tabler/icons-react";
import { useAuth } from "@/contexts/AuthContext";
import { useFormat, useT } from "@/i18n";
import { num, transportApi, type TransportRequest } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { Section, useLoad } from "@/components/ops/kit";
import { JobCard, useScheduleWhen } from "@/components/ops/transport";
import { OpsCard } from "@/components/ops/kit";
import { HowDoI } from "@/help/HowDoI";
import "@/i18n/ns/ops";

const MINE_ACTIVE = ["ACCEPTED", "IN_TRANSIT_PICKUP", "IN_TRANSIT_DELIVERY", "DELIVERED"];
/** On the road first, then accepted, then delivered (to close). */
const MINE_ORDER: Record<string, number> = { IN_TRANSIT_DELIVERY: 0, IN_TRANSIT_PICKUP: 0, ACCEPTED: 1, DELIVERED: 2 };

export function TransporterJobs() {
  const t = useT();
  const { user } = useAuth();
  const list = useLoad(() => transportApi.requests(), []);
  const all: TransportRequest[] = list.data ?? [];
  const mine = all
    .filter((r) => r.providerId === user?.id && MINE_ACTIVE.includes(r.status))
    .sort((a, b) => (MINE_ORDER[a.status] ?? 3) - (MINE_ORDER[b.status] ?? 3));
  const open = all.filter((r) => r.status === "PENDING" && !r.providerId);
  const f = useFormat();
  const when = useScheduleWhen();
  // Farm pickups: the transporter's own published trips in the next 3 days (bookings to collect).
  const trips = useLoad(() => transportApi.schedules(user?.id), [user?.id]);
  const nowDay = nairobiToday();
  const soonDay = new Date(new Date(`${nowDay}T12:00:00Z`).getTime() + 3 * 86_400_000).toISOString().slice(0, 10);
  const soon = (trips.data ?? [])
    .filter((s) => ["PUBLISHED", "ACTIVE"].includes(String(s.status).toUpperCase()))
    .filter((s) => {
      const d = String(s.scheduledDate).slice(0, 10);
      return d >= nowDay && d <= soonDay;
    })
    .sort((a, b) => `${a.scheduledDate}${a.scheduledTime ?? ""}`.localeCompare(`${b.scheduledDate}${b.scheduledTime ?? ""}`));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.transport.jobs.title")} />
      <HowDoI guides={["transport-job", "transport-road", "transport-paid"]} />
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : list.loading && !list.data ? (
        <SkeletonList count={3} />
      ) : (
        <>
          <Section id="mine" title={t("ops.transport.jobs.mine")} count={mine.length}>
            {mine.length === 0 ? (
              <EmptyState title={t("ops.transport.jobs.noMine")} description={t("ops.transport.jobs.noMineBody")} />
            ) : (
              <ul className="flex flex-col gap-3">
                {mine.map((j) => (
                  <li key={j.id}>
                    <JobCard job={j} onChanged={() => void list.reload()} />
                  </li>
                ))}
              </ul>
            )}
          </Section>
          {soon.length > 0 && (
            <Section id="trips" title={t("ops.transport.jobs.farmPickups")} count={soon.length}>
              <ul className="flex flex-col gap-3">
                {soon.map((s) => (
                  <li key={s.id}>
                    <OpsCard as="article">
                      <div className="min-w-0">
                        <h3 className="text-lg font-bold">{s.route}</h3>
                        <p className="text-base font-semibold">{when(s)}</p>
                        <p className="text-base text-muted-foreground">
                          {[s.aggregationCenter?.name, t("ops.transport.schedules.booked", { used: f.kg(num(s.usedCapacity)), total: f.kg(s.totalCapacity) })].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <Link
                        to={`/dashboard/transport-provider/pickup-schedules/${s.id}`}
                        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-input/60 bg-card px-5 text-base font-semibold hover:bg-accent md:min-h-10 md:w-auto md:self-start"
                      >
                        {t("ops.transport.schedules.openBookings")}
                        <IconChevronRight aria-hidden="true" className="size-5" />
                      </Link>
                    </OpsCard>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          <Section id="open" title={t("ops.transport.jobs.open")} count={open.length}>
            {open.length === 0 ? (
              <EmptyState title={t("ops.transport.jobs.noOpen")} description={t("ops.transport.jobs.noOpenBody")} />
            ) : (
              <ul className="flex flex-col gap-3">
                {open.map((j) => (
                  <li key={j.id}>
                    <JobCard job={j} onChanged={() => void list.reload()} />
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </>
      )}
    </div>
  );
}

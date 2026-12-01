/**
 * Transporter home: one list of jobs. "My jobs" first (each with its next
 * stage button), then open requests to accept with an agreed price.
 */
import { useAuth } from "@/contexts/AuthContext";
import { useT } from "@/i18n";
import { transportApi, type TransportRequest } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { Section, useLoad } from "@/components/ops/kit";
import { JobCard } from "@/components/ops/transport";
import "@/i18n/ns/ops";

const MINE_ACTIVE = ["ACCEPTED", "IN_TRANSIT_PICKUP", "IN_TRANSIT_DELIVERY", "DELIVERED"];

export function TransporterJobs() {
  const t = useT();
  const { user } = useAuth();
  const list = useLoad(() => transportApi.requests(), []);
  const all: TransportRequest[] = list.data ?? [];
  const mine = all.filter((r) => r.providerId === user?.id && MINE_ACTIVE.includes(r.status));
  const open = all.filter((r) => r.status === "PENDING" && !r.providerId);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.transport.jobs.title")} />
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

/** Active: jobs on the road right now (picked up, not yet delivered). */
import { useAuth } from "@/contexts/AuthContext";
import { useT } from "@/i18n";
import { transportApi } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { useLoad } from "@/components/ops/kit";
import { JobCard } from "@/components/ops/transport";
import "@/i18n/ns/ops";

const ON_ROAD = ["IN_TRANSIT_PICKUP", "IN_TRANSIT_DELIVERY"];

export default function ActiveDeliveries() {
  const t = useT();
  const { user } = useAuth();
  const list = useLoad(() => transportApi.requests(), []);
  const jobs = (list.data ?? []).filter((r) => r.providerId === user?.id && ON_ROAD.includes(r.status));
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("ops.transport.active.title")} description={t("ops.transport.active.description")} />
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : list.loading && !list.data ? (
        <SkeletonList count={2} />
      ) : jobs.length === 0 ? (
        <EmptyState title={t("ops.transport.active.empty")} description={t("ops.transport.active.emptyBody")} />
      ) : (
        <ul className="flex flex-col gap-3">
          {jobs.map((j) => (
            <li key={j.id}>
              <JobCard job={j} onChanged={() => void list.reload()} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

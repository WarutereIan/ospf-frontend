/**
 * Staff home: this month's real numbers (one analytics request), what needs a staff member
 * (listings waiting for approval), the collection centres' stock, and the latest back-office
 * actions. Four requests, no client-side "scores", no charts built from guesses. Deeper analysis
 * lives on the Analytics and Reports screens.
 */
import { Link } from "react-router-dom";
import { IconClipboardCheck, IconFileText, IconUsers } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { useAuth } from "@/contexts/AuthContext";
import { apiGet } from "@/lib/api-client";
import { PATHS } from "@/lib/navigation";
import { aggApi, num, staffApi, type ActivityLog } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Fact, Facts, OpsCard, Section, useLoad } from "@/components/ops/kit";
import { useActionLabel } from "@/components/ops/activity";
import { ProgrammeTargetsSection } from "@/components/ops/ProgrammeTargets";
import "@/i18n/ns/ops";

interface MonthStats {
  totalOrders?: number;
  totalRevenue?: number;
  totalFarmers?: number;
  totalBuyers?: number;
  totalStock?: number;
}

const quiet = { showErrorToast: false } as const;
/** Listings fetched to count the approval queue; more than this shows as "100+". */
const QUEUE_PAGE = 100;

const linkButton =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-input/60 bg-card px-5 text-base font-semibold hover:bg-accent md:min-h-10";

export function StaffDashboard() {
  const t = useT();
  const isAdmin = useAuth().role === "admin";
  const f = useFormat();

  const stats = useLoad(() => apiGet<MonthStats>("/analytics/dashboard-stats", { timeRange: "month" }, quiet), []);
  const queue = useLoad(
    () =>
      apiGet<unknown>("/marketplace/listings/pending-approval", { limit: QUEUE_PAGE }, quiet).then((r) =>
        Array.isArray(r) ? r.length : Array.isArray((r as { data?: unknown[] })?.data) ? (r as { data: unknown[] }).data.length : 0,
      ),
    [],
  );
  const centres = useLoad(() => aggApi.centers(), []);
  const logs = useLoad(() => staffApi.activityLogs({ limit: 8 }), []);

  const s = stats.data;
  const roleLabel = (r?: string | null) => (r ? t.dynamic(`common.roles.${r.toLowerCase()}`, undefined, "") : "");
  const who = (l: ActivityLog) => l.userName || [l.user?.profile?.firstName, l.user?.profile?.lastName].filter(Boolean).join(" ") || t("ops.staff.home.someone");
  const actionLabel = useActionLabel();
  const what = (l: ActivityLog) => {
    const x = l as ActivityLog & { actionLabel?: string; actionLabelSw?: string };
    return l.action ? actionLabel(l.action, x.actionLabel, l.metadata, x.actionLabelSw) : t("ops.staff.home.anAction");
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={isAdmin ? t("ops.staff.home.adminTitle") : t("ops.staff.home.title")}
        description={t("ops.staff.home.description")}
        actions={
          <>
            <Link to="/dashboard/staff/users" className={linkButton}>
              <IconUsers aria-hidden="true" className="size-5" />
              {t("ops.staff.home.users")}
            </Link>
            <Link to="/dashboard/staff/reports" className={linkButton}>
              <IconFileText aria-hidden="true" className="size-5" />
              {t("ops.staff.home.reports")}
            </Link>
          </>
        }
      />

      <Section id="month" title={t("ops.staff.home.thisMonth")}>
        {stats.error ? (
          <ErrorState error={stats.error} onRetry={stats.reload} />
        ) : !s ? (
          <SkeletonList count={1} />
        ) : (
          <OpsCard>
            <Facts className="sm:grid-cols-3 lg:grid-cols-5">
              <Fact big label={t("ops.staff.home.orders")}>{f.number(num(s.totalOrders))}</Fact>
              <Fact big label={t("ops.staff.home.deliveredValue")}>{f.money(num(s.totalRevenue))}</Fact>
              <Fact big label={t("ops.staff.home.farmers")}>{f.number(num(s.totalFarmers))}</Fact>
              <Fact big label={t("ops.staff.home.buyers")}>{f.number(num(s.totalBuyers))}</Fact>
              <Fact big label={t("ops.staff.home.stock")}>{f.kg(num(s.totalStock))}</Fact>
            </Facts>
            <p className="text-sm text-muted-foreground">{t("ops.staff.home.monthNote")}</p>
          </OpsCard>
        )}
      </Section>

      <ProgrammeTargetsSection isAdmin={isAdmin} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Section id="attention" title={t("ops.staff.home.needsYou")}>
          {queue.error ? (
            <ErrorState error={queue.error} onRetry={queue.reload} />
          ) : queue.data === undefined ? (
            <SkeletonList count={1} />
          ) : queue.data === 0 ? (
            <EmptyState icon={IconClipboardCheck} title={t("ops.staff.home.noApprovals")} offlineAware={false} />
          ) : (
            <OpsCard>
              <p className="text-base">
                {t("ops.staff.home.approvalsWaiting", {
                  count: queue.data,
                  shown: queue.data >= QUEUE_PAGE ? `${QUEUE_PAGE}+` : String(queue.data),
                })}
              </p>
              <Link
                to={PATHS.leadApprovals}
                className="inline-flex min-h-12 max-w-full items-center justify-center gap-2 self-start rounded-lg bg-primary px-5 text-center text-base font-semibold text-primary-foreground hover:bg-primary-hover md:min-h-10"
              >
                <IconClipboardCheck aria-hidden="true" className="size-5" />
                {t("ops.staff.home.openApprovals")}
              </Link>
            </OpsCard>
          )}
        </Section>

        <Section id="centres" title={t("ops.staff.home.centres")} count={centres.data?.length}>
          {centres.error ? (
            <ErrorState error={centres.error} onRetry={centres.reload} />
          ) : !centres.data ? (
            <SkeletonList count={1} />
          ) : centres.data.length === 0 ? (
            <EmptyState title={t("ops.staff.home.noCentres")} offlineAware={false} />
          ) : (
            <div className="rounded-xl border border-border bg-card">
              <Table label={t("ops.staff.home.centres")}>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">{t("ops.common.name")}</TableHead>
                    <TableHead scope="col" className="text-right">
                      {t("ops.staff.home.inStock")}
                    </TableHead>
                    <TableHead scope="col" className="text-right">
                      {t("ops.staff.home.space")}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {centres.data.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="text-base font-semibold">
                        <span className="block">{c.name}</span>
                        {c.location && <span className="block text-sm font-normal text-muted-foreground">{c.location}</span>}
                      </TableCell>
                      <TableCell className="text-right text-base tabular-nums">{f.kg(num(c.currentStock))}</TableCell>
                      <TableCell className="text-right text-base tabular-nums">{f.kg(Math.max(0, num(c.totalCapacity) - num(c.currentStock)))}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Section>
      </div>

      <Section
        id="recent"
        title={t("ops.staff.home.recent")}
        action={
          <Link to="/dashboard/staff/activity-logs" className="inline-flex min-h-12 items-center text-base font-semibold text-primary underline-offset-4 hover:underline md:min-h-10">
            {t("ops.staff.home.allActivity")}
          </Link>
        }
      >
        {logs.error ? (
          <ErrorState error={logs.error} onRetry={logs.reload} />
        ) : !logs.data ? (
          <SkeletonList count={2} />
        ) : logs.data.logs.length === 0 ? (
          <EmptyState title={t("ops.staff.home.noActivity")} offlineAware={false} />
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card">
            {logs.data.logs.map((l) => (
              <li key={l.id} className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2">
                <span className="min-w-0 text-base">
                  <span className="font-semibold">{what(l)}</span>
                  <span className="text-muted-foreground">
                    {" · "}
                    {who(l)}
                    {l.userRole && roleLabel(l.userRole) ? ` (${roleLabel(l.userRole)})` : ""}
                  </span>
                </span>
                <span className="text-sm text-muted-foreground">{f.relativeDateTime(l.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

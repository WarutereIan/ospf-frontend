/**
 * Activity log: who did what, in readable rows. Filter options come from the
 * data itself (GET /staff/activity-logs/filters), so a filter always matches.
 */
import { useEffect, useMemo, useState } from "react";
import { useFormat, useLanguage, useT } from "@/i18n";
import { staffApi, type ActivityLog } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { InlineError, OpsCard, useErrorText, useLoad } from "@/components/ops/kit";
import { IconDownload } from "@tabler/icons-react";
import { downloadCsv } from "@/lib/csv";
import { nairobiToday } from "@/lib/format";
import { showSuccess } from "@/lib/toast";
import { staffParityApi } from "@/services/parityOpsApi";
import { useActionLabel } from "@/components/ops/activity";
import "@/i18n/ns/ops";

type Opt = { value: string; label?: string; count?: number } | string;
const optValue = (o: Opt) => (typeof o === "string" ? o : o.value);
const optLabel = (o: Opt) => (typeof o === "string" ? o.replace(/_/g, " ").toLowerCase() : o.label ?? o.value);
const PAGE = 50;

/** "John Mutua", "ORD-…", "new status: Completed", "reason: …" — never raw ids or enums. */
function useDetail() {
  const t = useT();
  return (log: ActivityLog): string => {
    const m = (log.metadata && typeof log.metadata === "object" ? log.metadata : {}) as Record<string, unknown>;
    const parts: string[] = [];
    for (const k of ["orderNumber", "requestNumber", "scheduleNumber", "transactionNumber", "batchId", "name", "groupName"]) {
      if (typeof m[k] === "string" && m[k]) parts.push(String(m[k]));
    }
    if (typeof m.newPaymentStatus === "string") {
      const word = t.dynamic(`ops.common.paymentStatus.${m.newPaymentStatus.toUpperCase()}`, undefined, "") || t.dynamic(`status.inputPayment.${m.newPaymentStatus.toUpperCase()}`, undefined, "");
      if (word) parts.push(t("ops.staff.logs.newStatus", { status: word }));
      if (typeof m.transactionReference === "string") parts.push(m.transactionReference);
    }
    const changed = typeof m.newStatus === "string" && m.newStatus !== m.oldStatus;
    const status = changed ? (m.newStatus as string) : typeof m.status === "string" && !m.newPaymentStatus ? m.status : null;
    if (status) {
      const kind = String(log.entityType ?? "").toUpperCase().includes("INPUT") ? "inputOrder" : String(log.entityType ?? "").toUpperCase().includes("TRANSPORT") ? "transportRequest" : "order";
      const word = t.dynamic(`status.${kind}.${status.toUpperCase()}`, undefined, "") || t.dynamic(`ops.staff.userStatus.${status.toUpperCase()}`, undefined, "");
      if (word) parts.push(t("ops.staff.logs.newStatus", { status: word }));
    }
    if (typeof m.newRole === "string") parts.push(t("ops.staff.logs.newRole", { role: t.dynamic(`common.roles.${m.newRole.toLowerCase()}`, undefined, "") }));
    if (typeof m.count === "number") parts.push(t("ops.staff.logs.count", { count: m.count }));
    if (typeof m.reason === "string" && m.reason) parts.push(t("ops.staff.logs.reason", { reason: m.reason }));
    return parts.join(" · ");
  };
}

export function ActivityLogs() {
  const t = useT();
  const f = useFormat();
  const detail = useDetail();
  const actionLabel = useActionLabel();
  const filters = useLoad(() => staffApi.activityFilters(), []);
  const [action, setAction] = useState("all");
  const [role, setRole] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => {
    const h = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(h);
  }, [search]);
  useEffect(() => setLimit(PAGE), [action, role, from, to, q]);
  const list = useLoad(
    () =>
      staffApi.activityLogs({
        limit,
        action: action === "all" ? undefined : action,
        role: role === "all" ? undefined : role,
        startDate: from || undefined,
        endDate: to ? `${to}T23:59:59` : undefined,
        searchQuery: q || undefined,
      }),
    [limit, action, role, from, to, q],
  );
  const logs = list.data?.logs ?? [];
  const total = list.data?.total;
  const roleLabel = (r?: string | null) => (r ? t.dynamic(`common.roles.${r.toLowerCase()}`, undefined, "") : "");
  const who = (l: ActivityLog) => l.userName ?? [l.user?.profile?.firstName, l.user?.profile?.lastName].filter(Boolean).join(" ") ?? "";
  const what = (l: ActivityLog) => {
    const x = l as ActivityLog & { actionLabel?: string; actionLabelSw?: string };
    return actionLabel(l.action, x.actionLabel, l.metadata, x.actionLabelSw);
  };
  const errorText = useErrorText();
  const { language } = useLanguage();
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  /** Server CSV with the same filters (up to 10 000 rows); an older server: the rows on screen. */
  const exportCsv = async () => {
    setExporting(true);
    setExportError(null);
    const filename = `activity-log-${nairobiToday()}.csv`;
    try {
      const ok = await staffParityApi.exportActivityLogs(
        {
          action: action === "all" ? undefined : action,
          role: role === "all" ? undefined : role,
          startDate: from || undefined,
          endDate: to ? `${to}T23:59:59` : undefined,
          searchQuery: q || undefined,
          lang: language,
        },
        filename,
      );
      if (ok) {
        showSuccess(t("ops.staff.logs.exported"));
      } else {
        downloadCsv(
          filename,
          [t("ops.staff.logs.csvWhen"), t("ops.staff.logs.csvWho"), t("ops.staff.logs.csvRole"), t("ops.staff.logs.csvWhat"), t("ops.staff.logs.csvDetails")],
          logs.map((l) => [f.dateTime(l.createdAt), who(l), roleLabel(l.userRole ?? l.user?.role), what(l), detail(l)]),
        );
        showSuccess(t("ops.staff.logs.exportedShown", { count: logs.length }));
      }
    } catch (e) {
      setExportError(errorText(e, "ops.staff.logs.exportFailed"));
    } finally {
      setExporting(false);
    }
  };

  const actionOptions = useMemo(
    () => [{ value: "all", label: t("ops.staff.logs.allActions") }, ...(filters.data?.actions ?? []).map((o) => ({ value: optValue(o), label: actionLabel(optValue(o), typeof o === "string" ? null : o.label, undefined, typeof o === "string" ? null : (o as { labelSw?: string }).labelSw) }))],
    [filters.data, t, actionLabel],
  );
  const roleOptions = useMemo(
    () => [
      { value: "all", label: t("ops.staff.logs.allRoles") },
      ...((filters.data as { roles?: Opt[] } | null)?.roles ?? []).map((o) => ({ value: optValue(o), label: roleLabel(optValue(o)) || optLabel(o) })),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filters.data, t],
  );

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t("ops.staff.logs.title")}
        description={t("ops.staff.logs.description")}
        actions={
          <Button variant="outline" className="w-full md:w-auto" disabled={exporting || (!list.data && !!list.loading)} onClick={exportCsv}>
            <IconDownload aria-hidden="true" />
            {exporting ? t("ops.staff.logs.exporting") : t("ops.staff.logs.export")}
          </Button>
        }
      />
      <InlineError>{exportError}</InlineError>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <Field className="lg:col-span-2">
          <FieldLabel>{t("ops.common.searchLabel")}</FieldLabel>
          <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("ops.staff.logs.searchPlaceholder")} />
        </Field>
        {filters.data ? (
          <>
            <Field>
              <FieldLabel>{t("ops.staff.logs.action")}</FieldLabel>
              <OptionSelect value={action} onValueChange={setAction} options={actionOptions} />
            </Field>
            <Field>
              <FieldLabel>{t("ops.staff.logs.byRole")}</FieldLabel>
              <OptionSelect value={role} onValueChange={setRole} options={roleOptions} />
            </Field>
          </>
        ) : (
          <p className="text-sm text-muted-foreground sm:col-span-2 lg:col-span-2">{filters.loading ? t("common.states.loading") : t("ops.staff.logs.noFilters")}</p>
        )}
        <div className="grid grid-cols-2 gap-3 sm:col-span-2 lg:col-span-2">
          <Field>
            <FieldLabel>{t("ops.common.from")}</FieldLabel>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field>
            <FieldLabel>{t("ops.common.to")}</FieldLabel>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
        </div>
      </div>
      {typeof total === "number" && <p className="text-base text-muted-foreground">{t("ops.staff.logs.showing", { shown: logs.length, total })}</p>}
      <DataList<ActivityLog>
        label={t("ops.staff.logs.title")}
        items={logs}
        getKey={(l) => l.id}
        loading={list.loading}
        error={list.error || undefined}
        onRetry={list.reload}
        empty={<EmptyState title={t("ops.staff.logs.empty")} />}
        renderCard={(l) => (
          <OpsCard as="article">
            <p className="text-base font-semibold">{what(l)}</p>
            <p className="text-base">
              {who(l)}
              {l.userRole ? ` (${roleLabel(l.userRole)})` : ""}
            </p>
            {detail(l) && <p className="text-base text-muted-foreground">{detail(l)}</p>}
            <p className="text-sm text-muted-foreground">{f.dateTime(l.createdAt)}</p>
          </OpsCard>
        )}
        columns={[
          { id: "when", header: t("ops.common.when"), cell: (l) => <span className="whitespace-nowrap">{f.dateTime(l.createdAt)}</span> },
          {
            id: "who",
            header: t("ops.staff.logs.who"),
            cell: (l) => (
              <span className="flex flex-col">
                <span className="font-semibold">{who(l)}</span>
                {l.userRole && <span className="text-sm text-muted-foreground">{roleLabel(l.userRole)}</span>}
              </span>
            ),
          },
          { id: "what", header: t("ops.staff.logs.what"), cell: what, className: "whitespace-normal" },
          { id: "detail", header: t("ops.staff.logs.details"), cell: (l) => <span className="block max-w-md break-words">{detail(l)}</span>, priority: 2, className: "whitespace-normal" },
        ]}
      />
      {typeof total === "number" && logs.length < total && (
        <Button variant="outline" className="w-full md:w-auto md:self-start" disabled={list.loading} onClick={() => setLimit((l) => Math.min(500, l + PAGE))}>
          {t("ops.common.loadMore")}
        </Button>
      )}
    </div>
  );
}

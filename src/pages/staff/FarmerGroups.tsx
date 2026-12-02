/**
 * Farmer groups: list, create/edit with Locations pickers (county → sub-county
 * → ward from the Locations list, no free text), and a group page to add or
 * remove members and choose the lead farmer.
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { IconPlus, IconStar } from "@tabler/icons-react";
import { useT } from "@/i18n";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { isNotSupported, personName, staffApi, type AdminUser, type FarmerGroup } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { PageSkeleton } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { staffParityApi } from "@/services/parityOpsApi";
import { LocationPickers } from "@/components/ops/LocationPickers";
import { useNoLocations } from "@/components/ops/location-options";
import { Fact, Facts, InlineError, OpsCard, OpsDialog, Section, TelLink, displayPhone, useErrorText, useLoad } from "@/components/ops/kit";
import "@/i18n/ns/ops";

const BASE = "/dashboard/staff/farmer-groups";
type Member = NonNullable<FarmerGroup["members"]>[number];
const memberId = (m: Member) => m.userId ?? m.user?.id ?? m.id;
const memberName = (m: Member, fallback: string) => [m.firstName, m.lastName].filter(Boolean).join(" ") || personName(m.user as never, fallback);
const memberPhone = (m: Member) => m.user?.phone ?? m.phone ?? null;

export function FarmerGroups() {
  const { id } = useParams();
  return id ? <GroupPage id={id} /> : <GroupList />;
}

function GroupList() {
  const t = useT();
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const h = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(h);
  }, [search]);
  const list = useLoad(() => staffApi.groups({ search: q || undefined }), [q]);
  const [createOpen, setCreateOpen] = useState(false);
  const where = (g: FarmerGroup) => [g.ward, g.subCounty, g.county].filter(Boolean).join(", ");
  const lead = (g: FarmerGroup) => (g.leadFarmer ? personName(g.leadFarmer, "") : "");

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t("ops.staff.groups.title")}
        actions={
          <Button className="w-full md:w-auto" onClick={() => setCreateOpen(true)}>
            <IconPlus aria-hidden="true" />
            {t("ops.staff.groups.create")}
          </Button>
        }
      />
      <Field className="max-w-xl">
        <FieldLabel>{t("ops.common.searchLabel")}</FieldLabel>
        <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("ops.staff.groups.searchPlaceholder")} />
      </Field>
      <DataList<FarmerGroup>
        label={t("ops.staff.groups.title")}
        items={list.data ?? []}
        getKey={(g) => g.id}
        loading={list.loading}
        error={list.error || undefined}
        onRetry={list.reload}
        empty={<EmptyState title={q ? t("common.states.noResults") : t("ops.staff.groups.empty")} />}
        renderCard={(g) => (
          <OpsCard as="article">
            <h3 className="text-lg font-bold">
              <Link to={`${BASE}/${g.id}`} className="inline-flex min-h-12 items-center underline-offset-4 hover:underline md:min-h-10">
                {g.name}
              </Link>
            </h3>
            <p className="text-base text-muted-foreground">{where(g)}</p>
            <p className="text-base">
              {t("ops.staff.groups.members", { count: g.memberCount ?? 0 })}
              {lead(g) ? ` · ${t("ops.staff.groups.leadIs", { name: lead(g) })}` : ""}
            </p>
          </OpsCard>
        )}
        columns={[
          {
            id: "name",
            header: t("ops.common.name"),
            cell: (g) => (
              <Link to={`${BASE}/${g.id}`} className="inline-flex min-h-10 items-center font-semibold text-primary underline-offset-4 hover:underline">
                {g.name}
              </Link>
            ),
          },
          { id: "code", header: t("ops.staff.groups.code"), cell: (g) => g.code ?? "", priority: 2 },
          { id: "where", header: t("ops.staff.groups.where"), cell: where },
          { id: "members", header: t("ops.staff.groups.memberCount"), cell: (g) => g.memberCount ?? 0, align: "right" },
          { id: "lead", header: t("ops.staff.groups.lead"), cell: (g) => lead(g) || t("ops.staff.groups.noLead") },
          {
            id: "status",
            header: t("ops.common.status"),
            cell: (g) => <StatusChip tone={g.isActive === false ? ("neutral" as const) : ("success" as const)} size="sm" label={g.isActive === false ? t("ops.staff.groups.inactive") : t("ops.staff.groups.active")} />,
            priority: 2,
          },
        ]}
      />
      {createOpen && <GroupFormDialog onClose={() => setCreateOpen(false)} onSaved={() => { setCreateOpen(false); void list.reload(); }} />}
    </div>
  );
}

function GroupFormDialog({ group, onClose, onSaved }: { group?: FarmerGroup; onClose: () => void; onSaved: () => void }) {
  const t = useT();
  const errorText = useErrorText();
  const [name, setName] = useState(group?.name ?? "");
  const [county, setCounty] = useState(group?.county ?? "");
  const [subCounty, setSubCounty] = useState(group?.subCounty ?? "");
  const [ward, setWard] = useState(group?.ward ?? "");
  const [description, setDescription] = useState(group?.description ?? "");
  const [active, setActive] = useState(group?.isActive !== false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const noLocations = useNoLocations();

  const submit = async () => {
    const e: Record<string, string> = {};
    if (name.trim().length < 3) e.name = t("ops.staff.groups.errors.name");
    if (!county) e.county = t("ops.staff.groups.errors.county");
    if (!subCounty) e.subCounty = t("ops.staff.groups.errors.subCounty");
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    setError(null);
    const body = { name: name.trim(), county, subCounty, ward: ward || undefined, description: description.trim() || undefined, isActive: active };
    try {
      if (group) await staffApi.updateGroup(group.id, body);
      else await staffApi.createGroup(body);
      const msg = t("ops.staff.groups.saved", { name: body.name });
      showSuccess(msg);
      announce(msg);
      onSaved();
    } catch (err) {
      setError(errorText(err, "ops.staff.groups.saveFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={group ? t("ops.staff.groups.editTitle", { name: group.name }) : t("ops.staff.groups.create")}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button className="w-full sm:w-auto" disabled={busy} onClick={submit}>
            {busy ? t("common.states.saving") : t("ops.staff.groups.save")}
          </Button>
        </>
      }
    >
      <Field data-invalid={!!errors.name || undefined}>
        <FieldLabel>{t("ops.common.name")}</FieldLabel>
        <Input value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name} />
        {errors.name && <FieldError>{errors.name}</FieldError>}
      </Field>
      {noLocations && (
        <p className="rounded-lg bg-warning-tint px-3 py-2 text-base text-warning-ink">
          {t("ops.staff.groups.noLocations")}{" "}
          <Link className="font-semibold underline" to="/dashboard/staff/locations">
            {t("common.nav.locations")}
          </Link>
        </p>
      )}
      <LocationPickers
        required
        value={{ county, subCounty, ward }}
        onChange={(v) => {
          setCounty(v.county);
          setSubCounty(v.subCounty);
          setWard(v.ward);
        }}
        emptyLabel={{ ward: t("ops.staff.groups.anyWard") }}
        errors={{ county: errors.county, subCounty: errors.subCounty }}
      />
      <Field>
        <FieldLabel>
          {t("ops.inputs.products.description")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
        </FieldLabel>
        <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
      </Field>
      {group && (
        <label className="flex min-h-12 items-center gap-3 text-base">
          <input type="checkbox" className="size-5" checked={active} onChange={(e) => setActive(e.target.checked)} />
          {t("ops.staff.groups.activeLabel")}
        </label>
      )}
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

function GroupPage({ id }: { id: string }) {
  const t = useT();
  const errorText = useErrorText();
  const group = useLoad(() => staffApi.group(id), [id]);
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirm, setConfirm] = useState<{ type: "remove" | "lead" | "clearLead"; member?: Member } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const back = { to: BASE, label: t("ops.staff.groups.title") };

  if (group.error) {
    return (
      <>
        <PageHeader title={t("ops.staff.groups.detailTitle")} back={back} />
        <ErrorState error={group.error} onRetry={group.reload} />
      </>
    );
  }
  const g = group.data;
  if (!g) return <PageSkeleton />;
  const members = g.members ?? [];
  const leadId = g.leadFarmerId ?? g.leadFarmer?.id ?? null;

  const act = async () => {
    if (!confirm) return;
    setBusy(true);
    setError(null);
    try {
      let updated: FarmerGroup | undefined;
      if (confirm.type === "remove" && confirm.member) updated = (await staffApi.removeMember(g.id, memberId(confirm.member))) as FarmerGroup;
      if (confirm.type === "lead" && confirm.member) updated = (await staffApi.setLead(g.id, memberId(confirm.member))) as FarmerGroup;
      if (confirm.type === "clearLead") updated = (await staffApi.setLead(g.id, null)) as FarmerGroup;
      const msg =
        confirm.type === "remove"
          ? t("ops.staff.groups.removed", { name: memberName(confirm.member!, "") })
          : confirm.type === "lead"
            ? t("ops.staff.groups.leadSet", { name: memberName(confirm.member!, "") })
            : t("ops.staff.groups.leadCleared");
      showSuccess(msg);
      announce(msg);
      setConfirm(null);
      if (updated && typeof updated === "object" && "id" in updated) group.setData(() => updated);
      else await group.reload();
    } catch (e) {
      setError(isNotSupported(e) ? t("ops.common.notAvailableYet") : errorText(e, "ops.staff.groups.saveFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={g.name}
        back={back}
        description={[g.ward, g.subCounty, g.county].filter(Boolean).join(", ")}
        actions={
          <>
            <Button className="w-full md:w-auto" onClick={() => setAddOpen(true)}>
              <IconPlus aria-hidden="true" />
              {t("ops.staff.groups.addMembers")}
            </Button>
            <Button variant="outline" className="w-full md:w-auto" onClick={() => setEditOpen(true)}>
              {t("ops.staff.groups.editDetails")}
            </Button>
          </>
        }
      />
      <OpsCard>
        <Facts className="sm:grid-cols-4">
          <Fact label={t("ops.staff.groups.code")}>{g.code ?? ""}</Fact>
          <Fact label={t("ops.staff.groups.memberCount")}>{g.memberCount ?? members.length}</Fact>
          <Fact label={t("ops.staff.groups.lead")}>{g.leadFarmer ? personName(g.leadFarmer, "") : t("ops.staff.groups.noLead")}</Fact>
          <Fact label={t("ops.common.status")}>{g.isActive === false ? t("ops.staff.groups.inactive") : t("ops.staff.groups.active")}</Fact>
        </Facts>
        {leadId && (
          <Button variant="outline" className="w-full sm:w-auto sm:self-start" onClick={() => setConfirm({ type: "clearLead" })}>
            {t("ops.staff.groups.clearLead")}
          </Button>
        )}
      </OpsCard>
      <InlineError>{error}</InlineError>
      <Section id="members" title={t("ops.staff.groups.membersTitle")} count={members.length}>
        {members.length === 0 ? (
          <EmptyState title={t("ops.staff.groups.noMembers")} description={t("ops.staff.groups.noMembersBody")} offlineAware={false} />
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card">
            {members.map((m) => {
              const isLead = memberId(m) === leadId;
              return (
                <li key={memberId(m)} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2 text-base font-semibold">
                      {memberName(m, t("ops.common.unknownFarmer"))}
                      {isLead && <StatusChip tone="info" size="sm" icon={IconStar} label={t("ops.staff.groups.leadBadge")} />}
                    </span>
                    <span className="text-sm text-muted-foreground">{[memberPhone(m) && displayPhone(memberPhone(m)!), m.ward ?? m.profile?.ward].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="flex flex-wrap gap-2">
                    <TelLink phone={memberPhone(m)} label={t("common.actions.call")} />
                    {!isLead && (
                      <Button variant="outline" onClick={() => setConfirm({ type: "lead", member: m })}>
                        {t("ops.staff.groups.makeLead")}
                      </Button>
                    )}
                    <Button variant="destructive-outline" onClick={() => setConfirm({ type: "remove", member: m })}>
                      {t("ops.staff.groups.remove")}
                    </Button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
      <Button variant="destructive-outline" className="w-full sm:w-auto sm:self-start" onClick={() => setDeleteOpen(true)}>
        {t("ops.staff.groups.deleteGroup")}
      </Button>
      {deleteOpen && <DeleteGroupDialog group={g} memberCount={g.memberCount ?? members.length} onClose={() => setDeleteOpen(false)} />}
      {editOpen && <GroupFormDialog group={g} onClose={() => setEditOpen(false)} onSaved={() => { setEditOpen(false); void group.reload(); }} />}
      {addOpen && <AddMembersDialog group={g} onClose={() => setAddOpen(false)} onAdded={(updated) => { setAddOpen(false); if (updated) group.setData(() => updated); else void group.reload(); }} />}
      {confirm && (
        <OpsDialog
          open
          onOpenChange={(o) => !o && setConfirm(null)}
          title={
            confirm.type === "remove"
              ? t("ops.staff.groups.removeTitle", { name: memberName(confirm.member!, "") })
              : confirm.type === "lead"
                ? t("ops.staff.groups.leadTitle", { name: memberName(confirm.member!, "") })
                : t("ops.staff.groups.clearLeadTitle")
          }
          footer={
            <>
              <Button variant="outline" className="w-full sm:w-auto" onClick={() => setConfirm(null)}>
                {t("common.actions.cancel")}
              </Button>
              <Button variant={confirm.type === "remove" ? "destructive" : "default"} className="w-full sm:w-auto" disabled={busy} onClick={act}>
                {confirm.type === "remove" ? t("ops.staff.groups.remove") : confirm.type === "lead" ? t("ops.staff.groups.makeLead") : t("ops.staff.groups.clearLead")}
              </Button>
            </>
          }
        >
          <p className="text-base">
            {confirm.type === "remove" ? t("ops.staff.groups.removeBody") : confirm.type === "lead" ? t("ops.staff.groups.leadBody", { group: g.name }) : t("ops.staff.groups.clearLeadBody")}
          </p>
          <InlineError>{error}</InlineError>
        </OpsDialog>
      )}
    </div>
  );
}

function AddMembersDialog({ group, onClose, onAdded }: { group: FarmerGroup; onClose: () => void; onAdded: (g: FarmerGroup | null) => void }) {
  const t = useT();
  const errorText = useErrorText();
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const h = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(h);
  }, [search]);
  const farmers = useLoad(() => staffApi.users({ role: "FARMER", search: q || undefined }), [q]);
  const memberIds = useMemo(() => new Set((group.members ?? []).map(memberId)), [group.members]);
  const [picked, setPicked] = useState<AdminUser[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toggle = (u: AdminUser) => setPicked((p) => (p.some((x) => x.id === u.id) ? p.filter((x) => x.id !== u.id) : [...p, u]));

  const save = async () => {
    if (picked.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const updated = (await staffApi.addMembers(group.id, picked.map((u) => u.id))) as FarmerGroup;
      showSuccess(t("ops.staff.groups.added", { count: picked.length }));
      onAdded(updated && typeof updated === "object" && "id" in updated ? updated : null);
    } catch (e) {
      setError(isNotSupported(e) ? t("ops.common.notAvailableYet") : errorText(e, "ops.staff.groups.saveFailed"));
    } finally {
      setBusy(false);
    }
  };

  const rows = (farmers.data ?? []).filter((u) => !memberIds.has(u.id));
  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.staff.groups.addTo", { name: group.name })}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button className="w-full sm:w-auto" disabled={busy || picked.length === 0} onClick={save}>
            {t("ops.staff.groups.addN", { count: picked.length })}
          </Button>
        </>
      }
    >
      <Field>
        <FieldLabel>{t("ops.staff.groups.findFarmers")}</FieldLabel>
        <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("ops.aggregation.farmers.searchPlaceholder")} />
        <FieldDescription>{t("ops.staff.groups.moveNote")}</FieldDescription>
      </Field>
      {farmers.error ? <ErrorState error={farmers.error} onRetry={farmers.reload} /> : null}
      <ul className="flex flex-col gap-1" aria-label={t("ops.aggregation.farmers.results")}>
        {rows.slice(0, 40).map((u) => {
          const on = picked.some((x) => x.id === u.id);
          return (
            <li key={u.id}>
              <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 hover:bg-accent">
                <input type="checkbox" className="size-5" checked={on} onChange={() => toggle(u)} />
                <span className="flex flex-col">
                  <span className="text-base font-semibold">{personName(u, displayPhone(u.phone))}</span>
                  <span className="text-sm text-muted-foreground">
                    {[displayPhone(u.phone), u.profile?.ward, u.profile?.farmerGroup?.name ?? (u.profile?.farmerGroupId ? t("ops.staff.groups.inAnotherGroup") : null)].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
        {!farmers.loading && rows.length === 0 && <li className="px-3 py-2 text-base text-muted-foreground">{t("common.states.noResults")}</li>}
      </ul>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

/**
 * Delete a group. A group with members needs another group to move them to first (the server
 * refuses otherwise); "Mark as inactive" in Edit details keeps the group instead.
 */
function DeleteGroupDialog({ group, memberCount, onClose }: { group: FarmerGroup; memberCount: number; onClose: () => void }) {
  const t = useT();
  const navigate = useNavigate();
  const errorText = useErrorText();
  const others = useLoad(() => staffApi.groups(), [], memberCount > 0);
  const [moveTo, setMoveTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const options = (others.data ?? []).filter((x) => x.id !== group.id && x.isActive !== false).map((x) => ({ value: x.id, label: x.name }));
  const remove = async () => {
    if (memberCount > 0 && !moveTo) return setError(t("ops.staff.groups.moveRequired"));
    setBusy(true);
    setError(null);
    try {
      await staffParityApi.deleteGroup(group.id, memberCount > 0 ? moveTo ?? undefined : undefined);
      const msg = t("ops.staff.groups.deleted", { name: group.name });
      showSuccess(msg);
      announce(msg);
      navigate(BASE);
    } catch (e) {
      setError(errorText(e, "ops.staff.groups.deleteFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.staff.groups.deleteTitle", { name: group.name })}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button variant="destructive" className="w-full sm:w-auto" disabled={busy || (memberCount > 0 && options.length === 0)} onClick={remove}>
            {busy ? t("common.states.saving") : t("ops.staff.groups.deleteGroup")}
          </Button>
        </>
      }
    >
      <p className="text-base">{t("ops.staff.groups.deleteBody")}</p>
      {memberCount > 0 &&
        (others.loading && !others.data ? null : options.length === 0 ? (
          <p className="rounded-lg bg-warning-tint px-3 py-2 text-base text-warning-ink">{t("ops.staff.groups.noOtherGroup", { count: memberCount })}</p>
        ) : (
          <Field>
            <FieldLabel>{t("ops.staff.groups.moveMembersTo", { count: memberCount })}</FieldLabel>
            <OptionSelect value={moveTo} placeholder={t("common.form.choose")} onValueChange={setMoveTo} options={options} />
            <FieldDescription>{t("ops.staff.groups.moveHint")}</FieldDescription>
          </Field>
        ))}
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

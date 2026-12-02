/**
 * Users (staff / admin): find people, add them, change their details, reset
 * passwords and suspend accounts (with a reason). Row actions are words, not
 * icons. Admin-only controls (Admin and Staff roles, staff/admin accounts,
 * area scope, "Set password") are shown only to administrators.
 */
import { useEffect, useMemo, useState } from "react";
import { IconChevronDown, IconLock, IconPlus, IconUpload } from "@tabler/icons-react";
import { useAuth } from "@/contexts/AuthContext";
import { useFormat, useT } from "@/i18n";
import { showSuccess, showWarning } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { aggApi, personName, staffApi, type AdminUser } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusChip } from "@/components/ui/status-chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { InlineError, OpsCard, OpsDialog, displayPhone, focusFirstInvalid, useErrorText, useLoad } from "@/components/ops/kit";
import { BulkUploadDialog } from "@/components/ops/BulkUpload";
import { LocationPickers } from "@/components/ops/LocationPickers";
import { LeadVillagesPicker } from "@/components/ops/LeadVillagesPicker";
import { placesApi, staffParityApi } from "@/services/parityOpsApi";
import { HowDoI } from "@/help/HowDoI";
import "@/i18n/ns/ops";

const ALL_ROLES = [
  "FARMER",
  "LEAD_FARMER",
  "BUYER",
  "AGGREGATION_MANAGER",
  "TRANSPORT_PROVIDER",
  "INPUT_PROVIDER",
  "EXTENSION_OFFICER",
  "STAFF",
  "ADMIN",
] as const;
const PRIVILEGED = ["STAFF", "ADMIN"];
const STATUSES = ["ACTIVE", "SUSPENDED", "INACTIVE", "PENDING_VERIFICATION"] as const;

function useRoleLabel() {
  const t = useT();
  return (role: string) => t.dynamic(`common.roles.${role.toLowerCase()}`, undefined, t("common.roles.unknown"));
}

function StatusBadge({ status }: { status: string }) {
  const t = useT();
  const s = status.toUpperCase();
  const tone = s === "ACTIVE" ? "success" : s === "SUSPENDED" ? "danger" : s === "PENDING_VERIFICATION" ? "warning" : "neutral";
  return <StatusChip tone={tone} size="sm" label={t.dynamic(`ops.staff.userStatus.${s}`, undefined, s)} />;
}

type Action = "edit" | "reset" | "setPassword" | "suspend" | "activate" | "role" | "delete";

const SCOPED = ["EXTENSION_OFFICER", "STAFF"];

/** The area an officer / staff member can see: "Kangundo, Machakos", "All counties" or a warning. */
function AreaScope({ user }: { user: AdminUser }) {
  const t = useT();
  if (!SCOPED.includes(user.role)) return null;
  const p = user.profile;
  // Fix round: the list sends `areaScope`; older servers only have the profile fields.
  const s = (user as AdminUser & { areaScope?: { county: string | null; subCounty: string | null; ward: string | null; allAccess: boolean } | null }).areaScope;
  const warn = (user as AdminUser & { warnings?: string[] }).warnings?.includes("NO_AREA_SCOPE");
  if (s ? s.allAccess : p?.hasAllAccess) return <span>{t("ops.staff.users.allCounties")}</span>;
  const area = (s ? [s.ward, s.subCounty, s.county] : [p?.assignedWard, p?.assignedSubCounty, p?.assignedCounty]).filter(Boolean).join(", ");
  if (area && !warn) return <span>{area}</span>;
  // NO_AREA_SCOPE: an officer then sees no farmers; staff without an area see every county.
  if (user.role === "STAFF") return <span>{t("ops.staff.users.allCountiesNoArea")}</span>;
  return <StatusChip tone="warning" size="sm" label={t("ops.staff.users.noArea")} />;
}

export function Users() {
  const t = useT();
  const f = useFormat();
  const roleLabel = useRoleLabel();
  const { user, role: myRole } = useAuth();
  const isAdmin = myRole === "admin";
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("all");
  useEffect(() => {
    const h = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(h);
  }, [search]);
  const list = useLoad(
    () => staffApi.users({ search: q || undefined, role: role === "all" ? undefined : role, status: status === "all" ? undefined : status }),
    [q, role, status],
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [action, setAction] = useState<{ type: Action; user: AdminUser } | null>(null);

  const canManage = (u: AdminUser) => u.id !== user?.id && (isAdmin || !PRIVILEGED.includes(u.role));
  const actionsFor = (u: AdminUser): { type: Action; label: string; destructive?: boolean }[] => {
    if (!canManage(u)) return [];
    const a: { type: Action; label: string; destructive?: boolean }[] = [
      { type: "edit", label: t("ops.staff.users.actions.edit") },
      { type: "role", label: t("ops.staff.users.actions.role") },
      { type: "reset", label: t("ops.staff.users.actions.reset") },
    ];
    if (isAdmin && u.role !== "ADMIN") a.push({ type: "setPassword", label: t("ops.staff.users.actions.setPassword") });
    if (u.status === "SUSPENDED" || u.status === "INACTIVE") a.push({ type: "activate", label: t("ops.staff.users.actions.activate") });
    else a.push({ type: "suspend", label: t("ops.staff.users.actions.suspend"), destructive: true });
    a.push({ type: "delete", label: t("ops.staff.users.actions.delete"), destructive: true });
    return a;
  };

  /** One "Actions" menu (phone cards and desktop rows alike); Suspend / Delete sit apart, below a line. */
  const rowActions = (u: AdminUser, card: boolean) => {
    const acts = actionsFor(u);
    if (acts.length === 0) {
      return u.id === user?.id ? (
        <span className="text-sm text-muted-foreground">{t("ops.staff.users.you")}</span>
      ) : (
        <StatusChip tone="neutral" size="sm" icon={IconLock} label={t("ops.common.adminOnly")} />
      );
    }
    const safe = acts.filter((a) => !a.destructive);
    const risky = acts.filter((a) => a.destructive);
    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="outline" size={card ? "default" : "sm"} className={card ? "w-full sm:w-auto" : undefined} aria-label={t("ops.staff.users.actionsFor", { name: personName(u, u.phone) })} />}
        >
          {t("ops.common.actions")}
          <IconChevronDown aria-hidden="true" className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {safe.map((a) => (
            <DropdownMenuItem key={a.type} className="min-h-12 md:min-h-10" onClick={() => setAction({ type: a.type, user: u })}>
              {a.label}
            </DropdownMenuItem>
          ))}
          {risky.length > 0 && safe.length > 0 && <DropdownMenuSeparator />}
          {risky.map((a) => (
            <DropdownMenuItem key={a.type} variant="destructive" className="min-h-12 md:min-h-10" onClick={() => setAction({ type: a.type, user: u })}>
              {a.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };
  // Lead farmers: the villages they cover, shown in the row (names from the place list).
  const hasLeads = (list.data ?? []).some((u) => u.role === "LEAD_FARMER");
  const villages = useLoad(() => (hasLeads ? placesApi.villages() : Promise.resolve([])), [hasLeads]);
  const villageNames = (u: AdminUser) => {
    const ids = (u.profile as { assignedVillageIds?: string[] } | null | undefined)?.assignedVillageIds ?? [];
    if (u.role !== "LEAD_FARMER") return null;
    if (ids.length === 0) return t("ops.staff.users.leadNoVillages");
    const byId = new Map((villages.data ?? []).map((v) => [v.id, v.name]));
    return ids.map((id) => byId.get(id) ?? t("ops.staff.users.unknownVillage")).join(", ");
  };

  const roleOptions = [{ value: "all", label: t("ops.staff.users.allRoles") }, ...ALL_ROLES.map((r) => ({ value: r, label: roleLabel(r) }))];
  const statusOptions = [{ value: "all", label: t("ops.staff.users.allStatuses") }, ...STATUSES.map((s) => ({ value: s, label: t(`ops.staff.userStatus.${s}`) }))];

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t("ops.staff.users.title")}
        actions={
          <>
            <Button className="w-full md:w-auto" onClick={() => setCreateOpen(true)}>
              <IconPlus aria-hidden="true" />
              {t("ops.staff.users.add")}
            </Button>
            <Button variant="outline" className="w-full md:w-auto" onClick={() => setBulkOpen(true)}>
              <IconUpload aria-hidden="true" />
              {t("ops.staff.bulk.open")}
            </Button>
          </>
        }
      />
      <HowDoI guides={["staff-users", "staff-accounts", "staff-upload"]} />
      <div className="grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Field>
          <FieldLabel>{t("ops.common.searchLabel")}</FieldLabel>
          <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("ops.staff.users.searchPlaceholder")} />
        </Field>
        <Field>
          <FieldLabel>{t("ops.staff.users.role")}</FieldLabel>
          <OptionSelect value={role} onValueChange={setRole} options={roleOptions} />
        </Field>
        <Field>
          <FieldLabel>{t("ops.common.status")}</FieldLabel>
          <OptionSelect value={status} onValueChange={setStatus} options={statusOptions} />
        </Field>
      </div>
      <DataList<AdminUser>
        label={t("ops.staff.users.title")}
        items={list.data ?? []}
        getKey={(u) => u.id}
        loading={list.loading}
        error={list.error || undefined}
        onRetry={list.reload}
        empty={<EmptyState title={q || role !== "all" || status !== "all" ? t("common.states.noResults") : t("ops.staff.users.empty")} />}
        renderCard={(u) => (
          <OpsCard as="article">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-lg font-bold">{personName(u, t("ops.common.unknownPerson"))}</h3>
                <p className="text-base text-muted-foreground">
                  {roleLabel(u.role)} · {displayPhone(u.phone)}
                </p>
              </div>
              <StatusBadge status={u.status} />
            </div>
            {SCOPED.includes(u.role) && (
              <p className="flex flex-wrap items-center gap-2 text-base">
                <span className="text-muted-foreground">{t("ops.staff.users.areaShort")}:</span> <AreaScope user={u} />
              </p>
            )}
            {villageNames(u) && (
              <p className="text-base">
                <span className="text-muted-foreground">{t("ops.desk3.users.villages")}:</span> {villageNames(u)}
              </p>
            )}
            <p className="text-sm text-muted-foreground">{t("ops.staff.users.lastLogin", { when: u.lastLogin ? f.date(u.lastLogin) : t("ops.common.never") })}</p>
            {rowActions(u, true)}
          </OpsCard>
        )}
        columns={[
          {
            id: "name",
            header: t("ops.common.name"),
            className: "whitespace-normal",
            cell: (u) => (
              <span className="flex flex-col">
                <span className="font-semibold">{personName(u, t("ops.common.unknownPerson"))}</span>
                <span className="text-sm text-muted-foreground">{[displayPhone(u.phone), u.email].filter(Boolean).join(" · ")}</span>
              </span>
            ),
          },
          {
            id: "role",
            header: t("ops.staff.users.role"),
            className: "whitespace-normal",
            cell: (u) => (
              <span className="flex flex-col items-start gap-1">
                <span>{roleLabel(u.role)}</span>
                {SCOPED.includes(u.role) && (
                  <span className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
                    {t("ops.staff.users.areaShort")}: <AreaScope user={u} />
                  </span>
                )}
                {villageNames(u) && (
                  <span className="text-sm text-muted-foreground">
                    {t("ops.desk3.users.villages")}: {villageNames(u)}
                  </span>
                )}
              </span>
            ),
          },
          { id: "status", header: t("ops.common.status"), cell: (u) => <StatusBadge status={u.status} /> },
          { id: "login", header: t("ops.staff.users.lastLoginHeader"), cell: (u) => (u.lastLogin ? f.date(u.lastLogin) : t("ops.common.never")), priority: 3 },
          { id: "act", header: <span className="sr-only">{t("ops.common.actions")}</span>, cell: (u) => rowActions(u, false), align: "right" },
        ]}
      />
      {createOpen && (
        <UserFormDialog
          isAdmin={isAdmin}
          onClose={() => setCreateOpen(false)}
          onSaved={() => {
            setCreateOpen(false);
            void list.reload();
          }}
        />
      )}
      {action?.type === "edit" && (
        <UserFormDialog
          isAdmin={isAdmin}
          user={action.user}
          onClose={() => setAction(null)}
          onSaved={() => {
            setAction(null);
            void list.reload();
          }}
        />
      )}
      {action?.type === "role" && <RoleDialog isAdmin={isAdmin} user={action.user} onClose={() => setAction(null)} onSaved={() => { setAction(null); void list.reload(); }} />}
      {(action?.type === "suspend" || action?.type === "activate") && (
        <StatusDialog user={action.user} suspend={action.type === "suspend"} onClose={() => setAction(null)} onSaved={() => { setAction(null); void list.reload(); }} />
      )}
      {action?.type === "delete" && (
        <DeleteUserDialog user={action.user} onClose={() => setAction(null)} onDeleted={() => { setAction(null); void list.reload(); }} />
      )}
      {(action?.type === "reset" || action?.type === "setPassword") && (
        <PasswordDialog user={action.user} manual={action.type === "setPassword"} onClose={() => setAction(null)} />
      )}
      {bulkOpen && <BulkUploadDialog onClose={() => setBulkOpen(false)} onCreated={() => void list.reload()} />}
    </div>
  );
}

// ---------------------------------------------------------------- dialogs

/** A strong random password (the backend sends it to the person by SMS). */
function generatePassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = new Uint32Array(12);
  crypto.getRandomValues(bytes);
  const body = Array.from(bytes, (b) => chars[b % chars.length]).join("");
  return `${body}#7a`;
}

function UserFormDialog({ isAdmin, user, onClose, onSaved }: { isAdmin: boolean; user?: AdminUser; onClose: () => void; onSaved: () => void }) {
  const t = useT();
  const roleLabel = useRoleLabel();
  const errorText = useErrorText();
  const editing = !!user;
  const p = user?.profile;
  const [role, setRole] = useState<string>(user?.role ?? "FARMER");
  const [firstName, setFirstName] = useState(p?.firstName ?? "");
  const [lastName, setLastName] = useState(p?.lastName ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [county, setCounty] = useState(p?.county ?? "");
  const [subCounty, setSubCounty] = useState(p?.subCounty ?? "");
  const [ward, setWard] = useState(p?.ward ?? "");
  const [village, setVillage] = useState(p?.village ?? "");
  const [villageIds, setVillageIds] = useState<string[]>((p as { assignedVillageIds?: string[] } | null | undefined)?.assignedVillageIds ?? []);
  const [groupId, setGroupId] = useState<string>(p?.farmerGroupId ?? "none");
  const [centreId, setCentreId] = useState<string>(p?.aggregationCenterId ?? "none");
  const [assignedCounty, setAssignedCounty] = useState(p?.assignedCounty ?? "");
  const [assignedSubCounty, setAssignedSubCounty] = useState(p?.assignedSubCounty ?? "");
  const [assignedWard, setAssignedWard] = useState(p?.assignedWard ?? "");
  const [allAccess, setAllAccess] = useState(!!p?.hasAllAccess);
  const [setOwnPassword, setSetOwnPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const options = useLoad(async () => {
    const [groups, centres] = await Promise.all([staffApi.groups().catch(() => []), aggApi.centers().catch(() => [])]);
    return { groups, centres };
  }, []);

  const roles = ALL_ROLES.filter((r) => isAdmin || !PRIVILEGED.includes(r));
  const isFarmer = role === "FARMER" || role === "LEAD_FARMER";
  const isManager = role === "AGGREGATION_MANAGER";
  const isScoped = role === "EXTENSION_OFFICER" || role === "STAFF";
  const isLead = role === "LEAD_FARMER";

  const submit = async () => {
    const e: Record<string, string> = {};
    if (!firstName.trim()) e.firstName = t("ops.staff.users.errors.firstName");
    if (!lastName.trim()) e.lastName = t("ops.staff.users.errors.lastName");
    if (!editing && !/^(\+?254|0)[17]\d{8}$/.test(phone.replace(/\s/g, ""))) e.phone = t("ops.staff.users.errors.phone");
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) e.email = t("ops.staff.users.errors.email");
    if (isManager && centreId === "none") e.centre = t("ops.staff.users.errors.centre");
    if (!editing && setOwnPassword && password.length < 8) e.password = t("ops.staff.users.errors.password");
    if (isAdmin && isScoped && !allAccess && !assignedCounty.trim()) e.scope = t("ops.staff.users.errors.scope");
    setErrors(e);
    if (Object.keys(e).length) return focusFirstInvalid();
    setBusy(true);
    setError(null);
    const location = { county: county.trim() || undefined, subcounty: subCounty.trim() || undefined, ward: ward.trim() || undefined };
    const scope =
      isAdmin && isScoped
        ? allAccess
          ? { hasAllAccess: true }
          : { assignedCounty: assignedCounty.trim() || undefined, assignedSubCounty: assignedSubCounty.trim() || undefined, assignedWard: assignedWard.trim() || undefined, hasAllAccess: false }
        : {};
    try {
      if (!editing) {
        const created = await staffApi.createUser({
          phone: phone.replace(/\s/g, ""),
          email: email.trim() || undefined,
          password: setOwnPassword && isAdmin ? password : generatePassword(),
          role,
          profile: {
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            ...location,
            ...(isFarmer && groupId !== "none" ? { farmerGroupId: groupId } : {}),
            ...(isManager ? { aggregationCenterId: centreId } : {}),
            ...scope,
          },
        });
        // Village and a lead farmer's villages go through the profile (older servers' create has no such fields).
        const extra = {
          ...(isFarmer && village.trim() ? { village: village.trim() } : {}),
          ...(isAdmin && isLead && villageIds.length ? { assignedVillageIds: villageIds } : {}),
        };
        let villageFailed = false;
        if (created?.id && Object.keys(extra).length) {
          try {
            await staffApi.updateProfile(created.id, extra);
          } catch {
            villageFailed = true;
          }
        }
        // One toast: the result, with anything to follow up in the same message.
        const warnings = (created as AdminUser & { warnings?: string[] })?.warnings ?? [];
        const notes = [
          villageFailed ? t("ops.staff.users.villageNotSaved") : "",
          warnings.includes("NO_AREA_SCOPE") ? (role === "STAFF" ? t("ops.staff.users.noAreaWarningStaff") : t("ops.staff.users.noAreaWarning")) : "",
          warnings.includes("CENTRE_HAS_MANAGER") ? t("ops.desk3.users.centreHasManager") : "",
        ].filter(Boolean);
        const done = setOwnPassword && isAdmin ? t("ops.staff.users.createdOwnPassword") : t("ops.staff.users.created");
        if (notes.length) showWarning(done, notes.join(" "));
        else showSuccess(done);
        onSaved();
        return;
      } else {
        if (email.trim() !== (user.email ?? "")) await staffApi.updateUser(user.id, { email: email.trim() || undefined });
        const saved = await staffApi.updateProfile(user.id, {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          ...location,
          ...(isFarmer ? { village: village.trim() || null } : {}),
          ...(isAdmin && isLead ? { assignedVillageIds: villageIds } : {}),
          ...(isFarmer ? { farmerGroupId: groupId === "none" ? null : groupId } : {}),
          ...(isManager ? { aggregationCenterId: centreId === "none" ? null : centreId } : {}),
          ...scope,
        });
        const warnings = (saved as { warnings?: string[] } | null)?.warnings ?? [];
        if (warnings.includes("CENTRE_HAS_MANAGER")) showWarning(t("ops.staff.users.saved"), t("ops.desk3.users.centreHasManager"));
        else showSuccess(t("ops.staff.users.saved"));
      }
      announce(t("ops.staff.users.saved"));
      onSaved();
    } catch (err) {
      setError(errorText(err, "ops.staff.users.saveFailed"));
    } finally {
      setBusy(false);
    }
  };

  const err = (k: string) => (errors[k] ? <FieldError>{errors[k]}</FieldError> : null);
  return (
    <OpsDialog
      open
      wide
      onOpenChange={(o) => !o && onClose()}
      title={editing ? t("ops.staff.users.editTitle", { name: personName(user, user.phone) }) : t("ops.staff.users.add")}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button className="w-full sm:w-auto" disabled={busy} onClick={submit}>
            {busy ? t("common.states.saving") : editing ? t("common.actions.saveChanges") : t("ops.staff.users.create")}
          </Button>
        </>
      }
    >
      {!editing && (
        <Field>
          <FieldLabel>{t("ops.staff.users.role")}</FieldLabel>
          <OptionSelect value={role} onValueChange={setRole} options={roles.map((r) => ({ value: r, label: roleLabel(r) }))} />
          {!isAdmin && <FieldDescription>{t("ops.staff.users.staffRolesNote")}</FieldDescription>}
        </Field>
      )}
      {isScoped &&
        (isAdmin ? (
          <fieldset className="grid gap-4 rounded-lg border-2 border-primary/40 p-4 sm:grid-cols-2" data-invalid-scope={errors.scope ? "" : undefined}>
            <legend className="px-1 text-base font-semibold">{t("ops.staff.users.scope")}</legend>
            <p className="text-base text-muted-foreground sm:col-span-2">{t("ops.staff.users.scopeHelp")}</p>
            <label className="flex min-h-12 items-center gap-3 text-base sm:col-span-2">
              <input type="checkbox" className="size-5" checked={allAccess} onChange={(e) => setAllAccess(e.target.checked)} />
              {t("ops.staff.users.allAccess")}
            </label>
            {!allAccess && (
              <LocationPickers
                value={{ county: assignedCounty, subCounty: assignedSubCounty, ward: assignedWard }}
                onChange={(v) => {
                  setAssignedCounty(v.county);
                  setAssignedSubCounty(v.subCounty);
                  setAssignedWard(v.ward);
                }}
                labels={{ county: t("ops.staff.users.assignedCounty"), subCounty: t("ops.staff.users.assignedSubCounty"), ward: t("ops.staff.users.assignedWard") }}
                emptyLabel={{ county: t("common.form.choose"), subCounty: t("ops.staff.users.wholeCounty"), ward: t("ops.staff.users.wholeSubCounty") }}
                errors={{ county: errors.scope }}
              />
            )}
          </fieldset>
        ) : (
          <p role="note" className="rounded-lg bg-warning-tint px-3 py-2 text-base text-warning-ink">
            {t("ops.staff.users.scopeAdminOnly")}
          </p>
        ))}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field data-invalid={!!errors.firstName || undefined}>
          <FieldLabel>{t("ops.staff.users.firstName")}</FieldLabel>
          <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} aria-invalid={!!errors.firstName} />
          {err("firstName")}
        </Field>
        <Field data-invalid={!!errors.lastName || undefined}>
          <FieldLabel>{t("ops.staff.users.lastName")}</FieldLabel>
          <Input value={lastName} onChange={(e) => setLastName(e.target.value)} aria-invalid={!!errors.lastName} />
          {err("lastName")}
        </Field>
        <Field data-invalid={!!errors.phone || undefined}>
          <FieldLabel>{t("ops.common.phone")}</FieldLabel>
          <Input type="tel" value={phone} disabled={editing} onChange={(e) => setPhone(e.target.value)} aria-invalid={!!errors.phone} placeholder="0712 345 678" />
          {editing && <FieldDescription>{t("ops.staff.users.phoneLocked")}</FieldDescription>}
          {err("phone")}
        </Field>
        <Field data-invalid={!!errors.email || undefined}>
          <FieldLabel>
            {t("ops.staff.users.email")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
          </FieldLabel>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email} />
          {err("email")}
        </Field>
        <fieldset className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
          <legend className="mb-2 text-base font-semibold">{t("ops.staff.users.homeArea")}</legend>
          <LocationPickers
            value={{ county, subCounty, ward, village }}
            showVillage={isFarmer}
            onChange={(v) => {
              setCounty(v.county);
              setSubCounty(v.subCounty);
              setWard(v.ward);
              setVillage(v.village ?? "");
            }}
          />
        </fieldset>
        {isLead && isAdmin && (
          <div className="sm:col-span-2">
            <LeadVillagesPicker value={villageIds} onChange={setVillageIds} home={{ county, subCounty, ward }} />
          </div>
        )}
        {isFarmer && (
          <Field>
            <FieldLabel>{t("ops.staff.users.group")}</FieldLabel>
            <OptionSelect
              value={groupId}
              onValueChange={setGroupId}
              options={[{ value: "none", label: t("ops.staff.users.noGroup") }, ...(options.data?.groups ?? []).map((g) => ({ value: g.id, label: g.name }))]}
            />
          </Field>
        )}
        {isManager && (
          <Field data-invalid={!!errors.centre || undefined}>
            <FieldLabel>{t("ops.aggregation.centre")}</FieldLabel>
            <OptionSelect
              value={centreId}
              onValueChange={setCentreId}
              options={[{ value: "none", label: t("common.form.choose") }, ...(options.data?.centres ?? []).map((c) => ({ value: c.id, label: c.name }))]}
            />
            {err("centre")}
          </Field>
        )}
      </div>
      {!editing &&
        (isAdmin ? (
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-2 text-base font-semibold">{t("ops.staff.users.password")}</legend>
            <label className="flex min-h-12 items-center gap-3 text-base">
              <input type="radio" name="pw" className="size-5" checked={!setOwnPassword} onChange={() => setSetOwnPassword(false)} />
              {t("ops.staff.users.passwordSms")}
            </label>
            <label className="flex min-h-12 items-center gap-3 text-base">
              <input type="radio" name="pw" className="size-5" checked={setOwnPassword} onChange={() => setSetOwnPassword(true)} />
              {t("ops.staff.users.passwordOwn")} <StatusChip tone="neutral" size="sm" icon={IconLock} label={t("ops.common.adminOnly")} />
            </label>
            {setOwnPassword && (
              <Field data-invalid={!!errors.password || undefined}>
                <FieldLabel>{t("ops.staff.users.newPassword")}</FieldLabel>
                <Input type="text" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!errors.password} />
                {err("password")}
              </Field>
            )}
          </fieldset>
        ) : (
          <p className="rounded-lg bg-info-tint px-3 py-2 text-base text-info-ink">{t("ops.staff.users.passwordSms")}</p>
        ))}
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

function RoleDialog({ isAdmin, user, onClose, onSaved }: { isAdmin: boolean; user: AdminUser; onClose: () => void; onSaved: () => void }) {
  const t = useT();
  const roleLabel = useRoleLabel();
  const errorText = useErrorText();
  const [role, setRole] = useState(user.role);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const roles = ALL_ROLES.filter((r) => isAdmin || !PRIVILEGED.includes(r));
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await staffApi.setRole(user.id, role, reason.trim() || undefined);
      showSuccess(t("ops.staff.users.roleChanged", { name: personName(user, user.phone), role: roleLabel(role) }));
      onSaved();
    } catch (e) {
      setError(errorText(e, "ops.staff.users.saveFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.staff.users.roleTitle", { name: personName(user, user.phone) })}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button className="w-full sm:w-auto" disabled={busy || role === user.role} onClick={save}>
            {t("ops.staff.users.changeRole")}
          </Button>
        </>
      }
    >
      <Field>
        <FieldLabel>{t("ops.staff.users.role")}</FieldLabel>
        <OptionSelect value={role} onValueChange={setRole} options={roles.map((r) => ({ value: r, label: roleLabel(r) }))} />
        {!isAdmin && <FieldDescription>{t("ops.staff.users.staffRolesNote")}</FieldDescription>}
      </Field>
      <Field>
        <FieldLabel>{t("ops.staff.users.roleReason")}</FieldLabel>
        <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

function StatusDialog({ user, suspend, onClose, onSaved }: { user: AdminUser; suspend: boolean; onClose: () => void; onSaved: () => void }) {
  const t = useT();
  const errorText = useErrorText();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = personName(user, user.phone);
  const save = async () => {
    if (suspend && reason.trim().length < 5) return setError(t("ops.staff.users.reasonRequired"));
    setBusy(true);
    setError(null);
    try {
      const { reasonSaved } = await staffApi.setStatus(user.id, suspend ? "SUSPENDED" : "ACTIVE", suspend ? reason.trim() : undefined);
      const msg = suspend ? t("ops.staff.users.suspended", { name }) : t("ops.staff.users.activated", { name });
      showSuccess(suspend && !reasonSaved ? `${msg} ${t("ops.staff.users.reasonNotSaved")}` : msg);
      onSaved();
    } catch (e) {
      setError(errorText(e, "ops.staff.users.saveFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={suspend ? t("ops.staff.users.suspendTitle", { name }) : t("ops.staff.users.activateTitle", { name })}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button variant={suspend ? "destructive" : "default"} className="w-full sm:w-auto" disabled={busy} onClick={save}>
            {suspend ? t("ops.staff.users.actions.suspend") : t("ops.staff.users.actions.activate")}
          </Button>
        </>
      }
    >
      <p className="text-base">{suspend ? t("ops.staff.users.suspendBody") : t("ops.staff.users.activateBody")}</p>
      {suspend && (
        <Field>
          <FieldLabel>{t("ops.staff.users.reason")}</FieldLabel>
          <Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      )}
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

function PasswordDialog({ user, manual, onClose }: { user: AdminUser; manual: boolean; onClose: () => void }) {
  const t = useT();
  const errorText = useErrorText();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = personName(user, user.phone);
  const strong = useMemo(() => password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password), [password]);
  const save = async () => {
    if (manual && !strong) return setError(t("ops.staff.users.errors.password"));
    setBusy(true);
    setError(null);
    try {
      await staffApi.resetPassword(user.id, manual ? password : undefined);
      showSuccess(manual ? t("ops.staff.users.passwordSet", { name }) : t("ops.staff.users.passwordSent", { name }));
      onClose();
    } catch (e) {
      setError(errorText(e, "ops.staff.users.saveFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={manual ? t("ops.staff.users.setPasswordTitle", { name }) : t("ops.staff.users.resetTitle", { name })}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button className="w-full sm:w-auto" disabled={busy} onClick={save}>
            {manual ? t("ops.staff.users.savePassword") : t("ops.staff.users.sendNewPassword")}
          </Button>
        </>
      }
    >
      <p className="text-base">{manual ? t("ops.staff.users.setPasswordBody") : t("ops.staff.users.resetBody", { phone: displayPhone(user.phone) })}</p>
      {manual && (
        <Field>
          <FieldLabel>{t("ops.staff.users.newPassword")}</FieldLabel>
          <Input type="text" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <FieldDescription>{t("ops.staff.users.passwordRule")}</FieldDescription>
        </Field>
      )}
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

/**
 * Delete an account (soft delete on the parity server: hidden from the list, sessions ended).
 * The server refuses while the person still has open orders or jobs and says why.
 */
function DeleteUserDialog({ user, onClose, onDeleted }: { user: AdminUser; onClose: () => void; onDeleted: () => void }) {
  const t = useT();
  const errorText = useErrorText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = personName(user, user.phone);
  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      await staffParityApi.deleteUser(user.id);
      const msg = t("ops.staff.users.deleted", { name });
      showSuccess(msg);
      announce(msg);
      onDeleted();
    } catch (e) {
      setError(errorText(e, "ops.staff.users.deleteBlocked"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.staff.users.deleteTitle", { name })}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button variant="destructive" className="w-full sm:w-auto" disabled={busy} onClick={remove}>
            {busy ? t("common.states.saving") : t("ops.staff.users.deleteConfirm")}
          </Button>
        </>
      }
    >
      <p className="text-base">{t("ops.staff.users.deleteBody", { phone: displayPhone(user.phone) })}</p>
      <p className="text-base text-muted-foreground">{t("ops.staff.users.deleteSuspendHint")}</p>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

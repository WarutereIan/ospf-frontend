/**
 * Staff / admin — the list of places (county → sub-county → ward → village)
 * used by every location picker. One tab per level; add several names at once
 * (comma separated); edit and delete with named buttons and a confirmation
 * dialog (no browser pop-ups).
 */
import { useMemo, useState } from "react";
import { IconArrowDown, IconArrowUp, IconPlus } from "@tabler/icons-react";
import { useT } from "@/i18n";
import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api-client";
import { showSuccess } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { InlineError, OpsCard, OpsDialog, focusFirstInvalid, useErrorText, useLoad } from "@/components/ops/kit";
import type { County, SubCounty, Village, Ward } from "@/types/locations";
import "@/i18n/ns/ops";

const quiet = { showErrorToast: false } as const;
const P = "/locations";
type Level = "county" | "subcounty" | "ward" | "village";
const LEVELS: Level[] = ["county", "subcounty", "ward", "village"];
const PATH: Record<Level, string> = { county: "counties", subcounty: "subcounties", ward: "wards", village: "villages" };
const PARENT_KEY: Record<Level, string | null> = { county: null, subcounty: "countyId", ward: "subCountyId", village: "wardId" };
const PARENT_LEVEL: Record<Level, Level | null> = { county: null, subcounty: "county", ward: "subcounty", village: "ward" };

type Place = { id: string; name: string; code?: string | null; parentId?: string };

/** "kangundo north, kangundo west" → ["Kangundo North", "Kangundo West"]. */
function splitNames(input: string): string[] {
  return input
    .split(",")
    .map((s) => s.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .map((s) => s.replace(/(\S)(\S*)/g, (_, a: string, b: string) => a.toUpperCase() + b.toLowerCase()));
}

const asArray = <T,>(r: unknown): T[] => (Array.isArray(r) ? (r as T[]) : Array.isArray((r as { data?: unknown })?.data) ? (r as { data: T[] }).data : []);

export function Locations() {
  const t = useT();
  const [tab, setTab] = useState<Level>("county");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<{ col: "name" | "other"; dir: 1 | -1 }>({ col: "name", dir: 1 });
  const data = useLoad(async () => {
    const [c, s, w, v] = await Promise.all([
      apiGet<unknown>(`${P}/counties`, undefined, quiet).then(asArray<County>),
      apiGet<unknown>(`${P}/subcounties`, undefined, quiet).then(asArray<SubCounty>),
      apiGet<unknown>(`${P}/wards`, undefined, quiet).then(asArray<Ward>),
      apiGet<unknown>(`${P}/villages`, undefined, quiet).then(asArray<Village>),
    ]);
    const byLevel: Record<Level, Place[]> = {
      county: c.map((x) => ({ id: x.id, name: x.name, code: x.code })),
      subcounty: s.map((x) => ({ id: x.id, name: x.name, parentId: x.countyId })),
      ward: w.map((x) => ({ id: x.id, name: x.name, parentId: x.subCountyId })),
      village: v.map((x) => ({ id: x.id, name: x.name, parentId: x.wardId })),
    };
    return byLevel;
  }, []);
  const [editing, setEditing] = useState<{ level: Level; place: Place | null } | null>(null);
  const [deleting, setDeleting] = useState<{ level: Level; place: Place } | null>(null);

  const nameOf = (level: Level | null, id?: string) => (level && id ? data.data?.[level].find((p) => p.id === id)?.name ?? "" : "");
  const parentLevel = PARENT_LEVEL[tab];
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const other = (p: Place) => (PARENT_LEVEL[tab] ? nameOf(PARENT_LEVEL[tab], p.parentId) : p.code ?? "");
    const list = [...(data.data?.[tab] ?? [])].sort(
      (a, b) => sort.dir * (sort.col === "name" ? a.name.localeCompare(b.name) : other(a).localeCompare(other(b)) || a.name.localeCompare(b.name)),
    );
    if (!q) return list;
    return list.filter((p) => [p.name, p.code, nameOf(PARENT_LEVEL[tab], p.parentId)].some((v) => String(v ?? "").toLowerCase().includes(q)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.data, tab, search, sort]);
  const levelName = (l: Level) => t(`ops.staff.locations.levels.${l}.many`);
  /** Column heading that sorts the list (click again to reverse). */
  const sortHeader = (col: "name" | "other", label: string) => {
    const active = sort.col === col;
    const Icon = active && sort.dir === -1 ? IconArrowUp : IconArrowDown;
    return (
      <button
        type="button"
        className="-mx-2 inline-flex min-h-10 items-center gap-1 rounded-md px-2 font-semibold hover:bg-muted"
        onClick={() => setSort((s) => ({ col, dir: s.col === col ? ((s.dir * -1) as 1 | -1) : 1 }))}
        aria-label={t("ops.staff.locations.sortBy", { column: label })}
        aria-pressed={active}
      >
        {label}
        <Icon aria-hidden="true" className={cn("size-4", !active && "opacity-40")} />
      </button>
    );
  };

  const actions = (p: Place, full = false) => (
    <div className={cn("flex gap-2", full ? "flex-col sm:flex-row" : "justify-end")}>
      <Button variant="outline" size="sm" className={full ? "w-full sm:w-auto" : undefined} onClick={() => setEditing({ level: tab, place: p })} aria-label={t("ops.staff.locations.editNamed", { name: p.name })}>
        {t("ops.staff.locations.edit")}
      </Button>
      <Button variant="destructive-outline" size="sm" className={full ? "w-full sm:w-auto" : undefined} onClick={() => setDeleting({ level: tab, place: p })} aria-label={t("ops.staff.locations.deleteNamed", { name: p.name })}>
        {t("ops.staff.locations.delete")}
      </Button>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t("ops.staff.locations.title")}
        description={t("ops.staff.locations.description")}
        actions={
          <Button className="w-full md:w-auto" disabled={!data.data} onClick={() => setEditing({ level: tab, place: null })}>
            <IconPlus aria-hidden="true" />
            {t(`ops.staff.locations.levels.${tab}.add`)}
          </Button>
        }
      />
      <div role="tablist" aria-label={t("ops.staff.locations.title")} className="flex flex-wrap gap-2 border-b border-border">
        {LEVELS.map((l) => (
          <button
            key={l}
            role="tab"
            type="button"
            aria-selected={tab === l}
            onClick={() => {
              setTab(l);
              setSearch("");
            }}
            className={cn(
              "-mb-px min-h-12 border-b-2 px-4 text-base font-semibold",
              tab === l ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {levelName(l)}
            {data.data && <span className="ml-1.5 tabular-nums">({data.data[l].length})</span>}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={levelName(tab)} className="flex flex-col gap-4">
        <Field className="md:max-w-md">
          <FieldLabel>{t("ops.common.searchLabel")}</FieldLabel>
          <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t(`ops.staff.locations.levels.${tab}.search`)} />
        </Field>
        {data.error ? (
          <ErrorState error={data.error} onRetry={data.reload} />
        ) : !data.data ? (
          <SkeletonList count={3} />
        ) : (
          <DataList<Place>
            label={levelName(tab)}
            items={rows}
            getKey={(p) => p.id}
            empty={<EmptyState title={search ? t("common.states.noResults") : t(`ops.staff.locations.levels.${tab}.empty`)} offlineAware={false} />}
            renderCard={(p) => (
              <OpsCard as="article">
                <h3 className="text-lg font-bold">{p.name}</h3>
                {parentLevel && <p className="text-base text-muted-foreground">{t("ops.staff.locations.inParent", { parent: nameOf(parentLevel, p.parentId) || t("ops.staff.users.notSet") })}</p>}
                {tab === "county" && p.code && <p className="text-base text-muted-foreground">{t("ops.staff.locations.codeIs", { code: p.code })}</p>}
                {actions(p, true)}
              </OpsCard>
            )}
            columns={[
              { id: "name", header: sortHeader("name", t("ops.common.name")), className: "font-semibold whitespace-normal", cell: (p) => p.name },
              parentLevel
                ? {
                    id: "parent",
                    header: sortHeader("other", t(`ops.staff.locations.levels.${parentLevel}.one`)),
                    className: "whitespace-normal",
                    cell: (p) => nameOf(parentLevel, p.parentId) || t("ops.staff.users.notSet"),
                  }
                : { id: "code", header: sortHeader("other", t("ops.staff.locations.code")), cell: (p) => p.code || t("ops.staff.users.notSet") },
              { id: "act", header: <span className="sr-only">{t("ops.common.actions")}</span>, align: "right", cell: (p) => actions(p) },
            ]}
          />
        )}
      </div>
      {editing && data.data && (
        <PlaceDialog
          level={editing.level}
          place={editing.place}
          parents={PARENT_LEVEL[editing.level] ? data.data[PARENT_LEVEL[editing.level] as Level] : []}
          parentName={(id) => {
            const pl = PARENT_LEVEL[editing.level];
            const gp = pl ? PARENT_LEVEL[pl] : null;
            const parent = pl ? data.data?.[pl].find((x) => x.id === id) : undefined;
            return parent ? [parent.name, nameOf(gp, parent.parentId)].filter(Boolean).join(", ") : "";
          }}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void data.reload();
          }}
        />
      )}
      {deleting && (
        <DeleteDialog
          level={deleting.level}
          place={deleting.place}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            setDeleting(null);
            void data.reload();
          }}
        />
      )}
    </div>
  );
}

function PlaceDialog({
  level,
  place,
  parents,
  parentName,
  onClose,
  onSaved,
}: {
  level: Level;
  place: Place | null;
  parents: Place[];
  parentName: (id: string) => string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useT();
  const errorText = useErrorText();
  const parentLevel = PARENT_LEVEL[level];
  const [names, setNames] = useState(place?.name ?? "");
  const [code, setCode] = useState(place?.code ?? "");
  const [parentId, setParentId] = useState(place?.parentId ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const list = place ? [names.trim()].filter(Boolean) : splitNames(names);
    const e: Record<string, string> = {};
    if (list.length === 0) e.names = t("ops.staff.locations.errors.name");
    if (parentLevel && !parentId) e.parent = t(`ops.staff.locations.levels.${parentLevel}.choose`);
    setErrors(e);
    if (Object.keys(e).length) return focusFirstInvalid();
    const key = PARENT_KEY[level];
    setBusy(true);
    setError(null);
    let done = 0;
    try {
      if (place) {
        await apiPut(`${P}/${PATH[level]}/${place.id}`, { name: list[0], ...(key ? { [key]: parentId } : { code: code.trim() || undefined }) }, quiet);
        showSuccess(t("ops.staff.locations.saved", { name: list[0] }));
      } else {
        for (const [i, name] of list.entries()) {
          await apiPost(`${P}/${PATH[level]}`, { name, ...(key ? { [key]: parentId } : i === 0 && code.trim() ? { code: code.trim() } : {}) }, quiet);
          done += 1;
        }
        showSuccess(t("ops.staff.locations.added", { count: done }));
      }
      onSaved();
    } catch (err) {
      const msg = errorText(err, "ops.staff.locations.saveFailed");
      setError(done > 0 ? `${t("ops.staff.locations.addedSome", { count: done })} ${msg}` : msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={place ? t("ops.staff.locations.editTitle", { name: place.name }) : t(`ops.staff.locations.levels.${level}.add`)}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button className="w-full sm:w-auto" disabled={busy} onClick={save}>
            {busy ? t("common.states.saving") : place ? t("common.actions.saveChanges") : t("ops.staff.locations.add")}
          </Button>
        </>
      }
    >
      {parentLevel && (
        <Field>
          <FieldLabel>{t(`ops.staff.locations.levels.${parentLevel}.one`)}</FieldLabel>
          <OptionSelect
            value={parentId || null}
            placeholder={t("common.form.choose")}
            onValueChange={setParentId}
            options={[...parents].sort((a, b) => a.name.localeCompare(b.name)).map((p) => ({ value: p.id, label: parentName(p.id) || p.name }))}
            aria-invalid={!!errors.parent}
          />
          {errors.parent && <FieldError>{errors.parent}</FieldError>}
        </Field>
      )}
      <Field>
        <FieldLabel>{place ? t("ops.common.name") : t("ops.staff.locations.names")}</FieldLabel>
        <Input value={names} onChange={(e) => setNames(e.target.value)} aria-invalid={!!errors.names} />
        {!place && <FieldDescription>{t("ops.staff.locations.namesHelp")}</FieldDescription>}
        {errors.names && <FieldError>{errors.names}</FieldError>}
      </Field>
      {level === "county" && (
        <Field>
          <FieldLabel>
            {t("ops.staff.locations.code")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
          </FieldLabel>
          <Input value={code} onChange={(e) => setCode(e.target.value)} />
        </Field>
      )}
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

function DeleteDialog({ level, place, onClose, onDeleted }: { level: Level; place: Place; onClose: () => void; onDeleted: () => void }) {
  const t = useT();
  const errorText = useErrorText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const del = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiDelete(`${P}/${PATH[level]}/${place.id}`, quiet);
      showSuccess(t("ops.staff.locations.deleted", { name: place.name }));
      onDeleted();
    } catch (e) {
      setError(errorText(e, "ops.staff.locations.deleteFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.staff.locations.deleteTitle", { name: place.name })}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button variant="destructive" className="w-full sm:w-auto" disabled={busy} onClick={del}>
            {t("ops.staff.locations.delete")}
          </Button>
        </>
      }
    >
      <p className="text-base">{level === "village" ? t("ops.staff.locations.deleteBodyVillage") : t("ops.staff.locations.deleteBody")}</p>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

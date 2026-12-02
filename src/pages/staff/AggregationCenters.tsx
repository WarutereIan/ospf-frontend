/**
 * Staff / admin — collection centres: find, add and change centres (place,
 * type, capacity, manager, open/closed). The form is a dialog whose body
 * scrolls (a full-height sheet on phones); after a failed save the first
 * field with a problem is focused.
 */
import { useMemo, useState } from "react";
import { IconPlus } from "@tabler/icons-react";
import { useFormat, useT } from "@/i18n";
import { showSuccess } from "@/lib/toast";
import { aggApi, num, personName, staffApi, type AggCenter } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusChip } from "@/components/ui/status-chip";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { Fact, Facts, InlineError, OpsCard, OpsDialog, TelLink, focusFirstInvalid, useErrorText, useLoad } from "@/components/ops/kit";
import { LocationPickers } from "@/components/ops/LocationPickers";
import { centreStatusTone, parseCoordinates } from "@/components/ops/coordinates";
import "@/i18n/ns/ops";

type Centre = AggCenter & { ward?: string | null; centerType?: string | null; mainCenterId?: string | null; coordinates?: unknown; isActive?: boolean };
const STATUSES = ["OPERATIONAL", "MAINTENANCE", "CLOSED"] as const;
const TYPES = ["MAIN", "SATELLITE"] as const;

export function AggregationCenters() {
  const t = useT();
  const f = useFormat();
  const list = useLoad(() => aggApi.centers() as Promise<Centre[]>, []);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [type, setType] = useState("all");
  const [editing, setEditing] = useState<Centre | "new" | null>(null);
  const statusLabel = (s?: string | null) => t.dynamic(`ops.common.centreStatus.${String(s ?? "").toUpperCase()}`, undefined, t("ops.common.centreStatus.unknown"));
  const typeLabel = (s?: string | null) => t.dynamic(`ops.common.centreType.${String(s ?? "").toUpperCase()}`, undefined, "");
  const where = (c: Centre) => [c.ward, c.subCounty, c.county].filter(Boolean).join(", ");

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (list.data ?? []).filter(
      (c) =>
        (status === "all" || String(c.status).toUpperCase() === status) &&
        (type === "all" || String(c.centerType ?? "").toUpperCase() === type) &&
        (!q || [c.name, c.code, c.location, c.county, c.subCounty].some((v) => String(v ?? "").toLowerCase().includes(q))),
    );
  }, [list.data, search, status, type]);

  const editButton = (c: Centre, className?: string) => (
    <Button variant="outline" size="sm" className={className} onClick={() => setEditing(c)} aria-label={t("ops.staff.centres.editNamed", { name: c.name })}>
      {t("ops.staff.centres.edit")}
    </Button>
  );

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t("ops.staff.centres.title")}
        description={t("ops.staff.centres.description")}
        actions={
          <Button className="w-full md:w-auto" onClick={() => setEditing("new")}>
            <IconPlus aria-hidden="true" />
            {t("ops.staff.centres.add")}
          </Button>
        }
      />
      <div className="grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Field>
          <FieldLabel>{t("ops.common.searchLabel")}</FieldLabel>
          <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("ops.staff.centres.searchPlaceholder")} />
        </Field>
        <Field>
          <FieldLabel>{t("ops.staff.centres.type")}</FieldLabel>
          <OptionSelect
            value={type}
            onValueChange={setType}
            options={[{ value: "all", label: t("ops.officer.centres.allTypes") }, ...TYPES.map((x) => ({ value: x, label: t(`ops.common.centreType.${x}`) }))]}
          />
        </Field>
        <Field>
          <FieldLabel>{t("ops.common.status")}</FieldLabel>
          <OptionSelect
            value={status}
            onValueChange={setStatus}
            options={[{ value: "all", label: t("ops.staff.centres.allStatuses") }, ...STATUSES.map((s) => ({ value: s, label: statusLabel(s) }))]}
          />
        </Field>
      </div>
      <DataList<Centre>
        label={t("ops.staff.centres.title")}
        items={shown}
        getKey={(c) => c.id}
        loading={list.loading}
        error={list.error || undefined}
        onRetry={list.reload}
        empty={<EmptyState title={search || status !== "all" || type !== "all" ? t("common.states.noResults") : t("ops.staff.centres.empty")} offlineAware={false} />}
        renderCard={(c) => (
          <OpsCard as="article">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-lg font-bold">{c.name}</h3>
                <p className="text-base text-muted-foreground">{[typeLabel(c.centerType), where(c)].filter(Boolean).join(" · ")}</p>
              </div>
              <StatusChip size="sm" tone={centreStatusTone(c.status)} label={statusLabel(c.status)} />
            </div>
            <Facts>
              <Fact label={t("ops.staff.centres.stock")}>{f.kg(c.currentStock)}</Fact>
              <Fact label={t("ops.staff.centres.capacity")}>{f.kg(c.totalCapacity)}</Fact>
            </Facts>
            <p className="text-base">{c.managerName ? t("ops.officer.centres.managerIs", { name: c.managerName }) : t("ops.officer.centres.noManager")}</p>
            <TelLink phone={c.managerPhone} />
            {editButton(c, "w-full")}
          </OpsCard>
        )}
        columns={[
          {
            id: "name",
            header: t("ops.common.name"),
            className: "whitespace-normal",
            cell: (c) => (
              <span className="flex flex-col">
                <span className="font-semibold">{c.name}</span>
                <span className="text-sm text-muted-foreground">{[c.code, typeLabel(c.centerType)].filter(Boolean).join(" · ")}</span>
              </span>
            ),
          },
          { id: "where", header: t("ops.staff.centres.where"), className: "whitespace-normal", priority: 2, cell: where },
          {
            id: "stock",
            header: t("ops.staff.centres.stockOfCapacity"),
            align: "right",
            cell: (c) => (
              <span className="tabular-nums">
                {f.kg(c.currentStock)} / {f.kg(c.totalCapacity)}
              </span>
            ),
          },
          { id: "manager", header: t("ops.officer.centres.manager"), priority: 3, className: "whitespace-normal", cell: (c) => c.managerName || t("ops.officer.centres.noManager") },
          { id: "status", header: t("ops.common.status"), cell: (c) => <StatusChip size="sm" tone={centreStatusTone(c.status)} label={statusLabel(c.status)} /> },
          { id: "act", header: <span className="sr-only">{t("ops.common.actions")}</span>, align: "right", cell: (c) => editButton(c) },
        ]}
      />
      {editing && (
        <CentreDialog
          centre={editing === "new" ? null : editing}
          centres={list.data ?? []}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void list.reload();
          }}
        />
      )}
    </div>
  );
}

function CentreDialog({ centre, centres, onClose, onSaved }: { centre: Centre | null; centres: Centre[]; onClose: () => void; onSaved: () => void }) {
  const t = useT();
  const errorText = useErrorText();
  const managers = useLoad(() => staffApi.users({ role: "AGGREGATION_MANAGER" }).catch(() => []), []);
  const coords = parseCoordinates(centre?.coordinates);
  const [name, setName] = useState(centre?.name ?? "");
  const [place, setPlace] = useState(centre?.location ?? "");
  const [loc, setLoc] = useState({ county: centre?.county ?? "", subCounty: centre?.subCounty ?? "", ward: centre?.ward ?? "" });
  const [mapPoint, setMapPoint] = useState(coords ? `${coords[0]}, ${coords[1]}` : "");
  const [type, setType] = useState<string>(String(centre?.centerType ?? "MAIN").toUpperCase());
  const [mainId, setMainId] = useState(centre?.mainCenterId ?? "");
  const [capacity, setCapacity] = useState(centre ? String(num(centre.totalCapacity)) : "");
  const [managerId, setManagerId] = useState(centre?.managerId ?? "none");
  const [status, setStatus] = useState(String(centre?.status ?? "OPERATIONAL").toUpperCase());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mains = centres.filter((c) => String(c.centerType).toUpperCase() === "MAIN" && c.id !== centre?.id);

  const save = async () => {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = t("ops.staff.centres.errors.name");
    if (!loc.county) e.county = t("ops.staff.centres.errors.county");
    if (!place.trim()) e.place = t("ops.staff.centres.errors.place");
    const cap = Number(capacity);
    if (!Number.isFinite(cap) || cap <= 0) e.capacity = t("ops.staff.centres.errors.capacity");
    if (mapPoint.trim() && !parseCoordinates(mapPoint)) e.mapPoint = t("ops.staff.centres.errors.mapPoint");
    if (type === "SATELLITE" && !mainId) e.main = t("ops.staff.centres.errors.main");
    setErrors(e);
    if (Object.keys(e).length) return focusFirstInvalid();
    const p = parseCoordinates(mapPoint);
    const body: Record<string, unknown> = {
      name: name.trim(),
      location: place.trim(),
      county: loc.county,
      subCounty: loc.subCounty || undefined,
      ward: loc.ward || undefined,
      coordinates: p ? `${p[0]},${p[1]}` : "",
      centerType: type,
      mainCenterId: type === "SATELLITE" ? mainId : undefined,
      totalCapacity: cap,
      managerId: managerId === "none" ? "" : managerId,
      status,
    };
    setBusy(true);
    setError(null);
    try {
      if (centre) await aggApi.updateCenter(centre.id, body);
      else await aggApi.createCenter(body);
      showSuccess(t("ops.staff.centres.saved", { name: name.trim() }));
      onSaved();
    } catch (err) {
      setError(errorText(err, "ops.staff.centres.saveFailed"));
    } finally {
      setBusy(false);
    }
  };
  const err = (k: string) => (errors[k] ? <FieldError>{errors[k]}</FieldError> : null);
  const managerOptions = [
    { value: "none", label: t("ops.staff.centres.noManagerYet") },
    ...(managers.data ?? []).map((u) => ({ value: u.id, label: personName(u, u.phone) })),
  ];
  if (centre?.managerId && !managerOptions.some((o) => o.value === centre.managerId)) managerOptions.push({ value: centre.managerId, label: centre.managerName || t("ops.officer.centres.manager") });

  return (
    <OpsDialog
      open
      wide
      onOpenChange={(o) => !o && onClose()}
      title={centre ? t("ops.staff.centres.editTitle", { name: centre.name }) : t("ops.staff.centres.addTitle")}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button className="w-full sm:w-auto" disabled={busy} onClick={save}>
            {busy ? t("common.states.saving") : centre ? t("common.actions.saveChanges") : t("ops.staff.centres.create")}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field className="sm:col-span-2">
          <FieldLabel>{t("ops.common.name")}</FieldLabel>
          <Input value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name} />
          {err("name")}
        </Field>
        <LocationPickers value={loc} onChange={setLoc} errors={{ county: errors.county }} />
        <Field>
          <FieldLabel>{t("ops.staff.centres.place")}</FieldLabel>
          <Input value={place} onChange={(e) => setPlace(e.target.value)} aria-invalid={!!errors.place} />
          <FieldDescription>{t("ops.staff.centres.placeHelp")}</FieldDescription>
          {err("place")}
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel>
            {t("ops.staff.centres.mapPoint")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
          </FieldLabel>
          <Input value={mapPoint} onChange={(e) => setMapPoint(e.target.value)} inputMode="decimal" placeholder="-1.3000, 37.3500" aria-invalid={!!errors.mapPoint} />
          <FieldDescription>{t("ops.staff.centres.mapPointHelp")}</FieldDescription>
          {err("mapPoint")}
        </Field>
        <Field>
          <FieldLabel>{t("ops.staff.centres.type")}</FieldLabel>
          <OptionSelect value={type} onValueChange={setType} options={TYPES.map((x) => ({ value: x, label: t(`ops.common.centreType.${x}`) }))} />
        </Field>
        {type === "SATELLITE" ? (
          <Field>
            <FieldLabel>{t("ops.staff.centres.mainCentre")}</FieldLabel>
            <OptionSelect
              value={mainId || null}
              placeholder={t("common.form.choose")}
              onValueChange={setMainId}
              options={mains.map((c) => ({ value: c.id, label: c.name }))}
              aria-invalid={!!errors.main}
            />
            {err("main")}
          </Field>
        ) : (
          <div className="hidden sm:block" />
        )}
        <Field>
          <FieldLabel>{t("ops.staff.centres.capacityKg")}</FieldLabel>
          <Input type="number" inputMode="numeric" min={1} value={capacity} onChange={(e) => setCapacity(e.target.value)} aria-invalid={!!errors.capacity} />
          {err("capacity")}
        </Field>
        <Field>
          <FieldLabel>{t("ops.officer.centres.manager")}</FieldLabel>
          <OptionSelect value={managerId} onValueChange={setManagerId} options={managerOptions} />
          <FieldDescription>{t("ops.staff.centres.managerHelp")}</FieldDescription>
        </Field>
        <Field>
          <FieldLabel>{t("ops.common.status")}</FieldLabel>
          <OptionSelect value={status} onValueChange={setStatus} options={STATUSES.map((s) => ({ value: s, label: t(`ops.common.centreStatus.${s}`) }))} />
        </Field>
      </div>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

/**
 * Pickup schedules: the transporter's trips farmers can book, and a
 * one-column "Create and publish" form (centre preselected, time presets).
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { IconChevronRight, IconPlus } from "@tabler/icons-react";
import { useAuth } from "@/contexts/AuthContext";
import { useFormat, useT } from "@/i18n";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { nairobiToday } from "@/lib/format";
import { aggApi, num, transportApi, type PickupSchedule } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusChip } from "@/components/ui/status-chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { Quantity } from "@/components/ui/money";
import { InlineError, OpsCard, OpsDialog, useErrorText, useLoad } from "@/components/ops/kit";
import { useScheduleWhen } from "@/components/ops/transport";
import "@/i18n/ns/ops";

const TIME_PRESETS = ["07:00", "09:00", "11:00", "14:00", "16:00"];

/** Current Nairobi time as "HH:MM" (Kenya has no daylight saving: UTC+3). */
function nairobiNowHm(now = Date.now()): string {
  return new Date(now + 3 * 3_600_000).toISOString().slice(11, 16);
}


export function PickupScheduleManagement() {
  const t = useT();
  const f = useFormat();
  const { user } = useAuth();
  const when = useScheduleWhen();
  const list = useLoad(() => transportApi.schedules(user?.id), [user?.id]);
  const [createOpen, setCreateOpen] = useState(false);
  const rows = [...(list.data ?? [])].sort((a, b) => new Date(b.scheduledDate).getTime() - new Date(a.scheduledDate).getTime());

  const card = (s: PickupSchedule) => (
    <OpsCard as="article">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-lg font-bold">{s.route}</h3>
          <p className="text-base text-muted-foreground">{s.aggregationCenter?.name}</p>
          <p className="text-base font-semibold">{when(s)}</p>
        </div>
        <StatusChip kind="pickupSchedule" status={s.status} />
      </div>
      <p className="text-base">
        {t("ops.transport.schedules.booked", { used: f.kg(num(s.usedCapacity)), total: f.kg(s.totalCapacity) })}
      </p>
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
      <DataList<PickupSchedule>
        label={t("ops.transport.schedules.title")}
        items={rows}
        getKey={(s) => s.id}
        loading={list.loading}
        error={list.error || undefined}
        onRetry={list.reload}
        empty={<EmptyState title={t("ops.transport.schedules.empty")} description={t("ops.transport.schedules.emptyBody")} />}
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
        <CreateScheduleDialog
          onClose={() => setCreateOpen(false)}
          onCreated={() => {
            setCreateOpen(false);
            void list.reload();
          }}
        />
      )}
    </div>
  );
}

function CreateScheduleDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const t = useT();
  const f = useFormat();
  const errorText = useErrorText();
  const centers = useLoad(() => aggApi.centers(), []);
  const [centerId, setCenterId] = useState<string | null>(null);
  const [route, setRoute] = useState("");
  const [date, setDate] = useState(nairobiToday());
  const [time, setTime] = useState("09:00");
  const [capacity, setCapacity] = useState("1000");
  const [vehicle, setVehicle] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const centerList = centers.data ?? [];
  const chosen = centerId ?? centerList[0]?.id ?? null;
  // Today only offers times that are still ahead (Nairobi time).
  const [nowHm, setNowHm] = useState(nairobiNowHm);
  useEffect(() => {
    const h = setInterval(() => setNowHm(nairobiNowHm()), 60_000);
    return () => clearInterval(h);
  }, []);
  const isToday = date === nairobiToday();
  const presets = isToday ? TIME_PRESETS.filter((p) => p > nowHm) : TIME_PRESETS;
  useEffect(() => {
    if (isToday && time <= nowHm) setTime(presets[0] ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isToday, nowHm]);

  const submit = async () => {
    const cap = Number(capacity);
    if (!chosen) return setError(t("ops.transport.schedules.centreRequired"));
    if (route.trim().length < 3) return setError(t("ops.transport.schedules.routeRequired"));
    if (!date || date < nairobiToday()) return setError(t("ops.transport.schedules.dateRequired"));
    if (!/^\d{2}:\d{2}$/.test(time)) return setError(t("ops.transport.schedules.timeRequired"));
    if (date === nairobiToday() && time <= nairobiNowHm()) return setError(t("ops.transport.schedules.timePast"));
    if (!Number.isFinite(cap) || cap <= 0) return setError(t("ops.transport.schedules.capacityRequired"));
    setBusy(true);
    setError(null);
    try {
      const s = await transportApi.createAndPublish({
        aggregationCenterId: chosen,
        route: route.trim(),
        scheduledDate: date,
        scheduledTime: time,
        totalCapacity: cap,
        vehicleType: vehicle.trim() || undefined,
        driverPhone: driverPhone.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      const published = String(s.status).toUpperCase() === "PUBLISHED";
      const msg = published ? t("ops.transport.schedules.published") : t("ops.transport.schedules.savedDraft");
      showSuccess(msg);
      announce(msg);
      onCreated();
    } catch (e) {
      setError(errorText(e, "ops.transport.schedules.createFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.transport.schedules.create")}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button className="w-full sm:w-auto" disabled={busy || centers.loading} onClick={submit}>
            {busy ? t("common.states.saving") : t("ops.transport.schedules.createConfirm")}
          </Button>
        </>
      }
    >
      <Field>
        <FieldLabel>{t("ops.aggregation.centre")}</FieldLabel>
        <OptionSelect value={chosen} onValueChange={setCenterId} options={centerList.map((c) => ({ value: c.id, label: c.name }))} />
      </Field>
      <Field>
        <FieldLabel>{t("ops.transport.schedules.route")}</FieldLabel>
        <Input value={route} onChange={(e) => setRoute(e.target.value)} placeholder={t("ops.transport.schedules.routePlaceholder")} />
        <FieldDescription>{t("ops.transport.schedules.routeHint")}</FieldDescription>
      </Field>
      <Field>
        <FieldLabel>{t("ops.transport.schedules.date")}</FieldLabel>
        <Input type="date" min={nairobiToday()} value={date} onChange={(e) => setDate(e.target.value)} />
        {date && <FieldDescription>{f.date(`${date}T09:00:00+03:00`)}</FieldDescription>}
      </Field>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-base font-semibold">{t("ops.transport.schedules.time")}</legend>
        {presets.length === 0 && <p className="text-base text-muted-foreground">{t("ops.transport.schedules.noTimesToday")}</p>}
        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <Button key={p} type="button" variant={time === p ? "secondary" : "outline"} aria-pressed={time === p} onClick={() => setTime(p)}>
              {f.time(`2026-01-01T${p}:00+03:00`)}
            </Button>
          ))}
        </div>
        <Input type="time" aria-label={t("ops.transport.schedules.otherTime")} min={isToday ? nowHm : undefined} value={time} onChange={(e) => setTime(e.target.value)} />
      </fieldset>
      <Field>
        <FieldLabel>{t("ops.transport.schedules.capacityKg")}</FieldLabel>
        <Input type="number" inputMode="numeric" min={1} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
        {num(capacity) > 0 && (
          <FieldDescription>
            <Quantity kg={num(capacity)} size="sm" />
          </FieldDescription>
        )}
      </Field>
      <Field>
        <FieldLabel>
          {t("ops.transport.schedules.vehicle")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
        </FieldLabel>
        <Input value={vehicle} onChange={(e) => setVehicle(e.target.value)} placeholder={t("ops.transport.schedules.vehiclePlaceholder")} />
      </Field>
      <Field>
        <FieldLabel>
          {t("ops.transport.schedules.driverPhone")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
        </FieldLabel>
        <Input type="tel" inputMode="tel" value={driverPhone} onChange={(e) => setDriverPhone(e.target.value)} />
      </Field>
      <Field>
        <FieldLabel>
          {t("ops.common.notes")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
        </FieldLabel>
        <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

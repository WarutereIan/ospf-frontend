/* eslint-disable react-refresh/only-export-components -- the dialog plus its two small schedule helpers */
/**
 * Create or change a pickup trip (one column, the transporter chooses the centre, time presets;
 * each problem is shown under its field and the first one gets focus). Creating also
 * publishes; changing a published trip tells the booked farmers (server side). The price is one
 * optional field: per kg or for the whole trip.
 */
import { useEffect, useState } from "react";
import { useFormat, useT } from "@/i18n";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { nairobiToday } from "@/lib/format";
import { aggApi, num, transportApi, type PickupSchedule } from "@/services/opsApi";
import { transportParityApi } from "@/services/parityOpsApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { Quantity } from "@/components/ui/money";
import { InlineError, OpsDialog, focusFirstInvalid, useErrorText, useLoad } from "@/components/ops/kit";
import "@/i18n/ns/ops";

const TIME_PRESETS = ["07:00", "09:00", "11:00", "14:00", "16:00"];

/** Current Nairobi time as "HH:MM" (Kenya has no daylight saving: UTC+3). */
export function nairobiNowHm(now = Date.now()): string {
  return new Date(now + 3 * 3_600_000).toISOString().slice(11, 16);
}

/** True while the trip has not started (date + time still ahead) and is not finished/cancelled. */
export function scheduleCanChange(s: Pick<PickupSchedule, "status" | "scheduledDate" | "scheduledTime">): boolean {
  const status = String(s.status).toUpperCase();
  if (!["DRAFT", "PUBLISHED"].includes(status)) return false;
  const day = String(s.scheduledDate).slice(0, 10);
  const hm = s.scheduledTime && /^\d{2}:\d{2}$/.test(s.scheduledTime) ? s.scheduledTime : "23:59";
  return new Date(`${day}T${hm}:00+03:00`).getTime() > Date.now();
}

type PriceKind = "none" | "perKg" | "trip";

export function ScheduleDialog({ schedule, onClose, onSaved }: { schedule?: PickupSchedule; onClose: () => void; onSaved: () => void }) {
  const t = useT();
  const f = useFormat();
  const errorText = useErrorText();
  const editing = !!schedule;
  const centers = useLoad(() => aggApi.centers(), [], !editing);
  const [centerId, setCenterId] = useState<string | null>(schedule?.aggregationCenterId ?? null);
  const [route, setRoute] = useState(schedule?.route ?? "");
  const [date, setDate] = useState(schedule ? String(schedule.scheduledDate).slice(0, 10) : nairobiToday());
  const [time, setTime] = useState(schedule?.scheduledTime && /^\d{2}:\d{2}$/.test(schedule.scheduledTime) ? schedule.scheduledTime : "09:00");
  const [capacity, setCapacity] = useState(schedule ? String(num(schedule.totalCapacity)) : "1000");
  const initialKind: PriceKind = num(schedule?.pricePerKg) > 0 ? "perKg" : num(schedule?.fixedPrice) > 0 ? "trip" : "none";
  const [priceKind, setPriceKind] = useState<PriceKind>(initialKind);
  const [price, setPrice] = useState(initialKind === "perKg" ? String(num(schedule?.pricePerKg)) : initialKind === "trip" ? String(num(schedule?.fixedPrice)) : "");
  const [vehicle, setVehicle] = useState(schedule?.vehicleType ?? "");
  const [plate, setPlate] = useState((schedule as (PickupSchedule & { vehicleId?: string | null }) | undefined)?.vehicleId ?? "");
  const [driverName, setDriverName] = useState(schedule?.driverName ?? "");
  const [driverPhone, setDriverPhone] = useState(schedule?.driverPhone ?? "");
  const [notes, setNotes] = useState(schedule?.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<"centre" | "route" | "date" | "time" | "capacity" | "price", string>>>({});
  const centerList = centers.data ?? [];
  // No default: a ward centre first in the list was picked by mistake too often.
  const chosen = centerId;
  const booked = num(schedule?.usedCapacity);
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
    const amount = Number(price);
    const e: typeof errors = {};
    if (!editing && !chosen) e.centre = t("ops.transport.schedules.centreRequired");
    if (route.trim().length < 3) e.route = t("ops.transport.schedules.routeRequired");
    if (!date || date < nairobiToday()) e.date = t("ops.transport.schedules.dateRequired");
    if (!/^\d{2}:\d{2}$/.test(time)) e.time = t("ops.transport.schedules.timeRequired");
    else if (date === nairobiToday() && time <= nairobiNowHm()) e.time = t("ops.transport.schedules.timePast");
    if (!Number.isFinite(cap) || cap <= 0) e.capacity = t("ops.transport.schedules.capacityRequired");
    else if (editing && cap < booked) e.capacity = t("ops.transport.schedules.capacityBelowBooked", { kg: f.kg(booked) });
    if (priceKind !== "none" && (!Number.isFinite(amount) || amount <= 0)) e.price = t("ops.transport.schedules.priceRequired");
    setErrors(e);
    setError(null);
    if (Object.keys(e).length) return focusFirstInvalid();
    const priceBody =
      // null clears the other kind of price on a change (the server keeps one price per trip).
      priceKind === "perKg"
        ? { pricePerKg: amount, ...(editing ? { fixedPrice: null } : {}) }
        : priceKind === "trip"
          ? { fixedPrice: amount, ...(editing ? { pricePerKg: null } : {}) }
          : editing && initialKind !== "none"
            ? { pricePerKg: null, fixedPrice: null }
            : {};
    const body = {
      route: route.trim(),
      scheduledDate: date,
      scheduledTime: time,
      totalCapacity: cap,
      ...priceBody,
      vehicleType: vehicle.trim() || undefined,
      vehicleId: plate.trim().toUpperCase() || undefined,
      driverName: driverName.trim() || undefined,
      driverPhone: driverPhone.trim() || undefined,
      notes: notes.trim() || undefined,
    };
    setBusy(true);
    setError(null);
    try {
      let msg: string;
      if (editing) {
        await transportParityApi.updateSchedule(schedule.id, body);
        msg = String(schedule.status).toUpperCase() === "PUBLISHED" && booked > 0 ? t("ops.transport.schedules.changedNotified") : t("ops.transport.schedules.changed");
      } else {
        const s = await transportApi.createAndPublish({ aggregationCenterId: chosen, ...body });
        msg = String(s.status).toUpperCase() === "PUBLISHED" ? t("ops.transport.schedules.published") : t("ops.transport.schedules.savedDraft");
      }
      showSuccess(msg);
      announce(msg);
      onSaved();
    } catch (e) {
      setError(errorText(e, editing ? "ops.transport.schedules.changeFailed" : "ops.transport.schedules.createFailed"));
    } finally {
      setBusy(false);
    }
  };

  const optional = <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>;
  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={editing ? t("ops.transport.schedules.changeTitle") : t("ops.transport.schedules.create")}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button className="w-full sm:w-auto" disabled={busy || (!editing && centers.loading)} onClick={submit}>
            {busy ? t("common.states.saving") : editing ? t("ops.transport.schedules.saveChanges") : t("ops.transport.schedules.createConfirm")}
          </Button>
        </>
      }
    >
      {editing && booked > 0 && <p className="rounded-lg bg-info-tint px-3 py-2 text-base text-info-ink">{t("ops.transport.schedules.changeNotice")}</p>}
      {!editing && (
        <Field data-invalid={!!errors.centre || undefined}>
          <FieldLabel>{t("ops.aggregation.centre")}</FieldLabel>
          <OptionSelect
            value={chosen}
            onValueChange={setCenterId}
            placeholder={t("ops.transport.schedules.chooseCentre")}
            options={centerList.map((c) => ({ value: c.id, label: c.location && c.location !== c.name ? `${c.name} · ${c.location}` : c.name }))}
          />
          <FieldError>{errors.centre}</FieldError>
        </Field>
      )}
      <Field data-invalid={!!errors.route || undefined}>
        <FieldLabel>{t("ops.transport.schedules.route")}</FieldLabel>
        <Input value={route} aria-invalid={!!errors.route || undefined} onChange={(e) => setRoute(e.target.value)} placeholder={t("ops.transport.schedules.routePlaceholder")} />
        <FieldDescription>{t("ops.transport.schedules.routeHint")}</FieldDescription>
        <FieldError>{errors.route}</FieldError>
      </Field>
      <Field data-invalid={!!errors.date || undefined}>
        <FieldLabel>{t("ops.transport.schedules.date")}</FieldLabel>
        <Input type="date" min={nairobiToday()} value={date} aria-invalid={!!errors.date || undefined} onChange={(e) => setDate(e.target.value)} />
        {date && <FieldDescription>{f.date(`${date}T09:00:00+03:00`)}</FieldDescription>}
        <FieldError>{errors.date}</FieldError>
      </Field>
      <fieldset className="flex flex-col gap-2" data-invalid-scope={errors.time ? "" : undefined}>
        <legend className="mb-2 text-base font-semibold">{t("ops.transport.schedules.time")}</legend>
        {presets.length === 0 && <p className="text-base text-muted-foreground">{t("ops.transport.schedules.noTimesToday")}</p>}
        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <Button key={p} type="button" variant={time === p ? "secondary" : "outline"} aria-pressed={time === p} onClick={() => setTime(p)}>
              {f.time(`2026-01-01T${p}:00+03:00`)}
            </Button>
          ))}
        </div>
        <Input
          type="time"
          aria-label={t("ops.transport.schedules.otherTime")}
          aria-invalid={!!errors.time || undefined}
          aria-describedby={errors.time ? "trip-time-error" : undefined}
          min={isToday ? nowHm : undefined}
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />
        {errors.time && (
          <p id="trip-time-error" role="alert" className="text-sm font-semibold text-destructive">
            {errors.time}
          </p>
        )}
      </fieldset>
      <Field data-invalid={!!errors.capacity || undefined}>
        <FieldLabel>{t("ops.transport.schedules.capacityKg")}</FieldLabel>
        <Input type="number" inputMode="numeric" min={Math.max(1, booked)} value={capacity} aria-invalid={!!errors.capacity || undefined} onChange={(e) => setCapacity(e.target.value)} />
        {editing && booked > 0 ? (
          <FieldDescription>{t("ops.transport.schedules.alreadyBooked", { kg: f.kg(booked) })}</FieldDescription>
        ) : num(capacity) > 0 ? (
          <FieldDescription>
            <Quantity kg={num(capacity)} size="sm" />
          </FieldDescription>
        ) : null}
        <FieldError>{errors.capacity}</FieldError>
      </Field>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-base font-semibold">
          {t("ops.transport.schedules.priceTitle")} {optional}
        </legend>
        <div className="flex flex-wrap gap-2">
          {(["none", "perKg", "trip"] as PriceKind[]).map((k) => (
            <Button key={k} type="button" className="max-w-full" variant={priceKind === k ? "secondary" : "outline"} aria-pressed={priceKind === k} onClick={() => setPriceKind(k)}>
              {t(`ops.transport.schedules.priceKinds.${k}`)}
            </Button>
          ))}
        </div>
        {priceKind !== "none" && (
          <Field data-invalid={!!errors.price || undefined}>
            <FieldLabel>{priceKind === "perKg" ? t("ops.transport.schedules.pricePerKgLabel") : t("ops.transport.schedules.priceTripLabel")}</FieldLabel>
            <Input type="number" inputMode="decimal" min={0} step="0.5" value={price} aria-invalid={!!errors.price || undefined} onChange={(e) => setPrice(e.target.value)} />
            <FieldDescription>{t("ops.transport.schedules.priceHint")}</FieldDescription>
            <FieldError>{errors.price}</FieldError>
          </Field>
        )}
      </fieldset>
      <Field>
        <FieldLabel>
          {t("ops.transport.schedules.vehicle")} {optional}
        </FieldLabel>
        <Input value={vehicle} onChange={(e) => setVehicle(e.target.value)} placeholder={t("ops.transport.schedules.vehiclePlaceholder")} />
      </Field>
      <Field>
        <FieldLabel>
          {t("ops.transport.schedules.plate")} {optional}
        </FieldLabel>
        <Input value={plate} maxLength={20} autoCapitalize="characters" onChange={(e) => setPlate(e.target.value)} placeholder="KDA 123A" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel>
            {t("ops.transport.schedules.driverName")} {optional}
          </FieldLabel>
          <Input value={driverName} maxLength={100} onChange={(e) => setDriverName(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel>
            {t("ops.transport.schedules.driverPhone")} {optional}
          </FieldLabel>
          <Input type="tel" inputMode="tel" value={driverPhone} onChange={(e) => setDriverPhone(e.target.value)} />
        </Field>
      </div>
      <Field>
        <FieldLabel>
          {t("ops.common.notes")} {optional}
        </FieldLabel>
        <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

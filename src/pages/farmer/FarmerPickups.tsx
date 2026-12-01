/**
 * Pickups: my booked pickups (cancel) and the trucks open for booking (book).
 * Cards on every width; nothing wider than the phone.
 */
import { useEffect, useState } from "react";
import { IconBuildingWarehouse, IconCalendarEvent, IconLoader2, IconMapPin, IconPhone, IconRoute, IconTruck } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonList } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { Quantity } from "@/components/ui/money";
import { Sheet } from "@/components/ui/sheet";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { useCatalog } from "@/contexts/CatalogContext";
import { useFormat, useT } from "@/i18n";
import { telHref } from "@/lib/config";
import { normalizeStatus } from "@/lib/status";
import { showError, showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { cn } from "@/lib/utils";
import {
  bookPickup,
  cancelPickupBooking,
  getMyPickupBookings,
  getPickupSchedules,
  type PickupBooking,
  type PickupSchedule,
} from "@/services/farmerService";
import { actionError, nairobiDate, normalizeKenyanPhone, parsePositive, useLoad, useVarietyLabel, markFarmerActionDone } from "@/components/farmer/farmer-utils";
import "@/i18n/ns/farmer";

/** "09:00" on "2026-12-03" (Nairobi) → a Date. */
function scheduleStart(s: Pick<PickupSchedule, "scheduledDate" | "scheduledTime">): Date {
  const ymd = s.scheduledDate.slice(0, 10);
  const time = /^\d{2}:\d{2}$/.test(s.scheduledTime ?? "") ? s.scheduledTime : "12:00";
  return new Date(`${ymd}T${time}:00+03:00`);
}

function useWhen() {
  const t = useT();
  const f = useFormat();
  return {
    schedule: (s: PickupSchedule) =>
      s.scheduledTime
        ? t("farmer.pickups.when", { day: f.relativeDay(nairobiDate(s.scheduledDate)), time: f.time(scheduleStart(s)) })
        : t("farmer.pickups.whenNoTime", { day: f.relativeDay(nairobiDate(s.scheduledDate)) }),
    booking: (b: PickupBooking) => {
      const start = b.slot?.startTime;
      const end = b.slot?.endTime;
      const sched = b.slot?.schedule;
      if (start) {
        const time = end ? t("farmer.pickups.timeRange", { start: f.time(start), end: f.time(end) }) : f.time(start);
        return t("farmer.pickups.when", { day: f.relativeDay(start), time });
      }
      return sched ? t("farmer.pickups.whenNoTime", { day: f.relativeDay(nairobiDate(sched.scheduledDate)) }) : "";
    },
  };
}

function Fact({ icon: IconCmp, children }: { icon: typeof IconTruck; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2 text-base">
      <IconCmp aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
      <span className="min-w-0">{children}</span>
    </li>
  );
}

function BookingCard({ booking, onCancel }: { booking: PickupBooking; onCancel: () => void }) {
  const t = useT();
  const when = useWhen();
  const variety = useVarietyLabel();
  const sched = booking.slot?.schedule;
  // The transporter (or the farmer) confirming the pickup keeps status "confirmed"
  // but sets pickupConfirmed: show it as picked up.
  const status = booking.pickupConfirmed && normalizeStatus(booking.status) === "CONFIRMED" ? "PICKED_UP" : normalizeStatus(booking.status);
  const cancellable = status === "CONFIRMED";
  return (
    <div className={cn("flex flex-col gap-3 rounded-xl border border-border bg-card p-4", status === "CANCELLED" && "opacity-90")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-lg font-bold">{when.booking(booking)}</p>
        <StatusChip kind="pickupBooking" status={status} />
      </div>
      <p>
        <Quantity kg={booking.quantity} />
        {booking.variety && <span className="text-base text-muted-foreground"> · {variety(booking.variety)}</span>}
      </p>
      <ul className="flex flex-col gap-1">
        <Fact icon={IconMapPin}>{t("farmer.pickups.place", { place: booking.location })}</Fact>
        {sched?.aggregationCenter?.name && <Fact icon={IconBuildingWarehouse}>{t("farmer.pickups.centre", { centre: sched.aggregationCenter.name })}</Fact>}
        {sched?.driverName && <Fact icon={IconTruck}>{t("farmer.pickups.driver", { name: sched.driverName })}</Fact>}
      </ul>
      {sched?.driverPhone && status === "CONFIRMED" && (
        <Button variant="outline" className="w-full sm:w-auto sm:self-start" nativeButton={false} render={<a href={telHref(sched.driverPhone)} />}>
          <IconPhone aria-hidden="true" />
          {t("farmer.common.callPerson", { name: sched.driverName || sched.driverPhone })}
        </Button>
      )}
      {cancellable && (
        <Button variant="destructive-outline" className="w-full sm:w-auto sm:self-start" onClick={onCancel}>
          {t("farmer.pickups.cancel")}
        </Button>
      )}
    </div>
  );
}

function ScheduleCard({ schedule, onBook }: { schedule: PickupSchedule; onBook: () => void }) {
  const t = useT();
  const f = useFormat();
  const when = useWhen();
  const full = schedule.availableCapacity <= 0;
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <p className="flex items-center gap-2 text-lg font-bold">
        <IconCalendarEvent aria-hidden="true" className="size-6 shrink-0 text-primary" />
        {when.schedule(schedule)}
      </p>
      <ul className="flex flex-col gap-1">
        <Fact icon={IconRoute}>{t("farmer.pickups.route", { route: schedule.route })}</Fact>
        {schedule.aggregationCenter?.name && <Fact icon={IconBuildingWarehouse}>{t("farmer.pickups.centre", { centre: schedule.aggregationCenter.name })}</Fact>}
        {schedule.pricePerKg ? (
          <Fact icon={IconTruck}>{t("farmer.pickups.price", { price: f.pricePerKg(schedule.pricePerKg) })}</Fact>
        ) : schedule.fixedPrice ? (
          <Fact icon={IconTruck}>{t("farmer.pickups.priceFixed", { price: f.money(schedule.fixedPrice) })}</Fact>
        ) : null}
      </ul>
      <p className="text-base font-semibold">{full ? t("farmer.pickups.full") : t("farmer.pickups.space", { kg: f.kg(schedule.availableCapacity) })}</p>
      <Button className="w-full sm:w-auto sm:self-start" onClick={onBook} disabled={full}>
        {t("farmer.pickups.book")}
      </Button>
    </div>
  );
}

function BookSheet({ schedule, onClose, onBooked }: { schedule: PickupSchedule | null; onClose: () => void; onBooked: () => void }) {
  const t = useT();
  const f = useFormat();
  const when = useWhen();
  const { user } = useAuth();
  const { varieties } = useCatalog();
  const [kg, setKg] = useState("");
  const [place, setPlace] = useState("");
  const [phone, setPhone] = useState("");
  const [variety, setVariety] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (schedule) {
      setKg("");
      setPlace("");
      setPhone(user?.phone ?? "");
      setVariety("");
      setTried(false);
    }
  }, [schedule, user?.phone]);

  if (!schedule) return null;
  const kgNum = parsePositive(kg);
  const phoneNorm = normalizeKenyanPhone(phone);
  const kgError = !kgNum ? t("farmer.common.numberRequired") : kgNum > schedule.availableCapacity ? t("farmer.pickups.form.tooMuch", { kg: f.kg(schedule.availableCapacity) }) : null;
  const placeError = place.trim().length < 3 ? t("farmer.common.required") : null;
  const phoneError = !phoneNorm ? t("farmer.mpesa.invalid") : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (kgError || placeError || phoneError) return;
    setBusy(true);
    try {
      await bookPickup(schedule.id, { quantity: kgNum!, location: place.trim(), contactPhone: phoneNorm!, variety: variety || undefined });
      showSuccess(t("farmer.pickups.form.booked"));
      announce(t("farmer.pickups.form.booked"));
      markFarmerActionDone();
      onBooked();
      onClose();
    } catch (err) {
      showError(actionError(t, err, "farmer.pickups.form.failed"));
    } finally {
      setBusy(false);
    }
  };

  const varietyChoices = [{ code: "", label: t("farmer.pickups.form.varietyNone") }, ...varieties.filter((v) => v.isActive !== false).map((v) => ({ code: v.code, label: v.label }))];

  return (
    <Sheet open onOpenChange={(o) => !o && !busy && onClose()} title={t("farmer.pickups.form.title")}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4 p-4">
        <p className="text-base font-semibold">
          {t("farmer.pickups.form.intro", { when: when.schedule(schedule), route: schedule.route })}
        </p>
        <Field>
          <FieldLabel>{t("farmer.pickups.form.kgLabel")}</FieldLabel>
          <Input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} />
          <FieldDescription>{t("farmer.pickups.form.kgHint", { kg: f.kg(schedule.availableCapacity) })}</FieldDescription>
          {tried && kgError && <FieldError>{kgError}</FieldError>}
        </Field>
        <Field>
          <FieldLabel>{t("farmer.pickups.form.placeLabel")}</FieldLabel>
          <Input value={place} onChange={(e) => setPlace(e.target.value)} maxLength={500} />
          <FieldDescription>{t("farmer.pickups.form.placeHint")}</FieldDescription>
          {tried && placeError && <FieldError>{placeError}</FieldError>}
        </Field>
        <Field>
          <FieldLabel>{t("farmer.pickups.form.phoneLabel")}</FieldLabel>
          <Input type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          {tried && phoneError && <FieldError>{phoneError}</FieldError>}
        </Field>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-base font-semibold">{t("farmer.pickups.form.varietyLabel")}</legend>
          <div className="flex flex-wrap gap-2">
            {varietyChoices.map((v) => (
              <label
                key={v.code || "none"}
                className={cn(
                  "inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full border px-4 text-base",
                  variety === v.code ? "border-primary bg-brand-orange-tint font-semibold" : "border-input/60 bg-card",
                )}
              >
                <input type="radio" name="pickup-variety" className="size-4 accent-[var(--primary)]" checked={variety === v.code} onChange={() => setVariety(v.code)} />
                {v.label}
              </label>
            ))}
          </div>
        </fieldset>
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy && <IconLoader2 aria-hidden="true" className="animate-spin" />}
          {t("farmer.pickups.form.submit")}
        </Button>
      </form>
    </Sheet>
  );
}

function CancelSheet({ booking, onClose, onCancelled }: { booking: PickupBooking | null; onClose: () => void; onCancelled: () => void }) {
  const t = useT();
  const f = useFormat();
  const [busy, setBusy] = useState(false);
  if (!booking) return null;
  const day = booking.slot?.startTime
    ? f.relativeDay(booking.slot.startTime)
    : booking.slot?.schedule
      ? f.relativeDay(nairobiDate(booking.slot.schedule.scheduledDate))
      : "";
  const cancel = async () => {
    setBusy(true);
    try {
      await cancelPickupBooking(booking.id);
      showSuccess(t("farmer.pickups.cancelled"));
      announce(t("farmer.pickups.cancelled"));
      onCancelled();
      onClose();
    } catch (e) {
      showError(actionError(t, e, "farmer.pickups.cancelFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open onOpenChange={(o) => !o && !busy && onClose()} title={t("farmer.pickups.cancelTitle")}>
      <div className="flex flex-col gap-4 p-4">
        <p className="text-base">{t("farmer.pickups.cancelBody", { kg: f.kg(booking.quantity), day })}</p>
        <Button variant="destructive" size="lg" className="w-full" onClick={cancel} disabled={busy}>
          {busy && <IconLoader2 aria-hidden="true" className="animate-spin" />}
          {t("farmer.pickups.cancelConfirm")}
        </Button>
        <Button variant="outline" className="w-full" onClick={onClose} disabled={busy}>
          {t("farmer.pickups.cancelKeep")}
        </Button>
      </div>
    </Sheet>
  );
}

export function FarmerPickups() {
  const t = useT();
  const bookings = useLoad((signal) => getMyPickupBookings(signal), []);
  const schedules = useLoad((signal) => getPickupSchedules(signal), []);
  const [booking, setBooking] = useState<PickupSchedule | null>(null);
  const [cancelling, setCancelling] = useState<PickupBooking | null>(null);
  const [now] = useState(() => Date.now());

  const mine = [...(bookings.data ?? [])].sort((a, b) => {
    const rank = (x: PickupBooking) =>
      normalizeStatus(x.status) === "CONFIRMED" && !x.pickupConfirmed ? 0 : normalizeStatus(x.status) === "CANCELLED" ? 2 : 1;
    return rank(a) - rank(b) || new Date(b.bookedAt).getTime() - new Date(a.bookedAt).getTime();
  });
  const open = [...(schedules.data ?? [])]
    .filter((s) => scheduleStart(s).getTime() > now - 12 * 3600 * 1000)
    .sort((a, b) => scheduleStart(a).getTime() - scheduleStart(b).getTime());

  const refresh = () => {
    bookings.reload();
    schedules.reload();
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col">
      <PageHeader title={t("farmer.pickups.title")} description={t("farmer.pickups.description")} />
      <div className="flex flex-col gap-8">
        <section aria-labelledby="pickups-mine" className="flex flex-col gap-3">
          <h2 id="pickups-mine" className="text-xl font-bold">
            {t("farmer.pickups.mineTitle")}
          </h2>
          {bookings.error && !bookings.data ? (
            <ErrorState error={bookings.error} message={t("farmer.common.loadFailed")} onRetry={bookings.reload} />
          ) : !bookings.data ? (
            <SkeletonList count={1} />
          ) : mine.length === 0 ? (
            <EmptyState title={t("farmer.pickups.mineEmpty")} icon={IconTruck} />
          ) : (
            <ul aria-label={t("farmer.pickups.listLabelMine")} className="flex flex-col gap-3">
              {mine.map((b) => (
                <li key={b.id}>
                  <BookingCard booking={b} onCancel={() => setCancelling(b)} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="pickups-open" className="flex flex-col gap-3">
          <h2 id="pickups-open" className="text-xl font-bold">
            {t("farmer.pickups.bookTitle")}
          </h2>
          {schedules.error && !schedules.data ? (
            <ErrorState error={schedules.error} message={t("farmer.common.loadFailed")} onRetry={schedules.reload} />
          ) : !schedules.data ? (
            <SkeletonList count={2} />
          ) : open.length === 0 ? (
            <EmptyState title={t("farmer.pickups.bookEmpty")} icon={IconCalendarEvent} />
          ) : (
            <ul aria-label={t("farmer.pickups.listLabelOpen")} className="flex flex-col gap-3">
              {open.map((s) => (
                <li key={s.id}>
                  <ScheduleCard schedule={s} onBook={() => setBooking(s)} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <BookSheet schedule={booking} onClose={() => setBooking(null)} onBooked={refresh} />
      <CancelSheet booking={cancelling} onClose={() => setCancelling(null)} onCancelled={refresh} />
    </div>
  );
}

/**
 * One pickup schedule: who booked, where to collect, and "Picked up" per
 * booking (the transporter confirms the pickup with the weighed kg; this
 * creates the delivery the centre then weighs).
 */
import { useState } from "react";
import { useParams } from "react-router-dom";
import { useFormat, useT } from "@/i18n";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { num, personName, transportApi, type PickupBooking } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { PageSkeleton, SkeletonList } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { Quantity } from "@/components/ui/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { Fact, Facts, InlineError, OpsCard, OpsDialog, Section, TelLink, displayPhone, focusFirstInvalid, useErrorText, useGradeLabel, useLoad, useVarietyLabel } from "@/components/ops/kit";
import { useSchedulePrice, useScheduleWhen } from "@/components/ops/transport";
import { ScheduleDialog, scheduleCanChange } from "@/components/ops/ScheduleDialog";
import { PickupReceiptDialog } from "@/components/ops/TransportReceipts";
import { Textarea } from "@/components/ui/textarea";
import { getImageFullUrl } from "@/services/uploadService";
import "@/i18n/ns/ops";

const VARIETIES = ["KENYA", "SPK004", "KAKAMEGA", "KABODE", "OTHER"];

export function PickupScheduleDetails() {
  const { id = "" } = useParams();
  const t = useT();
  const f = useFormat();
  const when = useScheduleWhen();
  const variety = useVarietyLabel();
  const grade = useGradeLabel();
  const errorText = useErrorText();
  const schedule = useLoad(() => transportApi.schedule(id), [id]);
  const bookings = useLoad(() => transportApi.bookings(id), [id]);
  const [confirming, setConfirming] = useState<PickupBooking | null>(null);
  const [receiptFor, setReceiptFor] = useState<PickupBooking | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const price = useSchedulePrice();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const back = { to: "/dashboard/transport-provider/pickup-schedules", label: t("ops.transport.schedules.title") };

  if (schedule.error) {
    return (
      <>
        <PageHeader title={t("ops.transport.schedules.detailTitle")} back={back} />
        <ErrorState error={schedule.error} onRetry={schedule.reload} />
      </>
    );
  }
  const s = schedule.data;
  if (!s) return <PageSkeleton />;
  const status = String(s.status).toUpperCase();
  const list = (bookings.data ?? []).filter((b) => String(b.status).toUpperCase() !== "CANCELLED");
  const waiting = list.filter((b) => String(b.status).toUpperCase() === "CONFIRMED");
  const done = list.filter((b) => String(b.status).toUpperCase() !== "CONFIRMED");

  const publish = async () => {
    setBusy(true);
    setError(null);
    try {
      await transportApi.publish(s.id);
      showSuccess(t("ops.transport.schedules.published"));
      await schedule.reload();
    } catch (e) {
      setError(errorText(e, "ops.transport.schedules.publishFailed"));
    } finally {
      setBusy(false);
    }
  };

  const bookingCard = (b: PickupBooking, canConfirm: boolean) => (
    <OpsCard as="article">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-lg font-bold">{personName(b.farmer, (b as { farmerName?: string }).farmerName ?? t("ops.common.unknownFarmer"))}</h3>
          <p className="text-base text-muted-foreground">
            {[variety(b.variety), b.qualityGrade ? grade(b.qualityGrade) : null].filter(Boolean).join(" · ")}
          </p>
        </div>
        <Quantity kg={b.quantity} />
      </div>
      {b.location && (
        <Facts className="grid-cols-1">
          <Fact label={t("ops.transport.jobs.pickup")}>{b.location}</Fact>
        </Facts>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <StatusChip kind="pickupBooking" status={b.status} size="sm" />
      </div>
      {((b as { photos?: string[] }).photos ?? []).length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={t("ops.transport.schedules.bookingPhotos")}>
          {((b as { photos?: string[] }).photos ?? []).slice(0, 3).map((src, i) => (
            <li key={src}>
              <a href={getImageFullUrl(src)} target="_blank" rel="noreferrer" className="block">
                <img src={getImageFullUrl(src)} alt={t("ops.transport.schedules.bookingPhotoAlt", { n: i + 1 })} className="size-20 rounded-lg border border-border object-cover" loading="lazy" />
              </a>
            </li>
          ))}
        </ul>
      )}
      {!canConfirm && ["PICKED_UP", "COMPLETED"].includes(String(b.status).toUpperCase()) && (
        <Button variant="outline" className="w-full md:w-auto md:self-start" onClick={() => setReceiptFor(b)}>
          {t("ops.transport.receipts.open")}
        </Button>
      )}
      <TelLink
        phone={b.farmer?.phone ?? (b as { contactPhone?: string }).contactPhone}
        variant="inline"
        label={personName(b.farmer, "") ? t("ops.common.callName", { name: personName(b.farmer, "").split(/\s+/)[0] }) : undefined}
      />
      {canConfirm && (
        <Button size="lg" className="w-full" onClick={() => setConfirming(b)}>
          {t("ops.transport.schedules.confirmPickup")}
        </Button>
      )}
    </OpsCard>
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={s.route} back={back} description={s.aggregationCenter?.name} />
      <OpsCard>
        <Facts>
          <Fact label={t("ops.common.when")}>{when(s)}</Fact>
          <Fact label={t("ops.common.status")}>
            <StatusChip kind="pickupSchedule" status={s.status} size="sm" />
          </Fact>
          <Fact label={t("ops.transport.schedules.capacity")}>{t("ops.transport.schedules.booked", { used: f.kg(num(s.usedCapacity)), total: f.kg(s.totalCapacity) })}</Fact>
          <Fact label={t("ops.transport.schedules.bookingsCount")}>{list.length}</Fact>
          {price(s) && <Fact label={t("ops.transport.schedules.priceTitle")}>{price(s)}</Fact>}
          {(s.vehicleType || (s as { vehicleId?: string | null }).vehicleId) && (
            <Fact label={t("ops.transport.schedules.vehicle")}>{[s.vehicleType, (s as { vehicleId?: string | null }).vehicleId].filter(Boolean).join(" · ")}</Fact>
          )}
          {(s.driverName || s.driverPhone) && (
            <Fact label={t("ops.transport.schedules.driver")}>{[s.driverName, s.driverPhone && displayPhone(s.driverPhone)].filter(Boolean).join(" · ")}</Fact>
          )}
        </Facts>
        {s.notes && <p className="text-base text-muted-foreground">{s.notes}</p>}
        {status === "DRAFT" && (
          <>
            <p className="text-base">{t("ops.transport.schedules.draftNote")}</p>
            <Button className="w-full md:w-auto" disabled={busy} onClick={publish}>
              {t("ops.transport.schedules.publish")}
            </Button>
          </>
        )}
        <InlineError>{error}</InlineError>
        {scheduleCanChange(s) && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button variant="outline" className="w-full sm:w-auto" onClick={() => setEditOpen(true)}>
              {t("ops.transport.schedules.change")}
            </Button>
            <Button variant="destructive-outline" className="w-full sm:w-auto" onClick={() => setCancelOpen(true)}>
              {t("ops.transport.schedules.cancelTrip")}
            </Button>
          </div>
        )}
      </OpsCard>

      <Section id="to-collect" title={t("ops.transport.schedules.toCollect")} count={bookings.data ? waiting.length : undefined}>
        {bookings.error ? (
          <ErrorState error={bookings.error} onRetry={bookings.reload} />
        ) : bookings.loading && !bookings.data ? (
          <SkeletonList count={2} />
        ) : waiting.length === 0 ? (
          <EmptyState title={t("ops.transport.schedules.noBookings")} description={status === "PUBLISHED" ? t("ops.transport.schedules.noBookingsBody") : undefined} />
        ) : (
          <ul className="flex flex-col gap-3">
            {waiting.map((b) => (
              <li key={b.id}>{bookingCard(b, true)}</li>
            ))}
          </ul>
        )}
      </Section>
      {done.length > 0 && (
        <Section id="collected" title={t("ops.transport.schedules.collected")} count={done.length}>
          <ul className="flex flex-col gap-3">
            {done.map((b) => (
              <li key={b.id}>{bookingCard(b, false)}</li>
            ))}
          </ul>
        </Section>
      )}

      {editOpen && (
        <ScheduleDialog
          schedule={s}
          onClose={() => setEditOpen(false)}
          onSaved={() => {
            setEditOpen(false);
            // Moving a trip moves its bookings too: show them as they are now.
            void schedule.reload();
            void bookings.reload();
          }}
        />
      )}
      {cancelOpen && (
        <CancelTripDialog
          scheduleId={s.id}
          booked={waiting.length}
          onClose={() => setCancelOpen(false)}
          onDone={() => {
            setCancelOpen(false);
            void schedule.reload();
            void bookings.reload();
          }}
        />
      )}
      {receiptFor && <PickupReceiptDialog bookingId={receiptFor.id} onClose={() => setReceiptFor(null)} />}
      {confirming && (
        <ConfirmPickupDialog
          booking={confirming}
          onClose={() => setConfirming(null)}
          onDone={() => {
            setConfirming(null);
            void bookings.reload();
            void schedule.reload();
          }}
        />
      )}
    </div>
  );
}

function ConfirmPickupDialog({ booking, onClose, onDone }: { booking: PickupBooking; onClose: () => void; onDone: () => void }) {
  const t = useT();
  const f = useFormat();
  const varietyLabel = useVarietyLabel();
  const errorText = useErrorText();
  // Empty on purpose: type what the scale shows, not what was booked.
  const [kg, setKg] = useState("");
  const [variety, setVariety] = useState(String(booking.variety ?? "KENYA").toUpperCase());
  const [gradeValue, setGrade] = useState(String(booking.qualityGrade ?? "B").toUpperCase());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = personName(booking.farmer, t("ops.common.unknownFarmer"));
  const submit = async () => {
    const weight = Number(kg);
    if (!kg.trim() || !Number.isFinite(weight) || weight <= 0) {
      setError(t("ops.aggregation.stockIn.weightRequired"));
      return focusFirstInvalid();
    }
    setBusy(true);
    setError(null);
    try {
      await transportApi.confirmPickup(booking.id, { variety, qualityGrade: gradeValue, measuredWeightKg: weight });
      const msg = t("ops.transport.schedules.pickupConfirmed", { name, kg: f.kg(weight) });
      showSuccess(msg);
      announce(msg);
      onDone();
    } catch (e) {
      setError(errorText(e, "ops.transport.schedules.pickupFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.transport.schedules.confirmTitle", { name })}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button className="w-full sm:w-auto" disabled={busy} onClick={submit}>
            {busy ? t("common.states.saving") : t("ops.transport.schedules.confirmPickup")}
          </Button>
        </>
      }
    >
      <p className="text-base">{t("ops.transport.schedules.confirmBody")}</p>
      <Field data-invalid={(!!error && !(Number(kg) > 0)) || undefined}>
        <FieldLabel>{t("ops.transport.schedules.weighedKg")}</FieldLabel>
        <Input type="number" inputMode="decimal" min={0} step="0.1" value={kg} aria-invalid={(!!error && !(Number(kg) > 0)) || undefined} onChange={(e) => setKg(e.target.value)} />
        <FieldDescription>{t("ops.transport.schedules.bookedKg", { kg: f.kg(booking.quantity) })}</FieldDescription>
      </Field>
      <Field>
        <FieldLabel>{t("ops.common.variety.label")}</FieldLabel>
        <OptionSelect value={variety} onValueChange={setVariety} options={VARIETIES.map((v) => ({ value: v, label: varietyLabel(v) }))} />
      </Field>
      <Field>
        <FieldLabel>{t("ops.aggregation.stockIn.grade")}</FieldLabel>
        <OptionSelect value={gradeValue} onValueChange={setGrade} options={["A", "B", "C"].map((g) => ({ value: g, label: t("ops.common.grade", { grade: g }) }))} />
      </Field>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

/** Cancel a trip that has not started; the server cancels the bookings and tells the farmers (SMS). */
function CancelTripDialog({ scheduleId, booked, onClose, onDone }: { scheduleId: string; booked: number; onClose: () => void; onDone: () => void }) {
  const t = useT();
  const errorText = useErrorText();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await transportApi.cancelSchedule(scheduleId, reason.trim() || undefined);
      const msg = booked > 0 ? t("ops.transport.schedules.cancelledNotified", { count: booked }) : t("ops.transport.schedules.cancelled");
      showSuccess(msg);
      announce(msg);
      onDone();
    } catch (e) {
      setError(errorText(e, "ops.transport.schedules.cancelFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.transport.schedules.cancelTitle")}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("ops.transport.schedules.keepTrip")}
          </Button>
          <Button variant="destructive" className="w-full sm:w-auto" disabled={busy} onClick={submit}>
            {busy ? t("common.states.saving") : t("ops.transport.schedules.cancelTrip")}
          </Button>
        </>
      }
    >
      <p className="text-base">
        {booked > 0 ? t("ops.transport.schedules.cancelBodyBooked", { count: booked }) : t("ops.transport.schedules.cancelBody")}
      </p>
      <Field>
        <FieldLabel>
          {t("ops.transport.schedules.cancelReason")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
        </FieldLabel>
        <Textarea rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        <FieldDescription>{t("ops.transport.schedules.cancelReasonHint")}</FieldDescription>
      </Field>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

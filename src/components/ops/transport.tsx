/* eslint-disable react-refresh/only-export-components -- shared ops kit: components plus their small hooks/helpers */
/**
 * Transporter job card: one trip from "accept" to "delivered" on one card.
 * Stage button is full width (56 px); the secondary action sits above it;
 * "Delivered" asks for confirmation; a job whose produce the centre has not
 * released yet says so in plain words with the centre manager's phone.
 */
import { useState } from "react";
import { IconCheck, IconCircleDashed, IconMapPin, IconTruck } from "@tabler/icons-react";
import { useAuth } from "@/contexts/AuthContext";
import { useFormat, useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { aggApi, num, personName, transportApi, type AggCenter, type TransportRequest } from "@/services/opsApi";
import { StatusChip } from "@/components/ui/status-chip";
import { Money, Quantity } from "@/components/ui/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { InlineError, OpsCard, OpsDialog, TelLink, useErrorText, useLoad, useVarietyLabel } from "@/components/ops/kit";
import { Textarea } from "@/components/ui/textarea";
import { PhotoPicker } from "@/components/ops/PhotoPicker";
import { showWarning } from "@/lib/toast";
import { transportParityApi } from "@/services/parityOpsApi";
import "@/i18n/ns/ops";

const RELEASED_ORDER = ["RELEASED", "COLLECTED", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED", "COMPLETED"];
const DELIVERY_TYPES = ["ORDER_DELIVERY", "PRODUCE_DELIVERY"];

/** Accepted delivery job whose order has not left the centre yet. */
export function waitingForCentre(r: TransportRequest): boolean {
  return r.status === "ACCEPTED" && DELIVERY_TYPES.includes(r.type) && !!r.order && !RELEASED_ORDER.includes(String(r.order.status ?? ""));
}

type CentreContact = NonNullable<TransportRequest["aggregationCenter"]> | AggCenter;

/**
 * Centre for a waiting job. The request carries its order's centre (`aggregationCenter`), so no
 * extra calls; an older API without it falls back to looking the centre up.
 */
function useCentreContact(job: TransportRequest, enabled: boolean): CentreContact | null {
  const embedded = job.aggregationCenter !== undefined;
  const data = useLoad(
    async () => {
      const centers = await aggApi.centers();
      let centreId: string | null | undefined;
      if (job.orderId) {
        try {
          centreId = (await aggApi.order(job.orderId)).aggregationCenterId;
        } catch {
          centreId = null;
        }
      }
      const place = String(job.pickupLocation ?? "").toLowerCase();
      return (
        centers.find((c) => c.id === centreId) ??
        centers.find((c) => place && [c.name, c.location, c.code].some((v) => v && place.includes(String(v).toLowerCase()))) ??
        null
      );
    },
    [job.id],
    enabled && !embedded,
  );
  if (embedded) return job.aggregationCenter ?? null;
  return data.data ?? null;
}

type Stage = "accepted" | "waiting" | "picked" | "delivered";

export function JobCard({ job, onChanged }: { job: TransportRequest; onChanged: () => void }) {
  const t = useT();
  const f = useFormat();
  const { user } = useAuth();
  const variety = useVarietyLabel();
  const errorText = useErrorText();
  const [acceptOpen, setAcceptOpen] = useState(false);
  const [deliverOpen, setDeliverOpen] = useState(false);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [proof, setProof] = useState<string[]>([]);
  const [deliverNote, setDeliverNote] = useState("");
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mine = !!user && job.providerId === user.id;
  const waiting = mine && waitingForCentre(job);
  const centre = useCentreContact(job, waiting);
  const kg = num(job.actualWeight) || num(job.estimatedWeight) || num(job.order?.quantity);
  const requester = personName(job.requester, t("ops.common.unknownPerson"));
  const what = job.order?.variety ? variety(job.order.variety) : job.cargoDescription ?? "";

  const move = async (status: string, okKey: Parameters<typeof t>[0]) => {
    setBusy(true);
    setError(null);
    try {
      await transportApi.setStatus(job.id, status);
      const msg = t(okKey, { ref: job.requestNumber ?? "" });
      showSuccess(msg);
      announce(msg);
      setDeliverOpen(false);
      onChanged();
    } catch (e) {
      setError(errorText(e, "ops.transport.jobs.moveFailed"));
    } finally {
      setBusy(false);
    }
  };
  /** Proof of delivery (photos + note) goes in a tracking update first, then the job is marked delivered. */
  const deliver = async () => {
    setBusy(true);
    setError(null);
    try {
      let proofLost = false;
      if (proof.length || deliverNote.trim()) {
        const place = job.deliveryLocation ?? job.order?.deliveryAddress ?? "";
        const { extrasSaved } = await transportParityApi.addTracking(job.id, {
          location: place || t("ops.transport.jobs.dropoff"),
          status: "DELIVERED",
          notes: deliverNote.trim() || undefined,
          photos: proof.length ? proof : undefined,
        });
        proofLost = !extrasSaved && proof.length > 0;
      }
      await transportApi.setStatus(job.id, "DELIVERED");
      const msg = t("ops.transport.jobs.delivered");
      showSuccess(msg);
      announce(msg);
      if (proofLost) showWarning(t("ops.transport.jobs.proofNotSaved"));
      setDeliverOpen(false);
      setProof([]);
      setDeliverNote("");
      onChanged();
    } catch (e) {
      setError(errorText(e, "ops.transport.jobs.moveFailed"));
    } finally {
      setBusy(false);
    }
  };
  const withdraw = async () => {
    setBusy(true);
    setError(null);
    try {
      await transportApi.withdraw(job.id);
      showSuccess(t("ops.transport.jobs.withdrawn"));
      onChanged();
    } catch (e) {
      setError(errorText(e, "ops.transport.jobs.moveFailed"));
    } finally {
      setBusy(false);
    }
  };

  const stage: Stage | null = !mine
    ? null
    : job.status === "ACCEPTED"
      ? waiting
        ? "waiting"
        : "accepted"
      : job.status === "IN_TRANSIT_PICKUP" || job.status === "IN_TRANSIT_DELIVERY"
        ? "picked"
        : job.status === "DELIVERED" || job.status === "COMPLETED"
          ? "delivered"
          : null;
  const isDelivery = DELIVERY_TYPES.includes(job.type);
  const steps: Stage[] = isDelivery ? ["accepted", "waiting", "picked", "delivered"] : ["accepted", "picked", "delivered"];
  // Index of the step that happens next (everything before it is done).
  const stageIndex = stage ? steps.indexOf(stage === "accepted" ? "picked" : stage === "picked" ? "delivered" : stage) : -1;

  return (
    <OpsCard as="article">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-lg font-bold">
            {what}
            {kg > 0 && <span className="font-semibold text-muted-foreground"> · {f.kg(kg)}</span>}
          </h3>
          <p className="text-base text-muted-foreground">
            {job.order?.orderNumber ?? job.requestNumber} · {t(`ops.transport.types.${job.type as "ORDER_DELIVERY"}`)}
          </p>
        </div>
        {waiting ? (
          <StatusChip tone="warning" label={t("ops.transport.jobs.waitingChip")} />
        ) : (
          <StatusChip kind="transportRequest" status={job.status} />
        )}
      </div>

      <ol className="flex flex-col gap-2" aria-label={t("ops.transport.jobs.route")}>
        <li className="flex items-start gap-2">
          <IconMapPin aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
          <span>
            <span className="text-sm text-muted-foreground">{t("ops.transport.jobs.pickup")}</span>
            <span className="block text-base font-semibold">{[job.pickupLocation, job.pickupCounty].filter(Boolean).join(", ")}</span>
          </span>
        </li>
        <li className="flex items-start gap-2">
          <IconTruck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
          <span>
            <span className="text-sm text-muted-foreground">{t("ops.transport.jobs.dropoff")}</span>
            <span className="block text-base font-semibold">{[job.deliveryLocation ?? job.order?.deliveryAddress, job.deliveryCounty].filter(Boolean).join(", ")}</span>
          </span>
        </li>
      </ol>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-base">
          {t("ops.transport.jobs.for")} <span className="font-semibold">{requester}</span>
        </span>
        {num(job.agreedCost) > 0 ? (
          <span className="flex items-baseline gap-2">
            <span className="text-sm text-muted-foreground">{t("ops.transport.jobs.agreedPrice")}</span>
            <Money amount={job.agreedCost} />
          </span>
        ) : mine ? (
          <span className="text-sm text-muted-foreground">{t("ops.transport.jobs.noPrice")}</span>
        ) : null}
      </div>
      {job.scheduledPickup && <p className="text-base">{t("ops.transport.jobs.pickupAt", { when: f.dateTime(job.scheduledPickup) })}</p>}
      {(job as TransportRequest & { description?: string | null }).description && (job as TransportRequest & { description?: string | null }).description !== what && (
        <p className="rounded-lg bg-muted px-3 py-2 text-base">
          <span className="font-semibold">{t("ops.transport.jobs.customerNote")}</span> {(job as TransportRequest & { description?: string | null }).description}
        </p>
      )}
      {(job as TransportRequest & { eta?: string | null }).eta && mine && stage !== "delivered" && (
        <p className="text-base">{t("ops.transport.jobs.etaShown", { when: f.dateTime((job as TransportRequest & { eta?: string | null }).eta!) })}</p>
      )}

      {stage && (
        <ol className="grid gap-1" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }} aria-label={t("ops.transport.jobs.progress")}>
          {steps.map((s, i) => {
            const done = i < stageIndex || stage === "delivered";
            const current = i === stageIndex && stage !== "delivered";
            return (
              <li key={s} className={cn("flex flex-col items-center gap-1 text-center text-sm", done ? "text-success-ink" : current ? "font-semibold text-foreground" : "text-muted-foreground")}>
                {done ? <IconCheck aria-hidden="true" className="size-5" /> : <IconCircleDashed aria-hidden="true" className="size-5" />}
                <span>
                  {t(`ops.transport.jobs.steps.${s}`)}
                  <span className="sr-only"> {done ? t("ops.common.stepDone") : current ? t("ops.common.stepNow") : t("ops.common.stepLater")}</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {waiting && (
        <div className="flex flex-col gap-2 rounded-lg bg-warning-tint p-3 text-warning-ink">
          <p className="text-base font-semibold">{t("ops.transport.jobs.waitingTitle")}</p>
          <p className="text-base">{t("ops.transport.jobs.waitingBody")}</p>
          {centre ? (
            <p className="text-base">
              {centre.location && centre.location !== centre.name
                ? t("ops.transport.jobs.waitingAt", { centre: centre.name, place: centre.location })
                : t("ops.transport.jobs.waitingAtName", { centre: centre.name })}
            </p>
          ) : null}
          {centre?.managerPhone ? (
            <TelLink phone={centre.managerPhone} label={t("ops.transport.jobs.callCentre", { name: centre.managerName ?? centre.name })} />
          ) : null}
        </div>
      )}

      {/* Shown on new jobs too when the server sends the phone, so the transporter can ask before accepting. */}
      {job.requester?.phone && (
        <TelLink phone={job.requester.phone} variant="inline" label={t("ops.transport.jobs.callRequester", { name: requester.split(/\s+/)[0] })} />
      )}

      <InlineError>{error}</InlineError>

      {!mine && job.status === "PENDING" && (
        <Button size="lg" className="w-full" onClick={() => setAcceptOpen(true)}>
          {t("ops.transport.jobs.accept")}
        </Button>
      )}
      {(stage === "accepted" || stage === "waiting" || stage === "picked") && (
        <Button variant="outline" className="w-full" disabled={busy} onClick={() => setUpdateOpen(true)}>
          {t("ops.transport.jobs.sendUpdate")}
        </Button>
      )}
      {stage === "accepted" && (
        <>
          <Button variant="outline" className="w-full" disabled={busy} onClick={withdraw}>
            {t("ops.transport.jobs.withdraw")}
          </Button>
          <Button size="lg" className="w-full" disabled={busy} onClick={() => move("IN_TRANSIT_PICKUP", "ops.transport.jobs.pickedUp")}>
            {t("ops.transport.jobs.pickedUpAction")}
          </Button>
        </>
      )}
      {stage === "waiting" && (
        <Button variant="outline" className="w-full" disabled={busy} onClick={withdraw}>
          {t("ops.transport.jobs.withdraw")}
        </Button>
      )}
      {stage === "picked" && (
        <Button size="lg" variant="success" className="w-full" disabled={busy} onClick={() => setDeliverOpen(true)}>
          {t("ops.transport.jobs.deliveredAction")}
        </Button>
      )}
      {stage === "delivered" && job.status === "DELIVERED" && (
        <>
          <p className="text-base text-muted-foreground">{t("ops.transport.jobs.closeHint")}</p>
          <Button size="lg" variant="outline" className="w-full" disabled={busy} onClick={() => setCloseOpen(true)}>
            {t("ops.transport.jobs.completeAction")}
          </Button>
        </>
      )}
      {updateOpen && <TrackingDialog job={job} onClose={() => setUpdateOpen(false)} onSent={onChanged} />}
      {closeOpen && <CloseJobDialog job={job} onClose={() => setCloseOpen(false)} onClosed={onChanged} />}

      {acceptOpen && <AcceptDialog job={job} onClose={() => setAcceptOpen(false)} onAccepted={onChanged} />}
      <OpsDialog
        open={deliverOpen}
        onOpenChange={setDeliverOpen}
        title={t("ops.transport.jobs.deliverTitle")}
        footer={
          <>
            <Button variant="outline" className="w-full sm:w-auto" onClick={() => setDeliverOpen(false)}>
              {t("ops.transport.jobs.notYet")}
            </Button>
            <Button variant="success" className="w-full sm:w-auto" disabled={busy || uploading} onClick={deliver}>
              {busy ? t("common.states.saving") : t("ops.transport.jobs.deliverConfirm")}
            </Button>
          </>
        }
      >
        <p className="text-base">
          {t("ops.transport.jobs.deliverBody", { place: job.deliveryLocation ?? job.order?.deliveryAddress ?? "", name: requester })}
        </p>
        <PhotoPicker value={proof} onChange={setProof} max={6} label={t("ops.transport.jobs.proofPhotos")} hint={t("ops.transport.jobs.proofHint")} onBusyChange={setUploading} />
        <Field>
          <FieldLabel>
            {t("ops.transport.jobs.deliverNote")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
          </FieldLabel>
          <Textarea rows={2} maxLength={1000} value={deliverNote} onChange={(e) => setDeliverNote(e.target.value)} placeholder={t("ops.transport.jobs.deliverNotePlaceholder")} />
        </Field>
        <InlineError>{error}</InlineError>
      </OpsDialog>
    </OpsCard>
  );
}

function AcceptDialog({ job, onClose, onAccepted }: { job: TransportRequest; onClose: () => void; onAccepted: () => void }) {
  const t = useT();
  const f = useFormat();
  const errorText = useErrorText();
  const [price, setPrice] = useState(num(job.estimatedCost) ? String(num(job.estimatedCost)) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    const amount = Number(price);
    if (!Number.isFinite(amount) || amount <= 0) return setError(t("ops.transport.jobs.priceRequired"));
    if (amount > 1_000_000) return setError(t("ops.transport.jobs.priceTooHigh"));
    setBusy(true);
    setError(null);
    try {
      const { priceSaved } = await transportApi.accept(job.id, Math.round(amount * 100) / 100);
      const msg = priceSaved ? t("ops.transport.jobs.accepted", { amount: f.money(amount) }) : t("ops.transport.jobs.acceptedNoPrice");
      showSuccess(msg);
      announce(msg);
      onClose();
      onAccepted();
    } catch (e) {
      setError(errorText(e, "ops.transport.jobs.acceptFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.transport.jobs.acceptTitle")}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button className="w-full sm:w-auto" disabled={busy} onClick={submit}>
            {busy ? t("common.states.saving") : t("ops.transport.jobs.acceptConfirm")}
          </Button>
        </>
      }
    >
      <p className="text-base">
        {t("ops.transport.jobs.acceptBody", {
          from: job.pickupLocation ?? "",
          to: job.deliveryLocation ?? job.order?.deliveryAddress ?? "",
        })}
      </p>
      {num(job.estimatedWeight) > 0 && (
        <p className="text-base">
          {t("ops.transport.jobs.load")} <Quantity kg={job.estimatedWeight} size="sm" />
        </p>
      )}
      <Field>
        <FieldLabel>{t("ops.transport.jobs.priceLabel")}</FieldLabel>
        <Input type="number" inputMode="numeric" min={1} step="1" value={price} onChange={(e) => setPrice(e.target.value)} />
        <FieldDescription>{t("ops.transport.jobs.priceHint")}</FieldDescription>
      </Field>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

/** "3 Dec 2026, 9:00 am" for a pickup schedule (its HH:mm is Kenya time). */
export function useScheduleWhen() {
  const t = useT();
  const f = useFormat();
  return (s: { scheduledDate: string; scheduledTime?: string | null }) => {
    const date = f.date(s.scheduledDate);
    if (!s.scheduledTime || !/^\d{2}:\d{2}$/.test(s.scheduledTime)) return date;
    const day = String(s.scheduledDate).slice(0, 10);
    return t("common.time.atTime", { date, time: f.time(`${day}T${s.scheduledTime}:00+03:00`) });
  };
}

/** "Price: KSh 5 per kg" / "Price: KSh 2,000 for the trip"; "" when the trip has no price. */
export function useSchedulePrice() {
  const t = useT();
  const f = useFormat();
  return (s: { pricePerKg?: number | string | null; fixedPrice?: number | string | null }) =>
    num(s.pricePerKg) > 0
      ? t("ops.transport.schedules.pricePerKgShown", { amount: f.money(num(s.pricePerKg)) })
      : num(s.fixedPrice) > 0
        ? t("ops.transport.schedules.priceTripShown", { amount: f.money(num(s.fixedPrice)) })
        : "";
}

/** "Where are you now?" + expected arrival + note → POST /transport/tracking (the customer is told). */
function TrackingDialog({ job, onClose, onSent }: { job: TransportRequest; onClose: () => void; onSent: () => void }) {
  const t = useT();
  const f = useFormat();
  const errorText = useErrorText();
  const history = useLoad(() => transportParityApi.tracking(job.id), [job.id]);
  const [place, setPlace] = useState("");
  const [coords, setCoords] = useState<string | null>(null);
  const [gpsState, setGpsState] = useState<"idle" | "busy" | "failed">("idle");
  const [eta, setEta] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const last = [...(history.data ?? [])].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
  const onRoad = job.status === "IN_TRANSIT_PICKUP" || job.status === "IN_TRANSIT_DELIVERY";

  const useGps = () => {
    if (!("geolocation" in navigator)) return setGpsState("failed");
    setGpsState("busy");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords(`${pos.coords.latitude.toFixed(5)},${pos.coords.longitude.toFixed(5)}`);
        setGpsState("idle");
      },
      () => setGpsState("failed"),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  };
  /** "HH:MM" today in Kenya; a time already past means tomorrow. */
  const etaIso = (hm: string) => {
    const today = new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10);
    let d = new Date(`${today}T${hm}:00+03:00`);
    if (d.getTime() < Date.now()) d = new Date(d.getTime() + 86_400_000);
    return d.toISOString();
  };
  const submit = async () => {
    const where = place.trim() || (coords ? t("ops.transport.jobs.gpsPlace") : "");
    if (!where) return setError(t("ops.transport.jobs.placeRequired"));
    setBusy(true);
    setError(null);
    try {
      const { extrasSaved } = await transportParityApi.addTracking(job.id, {
        location: where,
        coordinates: coords ?? undefined,
        status: onRoad ? "IN_TRANSIT" : "PENDING",
        notes: note.trim() || undefined,
        eta: eta ? etaIso(eta) : undefined,
      });
      const msg = t("ops.transport.jobs.updateSent");
      showSuccess(msg);
      announce(msg);
      if (eta && !extrasSaved) showWarning(t("ops.transport.jobs.etaNotSaved"));
      onClose();
      onSent();
    } catch (e) {
      setError(errorText(e, "ops.transport.jobs.updateFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.transport.jobs.updateTitle")}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button className="w-full sm:w-auto" disabled={busy || gpsState === "busy"} onClick={submit}>
            {busy ? t("common.states.saving") : t("ops.transport.jobs.sendUpdateConfirm")}
          </Button>
        </>
      }
    >
      <p className="text-base">{t("ops.transport.jobs.updateBody", { name: personName(job.requester, t("ops.common.unknownPerson")) })}</p>
      {last && (
        <p className="rounded-lg bg-muted px-3 py-2 text-base">
          {t("ops.transport.jobs.lastUpdate", { place: last.location, when: f.relativeDateTime(last.createdAt) })}
          {last.notes ? ` · ${last.notes}` : ""}
        </p>
      )}
      <Field>
        <FieldLabel>{t("ops.transport.jobs.whereNow")}</FieldLabel>
        <Input value={place} maxLength={200} onChange={(e) => setPlace(e.target.value)} placeholder={t("ops.transport.jobs.wherePlaceholder")} />
      </Field>
      <div className="flex flex-col gap-2">
        <Button type="button" variant="outline" className="w-full md:w-auto md:self-start" disabled={gpsState === "busy"} onClick={useGps}>
          <IconMapPin aria-hidden="true" />
          {gpsState === "busy" ? t("ops.transport.jobs.gpsBusy") : coords ? t("ops.transport.jobs.gpsAgain") : t("ops.transport.jobs.gpsUse")}
        </Button>
        <div role="status" className="text-sm">
          {coords && <span className="text-success-ink">{t("ops.transport.jobs.gpsAdded")}</span>}
          {gpsState === "failed" && <span className="text-destructive-ink">{t("ops.transport.jobs.gpsFailed")}</span>}
        </div>
      </div>
      <Field>
        <FieldLabel>
          {t("ops.transport.jobs.etaLabel")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
        </FieldLabel>
        <Input type="time" value={eta} onChange={(e) => setEta(e.target.value)} />
        <FieldDescription>{t("ops.transport.jobs.etaHint")}</FieldDescription>
      </Field>
      <Field>
        <FieldLabel>
          {t("ops.common.notes")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
        </FieldLabel>
        <Textarea rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("ops.transport.jobs.notePlaceholder")} />
      </Field>
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

/** Close a delivered job; optionally record that the customer paid (off-platform, M-Pesa code). */
function CloseJobDialog({ job, onClose, onClosed }: { job: TransportRequest; onClose: () => void; onClosed: () => void }) {
  const t = useT();
  const f = useFormat();
  const errorText = useErrorText();
  const [paid, setPaid] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await transportApi.setStatus(job.id, "COMPLETED");
      let msg = t("ops.transport.jobs.completed");
      if (paid) {
        const r = await transportParityApi.markPaid(job.id, code.trim().toUpperCase() || undefined).catch(() => undefined);
        if (r === null || r === undefined) showWarning(t("ops.transport.earnings.paidNotSaved"));
        else msg = t("ops.transport.jobs.completedPaid");
      }
      showSuccess(msg);
      announce(msg);
      onClose();
      onClosed();
    } catch (e) {
      setError(errorText(e, "ops.transport.jobs.moveFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("ops.transport.jobs.closeTitle")}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("ops.transport.jobs.notYet")}
          </Button>
          <Button className="w-full sm:w-auto" disabled={busy} onClick={submit}>
            {busy ? t("common.states.saving") : t("ops.transport.jobs.completeAction")}
          </Button>
        </>
      }
    >
      <p className="text-base">{t("ops.transport.jobs.closeBody")}</p>
      {num(job.agreedCost) > 0 && (
        <p className="text-base">
          {t("ops.transport.jobs.agreedPrice")}: <span className="font-semibold">{f.money(num(job.agreedCost))}</span>
        </p>
      )}
      <label className="flex min-h-12 items-center gap-3 text-base">
        <input type="checkbox" className="size-5" checked={paid} onChange={(e) => setPaid(e.target.checked)} />
        {t("ops.transport.earnings.paidCheck")}
      </label>
      {paid && (
        <Field>
          <FieldLabel>
            {t("ops.transport.earnings.code")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
          </FieldLabel>
          <Input value={code} maxLength={30} autoCapitalize="characters" onChange={(e) => setCode(e.target.value)} />
        </Field>
      )}
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

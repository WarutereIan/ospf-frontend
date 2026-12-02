import { useState } from "react";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { useT } from "@/i18n";
import { translateIn } from "@/i18n/core";
import { isApiError } from "@/lib/api-client";
import { showSuccess } from "@/lib/toast";
import { cancelOrder, rateFarmer, reportOrderProblem, type Order } from "@/services/buyerService";
import { ChoiceGroup } from "./ChoiceGroup";
import { StarPicker, errorText } from "./ui";
import "@/i18n/ns/buyer";

const SHEET_CLASS = "md:mx-auto md:max-w-lg md:rounded-xl md:bottom-4";
type Reason = "changedMind" | "tooSlow" | "foundElsewhere" | "mistake" | "other";
const REASONS: Reason[] = ["changedMind", "tooSlow", "foundElsewhere", "mistake", "other"];

/** Cancel with a reason (only before payment; the backend refuses later). */
export function CancelSheet({ order, open, onOpenChange, onDone }: { order: Order; open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  const t = useT();
  const [reason, setReason] = useState<Reason | null>(null);
  const [other, setOther] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const otherError = submitted && reason === "other" && !other.trim() ? t("buyer.cancel.otherRequired") : null;
  const reasonError = submitted && !reason ? t("buyer.cancel.reason") : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setError(null);
    if (!reason || (reason === "other" && !other.trim())) return;
    setBusy(true);
    try {
      // The reason is stored in English words for the team (the farmer's SMS is rendered by the backend).
      const text = reason === "other" ? other.trim() : translateIn("en", `buyer.cancel.reasons.${reason}`);
      await cancelOrder(order.id, text);
      showSuccess(t("buyer.cancel.done", { ref: order.orderNumber }));
      onOpenChange(false);
      onDone();
    } catch (err) {
      setError(errorText(t, err, "buyer.cancel.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t("buyer.cancel.title", { ref: order.orderNumber })} className={SHEET_CLASS}>
      <form onSubmit={submit} noValidate className="flex flex-col">
        <div className="flex flex-col gap-4 p-4">
          <p className="text-base text-muted-foreground">{t("buyer.cancel.body")}</p>
          <ChoiceGroup<Reason>
            legend={t("buyer.cancel.reason")}
            value={reason}
            onChange={setReason}
            choices={REASONS.map((r) => ({ value: r, label: t(`buyer.cancel.reasons.${r}`) }))}
          />
          {reasonError && <p className="text-sm font-semibold text-destructive">{reasonError}</p>}
          {reason === "other" && (
            <Field>
              <FieldLabel>{t("buyer.cancel.otherReason")}</FieldLabel>
              <Textarea value={other} onChange={(e) => setOther(e.target.value)} rows={2} maxLength={500} />
              {otherError && <FieldError>{otherError}</FieldError>}
            </Field>
          )}
        </div>
        <div className="sticky bottom-0 flex flex-col gap-2 border-t border-border bg-card p-4">
          <div role="alert" aria-live="assertive">
            {error && <p className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">{error}</p>}
          </div>
          <Button type="submit" variant="destructive" disabled={busy} className="w-full">
            {busy ? t("common.states.saving") : t("buyer.cancel.confirm")}
          </Button>
          <Button type="button" variant="outline" className="w-full" onClick={() => onOpenChange(false)}>
            {t("buyer.cancel.keep")}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

/** Optional rating after the order is done. */
export function RateSheet({
  order,
  farmer,
  open,
  onOpenChange,
  onDone,
}: {
  order: Order;
  farmer: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onDone: (rating: number) => void;
}) {
  const t = useT();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) {
      setError(t("buyer.rate.question"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await rateFarmer(order.farmerId, order.id, rating, comment.trim());
      showSuccess(t("buyer.rate.thanks", { farmer }));
      onOpenChange(false);
      onDone(rating);
    } catch (err) {
      if (isApiError(err) && /already rated/i.test(err.message)) {
        setError(t("buyer.rate.already"));
      } else {
        setError(errorText(t, err, "buyer.rate.failed"));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t("buyer.rate.title", { farmer })} className={SHEET_CLASS}>
      <form onSubmit={submit} noValidate className="flex flex-col">
        <div className="flex flex-col gap-4 p-4">
          <p id="rate-question" className="text-base font-semibold">
            {t("buyer.rate.question")}
          </p>
          <StarPicker value={rating} onChange={setRating} labelledBy="rate-question" />
          <Field>
            <FieldLabel>{t("buyer.rate.comment")}</FieldLabel>
            <Textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={2000} />
          </Field>
        </div>
        <div className="sticky bottom-0 flex flex-col gap-2 border-t border-border bg-card p-4">
          <div role="alert" aria-live="assertive">
            {error && <p className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">{error}</p>}
          </div>
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? t("common.states.sending") : t("buyer.rate.submit")}
          </Button>
          <Button type="button" variant="outline" className="w-full" onClick={() => onOpenChange(false)}>
            {t("buyer.rate.skip")}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

/**
 * "I collected it — all good" / "I received it" asks once more before completing the order
 * (it cannot be undone), and offers "Something is wrong", which reports a problem instead
 * (the order shows "Problem reported — we will call you").
 */
export function ConfirmReceivedSheet({
  order,
  kind,
  open,
  onOpenChange,
  onConfirm,
  onReported,
}: {
  order: Order;
  kind: "collect" | "receive";
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onConfirm: () => void;
  onReported: () => void;
}) {
  const t = useT();
  const [problem, setProblem] = useState(false);
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reasonError = submitted && !reason.trim() ? t("buyer.received.reasonRequired") : null;
  const canReport = !!(order.escrowId ?? order.escrow?.id);

  const close = (o: boolean) => {
    if (!o) {
      setProblem(false);
      setSubmitted(false);
      setError(null);
    }
    onOpenChange(o);
  };

  const report = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setError(null);
    if (!reason.trim()) return;
    setBusy(true);
    try {
      await reportOrderProblem(order, reason.trim());
      showSuccess(t("buyer.received.reported"));
      close(false);
      onReported();
    } catch (err) {
      setError(errorText(t, err, "buyer.received.reportFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={close}
      title={problem ? t("buyer.received.problemTitle") : kind === "collect" ? t("buyer.received.collectTitle") : t("buyer.received.receiveTitle")}
      className={SHEET_CLASS}
    >
      {problem ? (
        <form onSubmit={report} noValidate className="flex flex-col">
          <div className="flex flex-col gap-4 p-4">
            <p className="text-base text-muted-foreground">{t("buyer.received.problemBody")}</p>
            <Field>
              <FieldLabel>{t("buyer.received.reasonLabel")}</FieldLabel>
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} />
              {reasonError && <FieldError>{reasonError}</FieldError>}
            </Field>
          </div>
          <div className="sticky bottom-0 flex flex-col gap-2 border-t border-border bg-card p-4">
            <div role="alert" aria-live="assertive">
              {error && <p className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">{error}</p>}
            </div>
            <Button type="submit" variant="destructive" disabled={busy} className="w-full">
              {busy ? t("common.states.sending") : t("buyer.received.reportConfirm")}
            </Button>
            <Button type="button" variant="outline" className="w-full" onClick={() => setProblem(false)}>
              {t("common.actions.back")}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col">
          <p className="p-4 text-base">
            {t(kind === "collect" ? "buyer.received.collectBody" : "buyer.received.receiveBody", { ref: order.orderNumber })}
          </p>
          <div className="sticky bottom-0 flex flex-col gap-2 border-t border-border bg-card p-4">
            <Button
              variant="success"
              className="w-full"
              onClick={() => {
                close(false);
                onConfirm();
              }}
            >
              {t("buyer.received.allGood")}
            </Button>
            {canReport && (
              <Button variant="destructive-outline" className="w-full" onClick={() => setProblem(true)}>
                {t("buyer.received.somethingWrong")}
              </Button>
            )}
            <Button variant="outline" className="w-full" onClick={() => close(false)}>
              {t("common.actions.cancel")}
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

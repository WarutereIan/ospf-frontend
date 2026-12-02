/* eslint-disable react-refresh/only-export-components -- shared ops kit: components plus their small hooks/helpers */
/** Input-provider pieces: quantity with unit, order card, order dialog (stays open, next step pinned). */
import { useState } from "react";
import { useFormat, useT } from "@/i18n";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { inputApi, personName, type InputOrderRow } from "@/services/opsApi";
import { StatusChip } from "@/components/ui/status-chip";
import { Money } from "@/components/ui/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Fact, Facts, InlineError, OpsCard, OpsDialog, TelLink, useErrorText } from "@/components/ops/kit";
import { Textarea } from "@/components/ui/textarea";
import { showWarning } from "@/lib/toast";
import { inputParityApi } from "@/services/parityOpsApi";
import { useUnitLabels } from "@/lib/labels";
import "@/i18n/ns/ops";

/** "200 cuttings", "1 bag", "5 kg" — known units translated and pluralised (shared with the farmer screens). */
export function useUnitQty() {
  return useUnitLabels().qty;
}

/** Category code or label → translated label. */
export const INPUT_CATEGORIES = ["PLANTING_MATERIAL", "FERTILIZER", "SOIL_AMENDMENT", "TOOLS_EQUIPMENT", "TRAINING_MATERIALS"] as const;
export function categoryCode(value: string | null | undefined): string {
  const squashed = String(value ?? "")
    .toUpperCase()
    .replace(/&/g, "")
    .replace(/[\s-]+/g, "_")
    .replace(/_+/g, "_");
  return (INPUT_CATEGORIES as readonly string[]).includes(squashed) ? squashed : "PLANTING_MATERIAL";
}

export const OPEN_STATUSES = ["ACCEPTED", "PROCESSING", "READY_FOR_PICKUP", "IN_TRANSIT", "DELIVERED"];
const CLOSED = ["CANCELLED", "REJECTED"];

type NextStep = { status: string; labelKey: Parameters<ReturnType<typeof useT>>[0]; okKey: Parameters<ReturnType<typeof useT>>[0] };

function nextStep(o: InputOrderRow): NextStep | null {
  switch (o.status) {
    case "PENDING":
      return { status: "ACCEPTED", labelKey: "ops.inputs.orders.accept", okKey: "ops.inputs.orders.accepted" };
    // Short path (fix round): accepted orders go straight to "ready"; PROCESSING stays for older orders.
    case "ACCEPTED":
    case "PROCESSING":
      return { status: "READY_FOR_PICKUP", labelKey: "ops.inputs.orders.ready", okKey: "ops.inputs.orders.readyDone" };
    case "READY_FOR_PICKUP":
      return o.requiresTransport
        ? { status: "IN_TRANSIT", labelKey: "ops.inputs.orders.sent", okKey: "ops.inputs.orders.sentDone" }
        : { status: "DELIVERED", labelKey: "ops.inputs.orders.handedOver", okKey: "ops.inputs.orders.handedOverDone" };
    case "IN_TRANSIT":
      return { status: "DELIVERED", labelKey: "ops.inputs.orders.delivered", okKey: "ops.inputs.orders.handedOverDone" };
    case "DELIVERED":
      return { status: "COMPLETED", labelKey: "ops.inputs.orders.finish", okKey: "ops.inputs.orders.finished" };
    default:
      return null;
  }
}

/**
 * Payment chip in the provider's words ("Bado hajalipa" — the farmer has not paid yet). Unpaid is
 * only a warning once the farmer has the goods; on new orders it is normal (paid on collection).
 */
export function PaidChip({ order }: { order: InputOrderRow }) {
  const t = useT();
  if (String(order.paymentStatus ?? "").toUpperCase() === "PENDING") {
    const due = ["DELIVERED", "COMPLETED"].includes(String(order.status).toUpperCase());
    return <StatusChip tone={due ? ("warning" as const) : ("neutral" as const)} label={t("ops.common.paymentStatus.PENDING")} />;
  }
  return <StatusChip kind="inputPayment" status={order.paymentStatus} />;
}

/** Order card: farmer, item, quantity, KSh, Paid / Not paid big, one action. */
export function InputOrderCard({ order, onOpen, onAccept, onDecline, busy }: {
  order: InputOrderRow;
  onOpen: () => void;
  onAccept?: () => void;
  onDecline?: () => void;
  busy?: boolean;
}) {
  const t = useT();
  const f = useFormat();
  const qty = useUnitQty();
  return (
    <OpsCard as="article">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-lg font-bold">{personName(order.farmer, t("ops.common.unknownFarmer"))}</h3>
          <p className="text-base">
            {order.input?.name} · {qty(order.quantity, order.unit ?? order.input?.unit)}
          </p>
          <p className="text-sm text-muted-foreground">
            {order.orderNumber} · {f.relativeDateTime(order.createdAt)}
          </p>
        </div>
        <Money amount={order.totalAmount} size="lg" />
      </div>
      <div className="flex flex-wrap gap-2">
        <PaidChip order={order} />
        {order.status !== "PENDING" && <StatusChip kind="inputOrder" status={order.status} />}
      </div>
      {onAccept ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button size="lg" className="w-full sm:flex-1" disabled={busy} onClick={onAccept}>
            {t("ops.inputs.orders.accept")}
          </Button>
          <Button variant="destructive-outline" className="w-full sm:w-auto" disabled={busy} onClick={onDecline}>
            {t("ops.inputs.orders.decline")}
          </Button>
          <Button variant="ghost" className="w-full sm:w-auto" onClick={onOpen}>
            {t("ops.inputs.orders.details")}
          </Button>
        </div>
      ) : (
        <Button variant="outline" className="w-full sm:w-auto sm:self-start" onClick={onOpen}>
          {nextStep(order) ? t(nextStep(order)!.labelKey) : t("ops.inputs.orders.details")}
        </Button>
      )}
    </OpsCard>
  );
}

/** Order dialog: details + the next step and "Mark paid" pinned at the bottom; stays open after each step. */
export function InputOrderDialog({ order, onClose, onChanged }: { order: InputOrderRow; onClose: () => void; onChanged: (o: InputOrderRow) => void }) {
  const t = useT();
  const f = useFormat();
  const qty = useUnitQty();
  const errorText = useErrorText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // "pay" = mark paid only; "finish" = collected/delivered and paid in one step (short path).
  const [payMode, setPayMode] = useState<"pay" | "finish" | null>(null);
  const payOpen = payMode !== null;
  const setPayOpen = (open: boolean) => setPayMode(open ? "pay" : null);
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");
  const [declineOpen, setDeclineOpen] = useState(false);
  const unpaid = order.paymentStatus === "PENDING";
  // Ready (farmer collects) or on the way: one step finishes the order, with the payment.
  const canFinish = (order.status === "READY_FOR_PICKUP" && !order.requiresTransport) || order.status === "IN_TRANSIT";
  const step = canFinish && !unpaid ? { status: "COMPLETED", labelKey: order.status === "IN_TRANSIT" ? "ops.inputs.orders.deliveredDone" : "ops.inputs.orders.collectedDone", okKey: "ops.inputs.orders.finished" } as NextStep : nextStep(order);
  const canPay = unpaid && !CLOSED.includes(order.status) && !canFinish;

  const run = async (body: { status?: string; paymentStatus?: "PAID"; transactionReference?: string }, okText: string) => {
    setBusy(true);
    setError(null);
    try {
      const providerNotes = body.status && note.trim() ? note.trim() : undefined;
      let updated: InputOrderRow;
      let codeSaved = true;
      let noteSaved = true;
      if (providerNotes) {
        ({ order: updated, noteSaved } = await inputParityApi.updateWithNote(order.id, { ...body, providerNotes }));
      } else {
        ({ order: updated, codeSaved } = await inputApi.update(order.id, body));
      }
      const msg = body.transactionReference && !codeSaved ? `${okText} ${t("ops.inputs.orders.codeNotSaved")}` : okText;
      showSuccess(msg);
      announce(msg);
      if (!noteSaved) showWarning(t("ops.inputs.orders.noteNotSaved"));
      setPayMode(null);
      setDeclineOpen(false);
      setCode("");
      setNote("");
      onChanged({ ...order, ...updated, farmer: updated.farmer ?? order.farmer, input: updated.input ?? order.input });
    } catch (e) {
      setError(errorText(e, "ops.inputs.orders.updateFailed"));
    } finally {
      setBusy(false);
    }
  };

  const markPaid = () => {
    const c = code.trim().toUpperCase();
    if (c && !/^[A-Z0-9-]{4,40}$/.test(c)) return setError(t("ops.inputs.orders.codeInvalid"));
    if (payMode === "finish") {
      void run({ status: "COMPLETED", paymentStatus: "PAID", ...(c ? { transactionReference: c } : {}) }, t("ops.inputs.orders.finishedPaid", { amount: f.money(order.totalAmount) }));
      return;
    }
    void run({ paymentStatus: "PAID", ...(c ? { transactionReference: c } : {}) }, t("ops.inputs.orders.paidDone", { amount: f.money(order.totalAmount) }));
  };

  return (
    <OpsDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={order.orderNumber}
      footer={
        payOpen ? (
          <>
            <Button variant="outline" className="w-full sm:w-auto" onClick={() => setPayOpen(false)}>
              {t("common.actions.back")}
            </Button>
            <Button variant="success" className="w-full sm:w-auto" disabled={busy} onClick={markPaid}>
              {busy
                ? t("common.states.saving")
                : payMode === "finish"
                  ? t("ops.inputs.orders.finishPaidConfirm", { amount: f.money(order.totalAmount) })
                  : t("ops.inputs.orders.markPaidConfirm", { amount: f.money(order.totalAmount) })}
            </Button>
          </>
        ) : declineOpen ? (
          <>
            <Button variant="outline" className="w-full sm:w-auto" onClick={() => setDeclineOpen(false)}>
              {t("common.actions.back")}
            </Button>
            <Button variant="destructive" className="w-full sm:w-auto" disabled={busy} onClick={() => run({ status: order.status === "PENDING" ? "REJECTED" : "CANCELLED" }, t("ops.inputs.orders.declined"))}>
              {t("ops.inputs.orders.declineConfirm")}
            </Button>
          </>
        ) : canFinish && unpaid ? (
          <>
            <Button variant="outline" className="w-full sm:w-auto" disabled={busy} onClick={() => run({ status: "DELIVERED" }, t("ops.inputs.orders.handedOverDone"))}>
              {order.status === "IN_TRANSIT" ? t("ops.inputs.orders.deliveredNotPaid") : t("ops.inputs.orders.collectedNotPaid")}
            </Button>
            <Button size="lg" variant="success" className="w-full sm:w-auto" disabled={busy} onClick={() => setPayMode("finish")}>
              {order.status === "IN_TRANSIT" ? t("ops.inputs.orders.deliveredAndPaid") : t("ops.inputs.orders.collectedAndPaid")}
            </Button>
          </>
        ) : step || canPay ? (
          <>
            {canPay && (
              <Button variant="outline" className="w-full sm:w-auto" disabled={busy} onClick={() => setPayOpen(true)}>
                {t("ops.inputs.orders.markPaid")}
              </Button>
            )}
            {step && (
              <Button size="lg" className="w-full sm:w-auto" disabled={busy} onClick={() => run({ status: step.status }, t(step.okKey))}>
                {busy ? t("common.states.saving") : t(step.labelKey)}
              </Button>
            )}
          </>
        ) : undefined
      }
    >
      <div className="flex flex-wrap gap-2">
        <PaidChip order={order} />
        <StatusChip kind="inputOrder" status={order.status} />
      </div>
      <Facts>
        <Fact label={t("ops.common.farmer")}>{personName(order.farmer, t("ops.common.unknownFarmer"))}</Fact>
        <Fact label={t("ops.inputs.orders.item")}>{order.input?.name}</Fact>
        <Fact label={t("ops.common.quantity")}>{qty(order.quantity, order.unit ?? order.input?.unit)}</Fact>
        <Fact label={t("ops.common.total")}>
          <Money amount={order.totalAmount} size="lg" />
        </Fact>
        <Fact label={t("ops.common.placed")}>{f.dateTime(order.createdAt)}</Fact>
        <Fact label={t("ops.inputs.orders.howGet")}>{order.requiresTransport ? t("ops.inputs.orders.weDeliver") : t("ops.inputs.orders.farmerCollects")}</Fact>
        {order.paymentStatus === "PAID" && (
          <Fact label={t("ops.common.payment")}>
            {order.paidAt ? t("ops.inputs.orders.paidOnDate", { date: f.date(order.paidAt) }) : t("ops.inputs.orders.paid")}
            {order.paymentReference ? ` · ${order.paymentReference}` : ""}
          </Fact>
        )}
      </Facts>
      {order.notes && (
        <p className="rounded-lg bg-muted px-3 py-2 text-base">
          <span className="font-semibold">{t("ops.inputs.orders.farmerNote")}</span> {order.notes}
        </p>
      )}
      {(order as InputOrderRow & { providerNotes?: string | null }).providerNotes && (
        <p className="rounded-lg bg-info-tint px-3 py-2 text-base text-info-ink">
          <span className="font-semibold">{t("ops.inputs.orders.yourNote")}</span> {(order as InputOrderRow & { providerNotes?: string | null }).providerNotes}
        </p>
      )}
      {payMode === "finish" && <p className="text-base font-semibold">{t("ops.inputs.orders.finishBody", { amount: f.money(order.totalAmount) })}</p>}
      <TelLink phone={order.farmer?.phone} className="w-full sm:w-auto sm:self-start" />
      {payOpen && (
        <Field>
          <FieldLabel>
            {t("ops.inputs.orders.mpesaCode")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
          </FieldLabel>
          <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} autoCapitalize="characters" placeholder="QK12ABC345" />
          <FieldDescription>{t("ops.inputs.orders.mpesaHint")}</FieldDescription>
        </Field>
      )}
      {declineOpen && <p className="text-base font-semibold">{t("ops.inputs.orders.declineBody")}</p>}
      {!payOpen && !declineOpen && (step || canFinish) && (
        <Field>
          <FieldLabel>
            {t("ops.inputs.orders.noteLabel")} <span className="font-normal text-muted-foreground">({t("common.form.optional")})</span>
          </FieldLabel>
          <Textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("ops.inputs.orders.notePlaceholder")} />
          <FieldDescription>{t("ops.inputs.orders.noteHint")}</FieldDescription>
        </Field>
      )}
      {!payOpen && !declineOpen && ["PENDING", "ACCEPTED"].includes(order.status) && (
        <Button variant="destructive-outline" className="w-full sm:w-auto sm:self-start" onClick={() => setDeclineOpen(true)}>
          {order.status === "PENDING" ? t("ops.inputs.orders.decline") : t("ops.inputs.orders.cancel")}
        </Button>
      )}
      <InlineError>{error}</InlineError>
    </OpsDialog>
  );
}

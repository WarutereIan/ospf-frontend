import { useState } from "react";
import { IconCopy, IconPhone } from "@tabler/icons-react";
import { Sheet } from "@/components/ui/sheet";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Money } from "@/components/ui/money";
import { useFormat, useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { telHref } from "@/lib/config";
import { nairobiToday } from "@/lib/format";
import { isApiError } from "@/lib/api-client";
import { announce } from "@/lib/announce";
import { showSuccess } from "@/lib/toast";
import { declarePayment, personName, type Order } from "@/services/buyerService";
import { ChoiceGroup } from "./ChoiceGroup";
import { DateWords, errorText } from "./ui";
import { focusFirstError } from "@/lib/focus-first-error";
import { serverErrorCode } from "@/lib/server-errors";
import { displayPhone, firstName } from "./stage";
import "@/i18n/ns/buyer";

type Method = "MPESA" | "BANK_TRANSFER" | "CASH";

/**
 * Pay sheet (only after the farmer accepted): who to pay and the M-Pesa number
 * with copy, then how you paid (M-Pesa, bank or cash), the code, date and note.
 * The confirmation is the button itself ("I sent KSh 900 to John") — no separate
 * tick box that could leave "Send" looking dead (audit round 3). On a failed
 * send the first error is scrolled into view and focused.
 */
export function PaySheet({ order, open, onOpenChange, onPaid }: { order: Order; open: boolean; onOpenChange: (o: boolean) => void; onPaid: () => void }) {
  const t = useT();
  const farmer = firstName(order.payTo?.name || personName(order.farmer)) || t("buyer.stage.theFarmer");
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t("buyer.pay.title", { farmer })} className="md:mx-auto md:max-w-lg md:rounded-xl md:bottom-4">
      <PayForm order={order} onPaid={onPaid} />
    </Sheet>
  );
}

function PayForm({ order, onPaid }: { order: Order; onPaid: () => void }) {
  const t = useT();
  const f = useFormat();
  const payName = order.payTo?.name || personName(order.farmer) || t("buyer.stage.theFarmer");
  const farmer = firstName(payName) || payName;
  const number = order.payTo?.mpesaNumber ?? null;
  const farmerPhone = order.farmer?.phone ?? null;
  const today = nairobiToday();

  const [method, setMethod] = useState<Method>("MPESA");
  const [code, setCode] = useState("");
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [cashUnavailable, setCashUnavailable] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [codeServerError, setCodeServerError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const cleanCode = code.trim().toUpperCase();
  const cash = method === "CASH";
  const noteMissing = cash && note.trim().length < 3;
  const codeError =
    codeServerError ??
    (!cleanCode
      ? submitted && !cash
        ? t("buyer.pay.codeRequired")
        : null
      : method === "MPESA" && !/^[A-Z0-9]{6,20}$/.test(cleanCode)
        ? submitted
          ? t("buyer.pay.codeInvalid")
          : null
        : null);
  const noteFieldError = noteError ?? (submitted && noteMissing ? t("buyer.a3.pay.cashNoteRequired") : null);

  const copy = async () => {
    if (!number) return;
    try {
      await navigator.clipboard.writeText(number.replace(/\s+/g, ""));
      setCopied(true);
      announce(t("buyer.pay.copied"));
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      /* clipboard blocked: the number is on screen to type */
    }
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setSubmitted(true);
    setFormError(null);
    setCodeServerError(null);
    setNoteError(null);
    const codeOk = cash ? !cleanCode || cleanCode.length >= 3 : !!cleanCode && (method !== "MPESA" || /^[A-Z0-9]{6,20}$/.test(cleanCode)) && cleanCode.length >= 3;
    if (!codeOk || noteMissing) {
      announce(!codeOk ? t("buyer.pay.codeRequired") : t("buyer.a3.pay.cashNoteRequired"), "assertive");
      focusFirstError(form);
      return;
    }
    setBusy(true);
    try {
      await declarePayment(order.id, {
        method,
        transactionReference: cleanCode || undefined,
        amount: order.totalAmount,
        paymentDate: new Date(`${date || today}T12:00:00+03:00`).toISOString(),
        paymentDetails: note.trim() || undefined,
      });
      showSuccess(t("buyer.pay.sent", { farmer }));
      onPaid();
    } catch (err) {
      const msg = isApiError(err) ? err.message : "";
      const code = serverErrorCode(err);
      if (code === "PAYMENT_REFERENCE_USED" || (isApiError(err) && (err.status === 409 || /already (been )?used|duplicate|already exists/i.test(msg)))) {
        setCodeServerError(t("buyer.pay.duplicate"));
      } else if (code === "PAYMENT_NOTE_REQUIRED") {
        setNoteError(t("buyer.a3.pay.cashNoteRequired"));
      } else if (code === "PAYMENT_REFERENCE_REQUIRED") {
        setCodeServerError(t("buyer.pay.codeRequired"));
      } else if (cash && isApiError(err) && err.status === 400 && /method/i.test(msg)) {
        // Older backend without cash: say so and offer the other ways.
        setCashUnavailable(true);
        setMethod("MPESA");
        setFormError(t("buyer.a3.pay.cashUnavailable"));
      } else if (code === "PAYMENT_AMOUNT_MISMATCH" || /amount/i.test(msg)) {
        setFormError(t("buyer.pay.amountMismatch"));
      } else if (/accept/i.test(msg)) {
        setFormError(t("buyer.pay.notAccepted"));
      } else {
        setFormError(errorText(t, err, "buyer.pay.failed"));
      }
      focusFirstError(form, "[data-slot=field-error], [data-first-error]");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col">
      <div className="flex flex-col gap-5 p-4">
        <section className="flex flex-col gap-3 rounded-lg bg-muted p-3" aria-label={t("buyer.pay.payTo", { name: payName })}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-base text-muted-foreground">{t("buyer.pay.amount")}</span>
            <Money amount={order.totalAmount} size="xl" />
          </div>
          {number ? (
            <>
              <p className="text-base font-semibold">{t("buyer.pay.payTo", { name: payName })}</p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p>
                  <span className="sr-only">{t("buyer.pay.mpesaNumber")}: </span>
                  <span className="text-2xl font-bold tabular-nums">{displayPhone(number)}</span>
                </p>
                <Button type="button" variant="outline" onClick={copy}>
                  <IconCopy aria-hidden="true" />
                  {copied ? t("buyer.pay.copied") : t("buyer.pay.copy")}
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="text-base">{t("buyer.pay.noNumber", { farmer })}</p>
              {farmerPhone && (
                <a href={telHref(farmerPhone)} className={cn(buttonVariants({ variant: "outline" }), "w-full sm:w-auto")}>
                  <IconPhone aria-hidden="true" />
                  {t("buyer.pay.callFarmer", { farmer })} · {displayPhone(farmerPhone)}
                </a>
              )}
            </>
          )}
        </section>

        <ChoiceGroup<Method>
          legend={t("buyer.pay.method")}
          value={method}
          onChange={(m) => {
            setMethod(m);
            setCodeServerError(null);
          }}
          columns={2}
          choices={[
            { value: "MPESA", label: t("buyer.pay.methods.MPESA") },
            { value: "BANK_TRANSFER", label: t("buyer.pay.methods.BANK_TRANSFER") },
            ...(cashUnavailable ? [] : [{ value: "CASH" as const, label: t("buyer.a3.pay.cash") }]),
          ]}
        />

        <Field>
          <FieldLabel>{method === "MPESA" ? t("buyer.pay.mpesaCode") : cash ? t("buyer.a3.pay.cashRef") : t("buyer.pay.bankRef")}</FieldLabel>
          <Input
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase());
              setCodeServerError(null);
            }}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            maxLength={64}
            className="text-lg font-semibold tracking-wide uppercase"
          />
          {codeError ? (
            <FieldError>{codeError}</FieldError>
          ) : (
            <FieldDescription>{method === "MPESA" ? t("buyer.pay.mpesaCodeHint") : cash ? t("buyer.a3.pay.cashRefHint") : t("buyer.pay.bankRefHint")}</FieldDescription>
          )}
        </Field>

        <Field>
          <FieldLabel>{t("buyer.pay.date")}</FieldLabel>
          <Input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
          <DateWords value={date} />
        </Field>

        <Field>
          <FieldLabel>{cash ? t("buyer.a3.pay.cashNote") : t("buyer.pay.note")}</FieldLabel>
          <Textarea
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              setNoteError(null);
            }}
            rows={2}
            maxLength={1000}
          />
          {noteFieldError ? <FieldError>{noteFieldError}</FieldError> : cash ? <FieldDescription>{t("buyer.a3.pay.cashNoteHint")}</FieldDescription> : null}
        </Field>
        <p className="text-base text-muted-foreground">{t("buyer.a3.pay.buttonMeans")}</p>
      </div>
      <div className="sticky bottom-0 flex flex-col gap-3 border-t border-border bg-card p-4">
        <div role="alert" aria-live="assertive">
          {formError && (
            <p data-first-error tabIndex={-1} className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">
              {formError}
            </p>
          )}
        </div>
        <Button type="submit" size="lg" disabled={busy} className="h-auto min-h-12 w-full py-2 whitespace-normal">
          {busy ? t("buyer.pay.sending") : t("buyer.pay.confirm", { amount: f.money(order.totalAmount), name: payName })}
        </Button>
      </div>
    </form>
  );
}

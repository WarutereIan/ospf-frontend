import { useState, type ReactNode } from "react";
import { IconCheck, IconLoader2 } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { useFormat, useT } from "@/i18n";
import { showError, showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { confirmPaymentReceived, reportNotReceived } from "@/services/farmerService";
import { actionError, markFarmerActionDone } from "./farmer-utils";
import "@/i18n/ns/farmer";

export interface PaymentClaimInfo {
  orderId: string;
  buyerName: string;
  amount: number;
  method?: string | null;
  code?: string | null;
}

/**
 * The money moment: "Yes, I received KSh X" (opens the confirm sheet) and
 * "I have not received it" (raises a dispute on the order's escrow record).
 * Returns the two openers and the sheets to render once.
 */
export function usePaymentClaim(info: PaymentClaimInfo, resolveEscrowId: () => Promise<string | null>, onDone: () => void) {
  const t = useT();
  const f = useFormat();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [notOpen, setNotOpen] = useState(false);
  const [notes, setNotes] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const amount = f.money(info.amount);
  const name = info.buyerName || t("farmer.common.someone");

  const confirm = async () => {
    setBusy(true);
    try {
      await confirmPaymentReceived(info.orderId, notes);
      setConfirmOpen(false);
      setNotes("");
      showSuccess(t("farmer.payment.confirmed"));
      announce(t("farmer.payment.confirmed"));
      markFarmerActionDone();
      onDone();
    } catch (e) {
      showError(actionError(t, e, "farmer.payment.confirmFailed"));
    } finally {
      setBusy(false);
    }
  };

  const report = async () => {
    setBusy(true);
    try {
      const escrowId = await resolveEscrowId();
      if (!escrowId) {
        showError(t("farmer.payment.notUnavailable"));
        return;
      }
      await reportNotReceived(escrowId, details.trim() || t("farmer.payment.notDefaultReason"));
      setNotOpen(false);
      setDetails("");
      showSuccess(t("farmer.payment.notSent"));
      announce(t("farmer.payment.notSent"));
      onDone();
    } catch (e) {
      showError(actionError(t, e, "farmer.payment.notFailed"));
    } finally {
      setBusy(false);
    }
  };

  const sheets: ReactNode = (
    <>
      <Sheet open={confirmOpen} onOpenChange={(o) => !busy && setConfirmOpen(o)} title={t("farmer.payment.confirmTitle", { amount })}>
        <div className="flex flex-col gap-4 p-4">
          <p className="text-base">
            {info.code
              ? t("farmer.payment.confirmBody", { amount, code: info.code })
              : t("farmer.payment.confirmBodyNoCode", { amount, name })}
          </p>
          {info.code && (
            <p className="rounded-lg bg-muted px-4 py-3 text-center">
              <span className="block text-sm text-muted-foreground">{t("farmer.common.mpesaCode")}</span>
              <span className="text-2xl font-bold tracking-wider tabular-nums">{info.code}</span>
            </p>
          )}
          <Field>
            <FieldLabel>{t("farmer.payment.confirmNotesLabel")}</FieldLabel>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={500} />
            <FieldDescription>{t("farmer.payment.confirmNotesHint")}</FieldDescription>
          </Field>
          <Button variant="success" size="lg" className="w-full" onClick={confirm} disabled={busy}>
            {busy ? <IconLoader2 aria-hidden="true" className="animate-spin" /> : <IconCheck aria-hidden="true" />}
            {t("farmer.payment.confirmButton", { amount })}
          </Button>
          <Button variant="outline" className="w-full" onClick={() => setConfirmOpen(false)} disabled={busy}>
            {t("common.actions.cancel")}
          </Button>
        </div>
      </Sheet>
      <Sheet open={notOpen} onOpenChange={(o) => !busy && setNotOpen(o)} title={t("farmer.payment.notTitle")}>
        <div className="flex flex-col gap-4 p-4">
          <p className="text-base">{t("farmer.payment.notBody")}</p>
          <Field>
            <FieldLabel>{t("farmer.payment.notDetailsLabel")}</FieldLabel>
            <Textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={2} maxLength={500} />
            <FieldDescription>{t("farmer.payment.notDetailsHint")}</FieldDescription>
          </Field>
          <Button variant="destructive" size="lg" className="w-full" onClick={report} disabled={busy}>
            {busy && <IconLoader2 aria-hidden="true" className="animate-spin" />}
            {t("farmer.payment.notButton")}
          </Button>
          <Button variant="outline" className="w-full" onClick={() => setNotOpen(false)} disabled={busy}>
            {t("common.actions.cancel")}
          </Button>
        </div>
      </Sheet>
    </>
  );

  return {
    amountText: amount,
    openConfirm: () => setConfirmOpen(true),
    openNotReceived: () => setNotOpen(true),
    sheets,
  };
}

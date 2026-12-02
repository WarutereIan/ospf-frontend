import { IconCash, IconCheck } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { useFormat, useT } from "@/i18n";
import { usePaymentClaim, type PaymentClaimInfo } from "./usePaymentClaim";
import "@/i18n/ns/farmer";

/** "Sarah says they paid KSh 385, M-Pesa code TKL4ABC123. Check your M-Pesa." */
export function PaymentClaimText({ info }: { info: PaymentClaimInfo }) {
  const t = useT();
  const f = useFormat();
  const method = info.method ? t.dynamic(`farmer.common.methods.${info.method.toUpperCase()}`, undefined, "") : "";
  return (
    <div className="flex flex-wrap items-start gap-3">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-warning-tint">
        <IconCash aria-hidden="true" className="size-6 text-warning" />
      </span>
      <div className="min-w-[min(10rem,100%)] flex-1 break-words">
        <p className="text-lg leading-snug font-bold">
          {t("farmer.payment.claimTitle", { name: info.buyerName || t("farmer.common.someone"), amount: f.money(info.amount) })}
        </p>
        {info.code ? (
          <p className="mt-1 text-base">
            {t("farmer.common.mpesaCode")}:{" "}
            <span className="font-bold tracking-wide tabular-nums wrap-anywhere">{info.code}</span>
          </p>
        ) : (
          <p className="mt-1 text-base text-muted-foreground">{t("farmer.common.noCode")}</p>
        )}
        {method && info.method?.toUpperCase() !== "MPESA" && <p className="text-base">{t("farmer.payment.claimMethod", { method })}</p>}
        <p className="mt-1 text-base text-muted-foreground">{t("farmer.payment.claimCheck")}</p>
      </div>
    </div>
  );
}

/** Home / detail card: the buyer's claim with the two answers stacked. */
export function PaymentClaimCard({
  info,
  resolveEscrowId,
  onDone,
  showButtons = true,
}: {
  info: PaymentClaimInfo;
  resolveEscrowId: () => Promise<string | null>;
  onDone: () => void;
  showButtons?: boolean;
}) {
  const t = useT();
  const claim = usePaymentClaim(info, resolveEscrowId, onDone);
  return (
    <div className="flex flex-col gap-4 rounded-xl border-2 border-warning bg-card p-4">
      <PaymentClaimText info={info} />
      {showButtons && (
        <div className="flex flex-col gap-2">
          <Button variant="success" size="lg" className="h-auto min-h-14 w-full py-2 whitespace-normal" onClick={claim.openConfirm}>
            <IconCheck aria-hidden="true" />
            {t("farmer.payment.yesReceived", { amount: claim.amountText })}
          </Button>
          <Button variant="outline" className="w-full" onClick={claim.openNotReceived}>
            {t("farmer.payment.notReceived")}
          </Button>
        </div>
      )}
      {claim.sheets}
    </div>
  );
}

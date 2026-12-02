/* eslint-disable react-refresh/only-export-components -- outreach kit: components plus small helpers */
/**
 * Pieces shared by the officer's "Send advice" and the staff/admin "Messages
 * to users" screens: the live reach box, the SMS letter counter and the
 * "Send to N people by SMS?" confirmation for large audiences.
 */
import type { ReactNode } from "react";
import { useT } from "@/i18n";
import { Button } from "@/components/ui/button";
import { OpsDialog } from "@/components/ops/kit";
import type { AdvisoryReach } from "@/services/opsApi";
import "@/i18n/ns/ops";

export const SMS_LIMIT = 160;
/** Characters per part once a message is split into several SMS. */
const SMS_PART = 153;

/** Number of SMS a message is sent as (0 for an empty message). */
export function smsParts(text: string): number {
  if (!text) return 0;
  return text.length <= SMS_LIMIT ? 1 : Math.ceil(text.length / SMS_PART);
}

/** "42 of 160 letters (one SMS)." / "230 letters: sent as 2 SMS." */
export function SmsCounter({ text }: { text: string }) {
  const t = useT();
  const parts = smsParts(text);
  return (
    <span className="tabular-nums">
      {parts > 1 ? t("ops.officer.advisory.smsLong", { count: text.length, sms: parts }) : t("ops.officer.advisory.smsCount", { count: text.length, limit: SMS_LIMIT })}
    </span>
  );
}

/**
 * Live "Will reach N …" box. `reach`: undefined = choose an audience first,
 * null = this server cannot count before sending.
 */
export function ReachBox({
  ready,
  loading,
  reach,
  people,
}: {
  ready: boolean;
  loading: boolean;
  reach: AdvisoryReach | null | undefined;
  /** Count the audience as farmers (officer advice) or as people (staff messages). */
  people: "farmers" | "people";
}) {
  const t = useT();
  let body: ReactNode = null;
  if (!ready) body = <p className="text-base text-muted-foreground">{t("ops.officer.advisory.chooseFirst")}</p>;
  else if (loading) body = <p className="text-base text-muted-foreground">{t("ops.officer.advisory.counting")}</p>;
  else if (reach === null) body = <p className="text-base text-muted-foreground">{t("ops.officer.advisory.noPreview")}</p>;
  else if (reach && reach.total === 0) body = <p className="text-base font-semibold text-destructive-ink">{t("ops.officer.advisory.reachNone")}</p>;
  else if (reach)
    body = (
      <p className="text-lg font-bold">
        {people === "farmers"
          ? t("ops.officer.advisory.reach", { count: reach.total, sms: reach.sms, app: reach.app })
          : t("ops.staff.messages.reach", { count: reach.total, sms: reach.sms, app: reach.app })}
      </p>
    );
  return (
    <div aria-live="polite" className="rounded-lg border border-border p-3">
      {body}
    </div>
  );
}

/** Confirmation before a message goes to more than one ward. */
export function ConfirmSendDialog({
  open,
  title,
  body,
  busy,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  body: ReactNode;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const t = useT();
  return (
    <OpsDialog
      open={open}
      onOpenChange={(o) => !o && !busy && onCancel()}
      title={title}
      footer={
        <>
          <Button variant="outline" className="w-full sm:w-auto" disabled={busy} onClick={onCancel}>
            {t("ops.officer.advisory.checkAgain")}
          </Button>
          <Button className="w-full sm:w-auto" disabled={busy} onClick={onConfirm}>
            {busy ? t("common.states.sending") : t("ops.officer.advisory.yesSend")}
          </Button>
        </>
      }
    >
      {body}
    </OpsDialog>
  );
}

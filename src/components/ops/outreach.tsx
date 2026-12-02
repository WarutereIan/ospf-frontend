/* eslint-disable react-refresh/only-export-components -- outreach kit: components plus small helpers */
/**
 * Pieces shared by the officer's "Send advice" and the staff/admin "Messages
 * to users" screens: the live reach box, the SMS letter counter, the
 * "Send to N people by SMS?" confirmation (both language versions) for
 * audiences above 20 people, and "Send a test to my phone".
 */
import { useState, type ReactNode } from "react";
import { useFormat, useT } from "@/i18n";
import { apiPost, ApiError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { OpsDialog } from "@/components/ops/kit";
import { isNotSupported, type AdvisoryReach } from "@/services/opsApi";
import "@/i18n/ns/ops";

/** Server preview of an audience (AUDIT3_CONTRACT §8). */
export type ReachPreview = AdvisoryReach & { needsConfirmation?: boolean; largeAudienceThreshold?: number; targetRoles?: string[] };

/** Above this many recipients the sender checks the message (and the server asks for `confirmLargeAudience`). */
export const LARGE_AUDIENCE = 20;

/** True when the audience is large enough to ask "Send to N people by SMS?" first. */
export function isLargeAudience(reach: ReachPreview | null | undefined): boolean {
  if (!reach) return false;
  return reach.needsConfirmation === true || reach.total > (reach.largeAudienceThreshold ?? LARGE_AUDIENCE);
}

/** The server refused because the audience is large and was not confirmed (send again after the person checks). */
export function isConfirmLargeAudience(error: unknown): boolean {
  return error instanceof ApiError && error.code === "CONFIRM_LARGE_AUDIENCE";
}

interface MessageText {
  title: string;
  content: string;
}

/** Body of the confirmation: who, how many, and both language versions exactly as they will be sent. */
export function ConfirmMessageBody({ who, reachText, en, sw }: { who: string; reachText: string | null; en: MessageText; sw: MessageText | null }) {
  const t = useT();
  return (
    <>
      <p className="text-base">{who}</p>
      {reachText && <p className="text-lg font-bold">{reachText}</p>}
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold text-muted-foreground">{t("ops.desk3.outreach.versionEn")}</p>
        <p className="rounded-lg bg-muted p-3 text-base">
          <strong className="block">{en.title}</strong>
          {en.content}
        </p>
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold text-muted-foreground">{t("ops.desk3.outreach.versionSw")}</p>
        {sw ? (
          <p lang="sw" className="rounded-lg bg-muted p-3 text-base">
            <strong className="block">{sw.title}</strong>
            {sw.content}
          </p>
        ) : (
          <p className="rounded-lg border border-dashed border-border p-3 text-base">{t("ops.desk3.outreach.noSwVersion")}</p>
        )}
      </div>
      <p className="text-base">{t("ops.desk3.outreach.checkOnce")}</p>
    </>
  );
}

type TestState = { kind: "ok" | "error" | "info"; text: string } | null;

/**
 * "Send a test to my phone" (POST /analytics/advisories/test): only the sender
 * gets it, by SMS and in the app, in English or in the Kiswahili version.
 */
export function TestSend({ en, sw }: { en: MessageText; sw: MessageText | null }) {
  const t = useT();
  const [busy, setBusy] = useState<"en" | "sw" | null>(null);
  const [state, setState] = useState<TestState>(null);
  const [supported, setSupported] = useState(true);
  if (!supported) return <p className="text-sm text-muted-foreground">{t("ops.desk3.outreach.testNotAvailable")}</p>;

  const send = async (lang: "en" | "sw") => {
    const title = en.title.trim();
    const content = en.content.trim();
    if (title.length < 3 || content.length < 10 || (lang === "sw" && !sw)) {
      setState({ kind: "info", text: t("ops.desk3.outreach.testNeedsText") });
      return;
    }
    setBusy(lang);
    setState(null);
    try {
      const r = await apiPost<{ sent?: boolean; sms?: boolean; app?: boolean }>(
        "/analytics/advisories/test",
        { title, content, ...(sw ? { titleSw: sw.title.trim(), contentSw: sw.content.trim() } : {}), lang },
        { showErrorToast: false },
      );
      const key = r?.sms && r?.app !== false ? "testSentSmsApp" : r?.sms ? "testSentSms" : "testSentApp";
      setState({ kind: "ok", text: t(`ops.desk3.outreach.${key}`) });
    } catch (e) {
      if (isNotSupported(e) || (e instanceof ApiError && e.status === 404)) {
        setSupported(false);
        return;
      }
      const limited = e instanceof ApiError && (e.status === 429 || e.code === "TEST_MESSAGE_RATE_LIMIT");
      setState({ kind: "error", text: t(limited ? "ops.desk3.outreach.testLimit" : "ops.desk3.outreach.testFailed") });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
      <p className="text-sm text-muted-foreground">{t("ops.desk3.outreach.testHelp")}</p>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Button variant="outline" className="w-full sm:w-auto" disabled={busy !== null} onClick={() => void send("en")}>
          {busy === "en" ? t("common.states.sending") : t("ops.desk3.outreach.test")}
        </Button>
        {sw && (
          <Button variant="outline" className="w-full sm:w-auto" disabled={busy !== null} onClick={() => void send("sw")}>
            {busy === "sw" ? t("common.states.sending") : t("ops.desk3.outreach.testSw")}
          </Button>
        )}
      </div>
      <p aria-live="polite" className={state?.kind === "error" ? "text-base font-semibold text-destructive-ink" : "text-base"}>
        {state?.text}
      </p>
    </div>
  );
}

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

/** Confirmation before a message goes to more than 20 people. */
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

/** Delivery counts of a sent message (server `stats`, or the older per-message counts). */
export interface DeliveryStatsInput {
  recipients?: number | null;
  inApp?: number | null;
  read?: number | null;
  smsSent?: number | null;
  smsDelivered?: number | null;
  smsFailed?: number | null;
  smsPending?: number | null;
}

/**
 * "3 people matched / SMS: 2 delivered · 1 failed · 0 waiting / Read in the app: 1 of 3" —
 * one labelled line each, so a narrow table column still reads clearly.
 */
export function DeliveryCounts({ s }: { s: DeliveryStatsInput }) {
  const t = useT();
  const f = useFormat();
  const n = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
  const smsTotal = n(s.smsDelivered) + n(s.smsFailed) + n(s.smsPending);
  const hasSms = s.smsDelivered != null || s.smsFailed != null || s.smsPending != null;
  return (
    <span className="flex min-w-48 flex-col gap-0.5 text-sm">
      {s.recipients != null && <span className="font-semibold">{t("ops.staff.messages.stats.recipients", { count: n(s.recipients) })}</span>}
      {hasSms &&
        (smsTotal === 0 ? (
          <span>{t("ops.desk3.outreach.smsNone")}</span>
        ) : (
          <span>
            {t("ops.desk3.outreach.smsLine", { delivered: f.number(n(s.smsDelivered)), failed: f.number(n(s.smsFailed)), waiting: f.number(n(s.smsPending)) })}
          </span>
        ))}
      {s.read != null && (
        <span>{s.inApp != null ? t("ops.staff.messages.stats.read", { read: f.number(n(s.read)), inApp: f.number(n(s.inApp)) }) : t("ops.officer.advisory.readCount", { count: f.number(n(s.read)) })}</span>
      )}
    </span>
  );
}

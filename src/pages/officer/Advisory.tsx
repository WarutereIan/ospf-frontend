/**
 * Send farming advice: pick who gets it from your own area (no free text,
 * nothing chosen at the start), see live how many farmers it will reach
 * (SMS / app), sending is blocked when it would reach nobody; above 20 farmers
 * a check shows both language versions; "Send a test to my phone". Below:
 * advice already sent.
 */
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useFormat, useT } from "@/i18n";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { num, officerApi, type Advisory as AdvisoryRow } from "@/services/opsApi";
import type { AdvisoryStats } from "@/services/parityOpsApi";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { InlineError, OpsCard, Section, focusFirstInvalid, useErrorText, useLoad } from "@/components/ops/kit";
import { ConfirmMessageBody, ConfirmSendDialog, ReachBox, SmsCounter, TestSend, isConfirmLargeAudience, isLargeAudience, type ReachPreview } from "@/components/ops/outreach";
import "@/i18n/ns/ops";

type Audience = "all" | "sub_county" | "ward" | "farmer_group" | "individual";
const TYPES = ["GENERAL", "HARVESTING", "STORAGE", "QUALITY", "PRICING", "MARKETING"] as const;

export function Advisory() {
  const t = useT();
  const f = useFormat();
  const errorText = useErrorText();
  const [params] = useSearchParams();
  const farmerId = params.get("farmer");
  const farmerName = params.get("name");

  const area = useLoad(async () => {
    const [myArea, farmers] = await Promise.all([officerApi.myArea(), officerApi.farmers().catch(() => [])]);
    const subCounties = new Set<string>(myArea?.subCounties.map((s) => s.name) ?? []);
    const wards = new Set<string>(myArea?.wards.map((w) => w.name) ?? []);
    // Places where the area's farmers actually live (covers areas without a location list).
    for (const fa of farmers) {
      if (fa.subCounty) subCounties.add(fa.subCounty);
      if (fa.ward) wards.add(fa.ward);
    }
    return { myArea, subCounties: [...subCounties].sort(), wards: [...wards].sort(), groups: myArea?.farmerGroups ?? [] };
  }, []);

  // Nothing chosen at the start (unless sent from a farmer's page): a whole area is never one tap away.
  const [audience, setAudience] = useState<Audience | "">(farmerId ? "individual" : "");
  const [target, setTarget] = useState<string>("");
  const [type, setType] = useState<string>("GENERAL");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [titleSw, setTitleSw] = useState("");
  const [messageSw, setMessageSw] = useState("");
  const [reach, setReach] = useState<ReachPreview | null | undefined>(undefined);
  // A server that previews with the round-3 fields also takes a Kiswahili version.
  const [swSupported, setSwSupported] = useState(false);
  const [reachLoading, setReachLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ title?: string; message?: string; titleSw?: string }>({});
  const [confirming, setConfirming] = useState(false);
  // Above 20 farmers: "Send to N farmers by SMS?" with both versions first (a server that
  // cannot count: the whole area or a sub-county).
  const large = reach === null ? audience === "all" || audience === "sub_county" : isLargeAudience(reach);

  const targetValue = audience === "individual" ? farmerId ?? "" : audience === "all" ? "" : target;
  const needsTarget = audience !== "all";
  const targetReady = audience !== "" && (!needsTarget || !!targetValue);

  useEffect(() => {
    if (!targetReady) {
      setReach(undefined);
      return;
    }
    let cancelled = false;
    setReachLoading(true);
    const h = setTimeout(async () => {
      try {
        const r = (await officerApi.preview({ targetAudience: audience, targetValue: targetValue || undefined })) as ReachPreview | null;
        if (!cancelled) {
          setReach(r);
          if (r && (r.largeAudienceThreshold !== undefined || Array.isArray(r.targetRoles))) setSwSupported(true);
        }
      } catch {
        if (!cancelled) setReach({ total: 0, sms: 0, app: 0 });
      } finally {
        if (!cancelled) setReachLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(h);
    };
  }, [audience, targetValue, targetReady]);

  const sent = useLoad(() => officerApi.advisories(20), []);
  const blocked = !targetReady || reachLoading || (reach !== null && reach !== undefined && reach.total === 0);

  const send = async (confirmed = false) => {
    const e: typeof errors = {};
    if (title.trim().length < 3) e.title = t("ops.officer.advisory.titleRequired");
    if (message.trim().length < 10) e.message = t("ops.officer.advisory.messageRequired");
    if (messageSw.trim() && !titleSw.trim()) e.titleSw = t("ops.staff.messages.titleSwRequired");
    setErrors(e);
    if (Object.keys(e).length) return focusFirstInvalid();
    if (blocked) return;
    if (large && !confirmed) return setConfirming(true);
    setBusy(true);
    setError(null);
    try {
      const r = await officerApi.send({
        title: title.trim(),
        content: message.trim(),
        type,
        targetAudience: audience,
        targetValue: targetValue || undefined,
        ...(swInUse ? { titleSw: titleSw.trim(), contentSw: messageSw.trim() } : {}),
        ...(large || confirmed ? { confirmLargeAudience: true } : {}),
      });
      const delivered = typeof r.delivered === "object" && r.delivered ? r.delivered.total : num(r.deliveryCount ?? r.delivered);
      const msg = t("ops.officer.advisory.sent", { count: delivered });
      showSuccess(msg);
      announce(msg);
      setTitle("");
      setMessage("");
      setTitleSw("");
      setMessageSw("");
      setConfirming(false);
      void sent.reload();
    } catch (err) {
      // The server counted more than 20 farmers: show the check instead of an error.
      if (!confirmed && isConfirmLargeAudience(err)) {
        setConfirming(true);
        return;
      }
      setConfirming(false);
      setError(errorText(err, "ops.officer.advisory.sendFailed"));
    } finally {
      setBusy(false);
    }
  };

  const swInUse = swSupported && !!titleSw.trim() && !!messageSw.trim();
  const assignment = area.data?.myArea?.assignment;
  const areaName = assignment ? [assignment.ward, assignment.subCounty, assignment.county].filter(Boolean).join(", ") : "";
  const audienceOptions = useMemo(() => {
    const o: { value: Audience; label: string }[] = [
      { value: "all", label: areaName ? t("ops.officer.advisory.everyoneIn", { area: areaName }) : t("ops.officer.advisory.everyone") },
    ];
    if ((area.data?.subCounties.length ?? 0) > 0) o.push({ value: "sub_county", label: t("ops.officer.advisory.oneSubCounty") });
    if ((area.data?.wards.length ?? 0) > 0) o.push({ value: "ward", label: t("ops.officer.advisory.oneWard") });
    if ((area.data?.groups.length ?? 0) > 0) o.push({ value: "farmer_group", label: t("ops.officer.advisory.oneGroup") });
    if (farmerId) o.push({ value: "individual", label: t("ops.officer.advisory.oneFarmer", { name: farmerName ?? "" }) });
    return o;
  }, [area.data, areaName, farmerId, farmerName, t]);

  const targetOptions =
    audience === "sub_county"
      ? (area.data?.subCounties ?? []).map((s) => ({ value: s, label: s }))
      : audience === "ward"
        ? (area.data?.wards ?? []).map((w) => ({ value: w, label: w }))
        : audience === "farmer_group"
          ? (area.data?.groups ?? []).map((g) => ({ value: g.id, label: g.memberCount != null ? `${g.name} (${g.memberCount})` : g.name }))
          : [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.officer.advisory.title")} description={t("ops.officer.advisory.description")} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <OpsCard>
          <h2 className="text-xl font-bold">{t("ops.officer.advisory.compose")}</h2>
          {area.error ? <ErrorState error={area.error} onRetry={area.reload} /> : null}
          {area.data && !area.data.myArea && <p className="text-sm text-muted-foreground">{t("ops.officer.advisory.noAreaList")}</p>}
          <Field>
            <FieldLabel>{t("ops.officer.advisory.who")}</FieldLabel>
            <OptionSelect
              value={audience || null}
              placeholder={t("common.form.choose")}
              onValueChange={(v) => {
                setAudience(v);
                setTarget("");
              }}
              options={audienceOptions}
            />
          </Field>
          {needsTarget && audience !== "individual" && (
            <Field>
              <FieldLabel>
                {audience === "sub_county" ? t("ops.officer.advisory.subCounty") : audience === "ward" ? t("ops.officer.advisory.ward") : t("ops.officer.advisory.group")}
              </FieldLabel>
              <OptionSelect value={target || null} onValueChange={setTarget} options={targetOptions} placeholder={t("common.form.choose")} />
            </Field>
          )}
          <ReachBox ready={targetReady} loading={reachLoading} reach={reach} people="farmers" />
          <Field>
            <FieldLabel>{t("ops.officer.advisory.type")}</FieldLabel>
            <OptionSelect value={type} onValueChange={setType} options={TYPES.map((ty) => ({ value: ty, label: t(`ops.officer.advisory.types.${ty}`) }))} />
          </Field>
          <Field data-invalid={!!errors.title || undefined}>
            <FieldLabel>{t("ops.officer.advisory.titleLabel")}</FieldLabel>
            <Input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} aria-invalid={!!errors.title} />
            {errors.title && <FieldError>{errors.title}</FieldError>}
          </Field>
          <Field data-invalid={!!errors.message || undefined}>
            <FieldLabel>{swSupported ? t("ops.staff.messages.messageEn") : t("ops.officer.advisory.message")}</FieldLabel>
            <Textarea rows={5} value={message} onChange={(e) => setMessage(e.target.value)} aria-invalid={!!errors.message} />
            <FieldDescription>
              {swSupported ? null : <>{t("ops.officer.advisory.languageNote")} </>}
              <SmsCounter text={message} />
            </FieldDescription>
            {errors.message && <FieldError>{errors.message}</FieldError>}
          </Field>
          {swSupported && (
            <fieldset className="flex flex-col gap-3 rounded-lg border border-border p-3">
              <legend className="px-1 text-base font-semibold">{t("ops.staff.messages.swTitle")}</legend>
              <p className="text-sm text-muted-foreground">{t("ops.staff.messages.swHelp")}</p>
              <Field data-invalid={!!errors.titleSw || undefined}>
                <FieldLabel>{t("ops.staff.messages.titleSw")}</FieldLabel>
                <Input lang="sw" value={titleSw} maxLength={80} onChange={(e) => setTitleSw(e.target.value)} aria-invalid={!!errors.titleSw} />
                {errors.titleSw && <FieldError>{errors.titleSw}</FieldError>}
              </Field>
              <Field>
                <FieldLabel>{t("ops.staff.messages.messageSw")}</FieldLabel>
                <Textarea lang="sw" rows={4} value={messageSw} onChange={(e) => setMessageSw(e.target.value)} />
                <FieldDescription>
                  <SmsCounter text={messageSw} />
                </FieldDescription>
              </Field>
            </fieldset>
          )}
          <TestSend en={{ title, content: message }} sw={swInUse ? { title: titleSw, content: messageSw } : null} />
          <InlineError>{error}</InlineError>
          <Button size="lg" className="w-full md:w-auto md:self-start" disabled={busy || blocked} onClick={() => void send()}>
            {busy ? t("common.states.sending") : reach && reach.total > 0 ? t("ops.officer.advisory.sendTo", { count: reach.total }) : t("ops.officer.advisory.send")}
          </Button>
        </OpsCard>
        <ConfirmSendDialog
          open={confirming}
          busy={busy}
          title={t("ops.officer.advisory.confirmTitle", { count: reach?.total ?? 0 })}
          body={
            <ConfirmMessageBody
              who={t("ops.desk3.outreach.whoPlace", {
                who: audienceOptions.find((o) => o.value === audience)?.label ?? "",
                place: audience === "all" ? areaName || t("ops.officer.advisory.toEveryone") : targetOptions.find((o) => o.value === target)?.label ?? target,
              })}
              reachText={reach ? t("ops.officer.advisory.reach", { count: reach.total, sms: reach.sms, app: reach.app }) : null}
              en={{ title: title.trim(), content: message.trim() }}
              sw={swInUse ? { title: titleSw.trim(), content: messageSw.trim() } : null}
            />
          }
          onCancel={() => setConfirming(false)}
          onConfirm={() => void send(true)}
        />

        <Section id="sent" title={t("ops.officer.advisory.sentTitle")}>
          <DataList<AdvisoryRow>
            label={t("ops.officer.advisory.sentTitle")}
            items={sent.data ?? []}
            getKey={(a) => a.id}
            loading={sent.loading}
            error={sent.error || undefined}
            onRetry={sent.reload}
            empty={<EmptyState title={t("ops.officer.advisory.noneSent")} />}
            renderCard={(a) => <SentCard a={a} />}
            columns={[
              { id: "title", header: t("ops.officer.advisory.titleLabel"), cell: (a) => <span className="font-semibold">{a.title}</span> },
              { id: "to", header: t("ops.officer.advisory.to"), cell: (a) => <AudienceText a={a} /> },
              { id: "n", header: t("ops.officer.advisory.reached"), className: "whitespace-normal", cell: (a) => <DeliveryStats a={a} /> },
              { id: "date", header: t("ops.common.when"), cell: (a) => f.date(a.sentDate ?? a.createdAt) },
            ]}
          />
        </Section>
      </div>
    </div>
  );
}

function AudienceText({ a }: { a: AdvisoryRow }) {
  const t = useT();
  const aud = Array.isArray(a.targetAudience) ? a.targetAudience[0] : a.targetAudience;
  const key = String(aud ?? "all");
  if (key === "individual") return <>{t("ops.officer.advisory.toOneFarmer")}</>;
  if (key === "farmer_group") return <>{t("ops.officer.advisory.toGroup")}</>;
  if (!a.targetValue || key === "all") return <>{t("ops.officer.advisory.toEveryone")}</>;
  return <>{a.targetValue}</>;
}

function SentCard({ a }: { a: AdvisoryRow }) {
  const f = useFormat();
  return (
    <OpsCard as="article">
      <h3 className="text-lg font-bold">{a.title}</h3>
      <p className="line-clamp-3 text-base">{a.content ?? a.message}</p>
      <p className="text-sm text-muted-foreground">
        <AudienceText a={a} /> · {f.date(a.sentDate ?? a.createdAt)}
      </p>
      <DeliveryStats a={a} />
    </OpsCard>
  );
}

type WithStats = AdvisoryRow & {
  stats?: AdvisoryStats | null;
  smsDeliveredCount?: number | null;
  smsSentCount?: number | null;
  readCount?: number | null;
};

/** Reached / SMS delivered / read counts (fix-round `stats`, or the parity per-advisory counts). */
function DeliveryStats({ a }: { a: AdvisoryRow }) {
  const t = useT();
  const f = useFormat();
  const x = a as WithStats;
  const s = x.stats;
  const recipients = s?.recipients ?? x.deliveryCount;
  const delivered = s?.smsDelivered ?? x.smsDeliveredCount;
  const read = s?.read ?? x.readCount;
  if (recipients == null && delivered == null && read == null) return null;
  return (
    <span className="flex flex-col text-sm">
      {recipients != null && <span>{t("ops.officer.advisory.reachedCount", { count: num(recipients) })}</span>}
      {s ? (
        <span>{t("ops.staff.messages.stats.sms", { delivered: f.number(num(s.smsDelivered)), failed: f.number(num(s.smsFailed)), waiting: f.number(num(s.smsPending)) })}</span>
      ) : delivered != null ? (
        <span>{t("ops.officer.advisory.smsDelivered", { count: f.number(num(delivered)) })}</span>
      ) : null}
      {s ? (
        <span>{t("ops.staff.messages.stats.read", { read: f.number(num(s.read)), inApp: f.number(num(s.inApp)) })}</span>
      ) : read != null ? (
        <span>{t("ops.officer.advisory.readCount", { count: f.number(num(read)) })}</span>
      ) : null}
    </span>
  );
}

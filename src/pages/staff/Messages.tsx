/**
 * Staff / admin — "Messages to users": send an SMS + in-app message to a chosen
 * audience (who: roles; where: everywhere / county / sub-county / ward, a
 * farmer group, or one person — nothing is chosen at the start), with a live
 * reach count (SMS vs app), sending blocked when nobody matches, a "Send to N
 * people by SMS?" check showing both language versions above 20 people, "Send
 * a test to my phone", an SMS counter and an optional Kiswahili version.
 * Below: messages sent in your scope with delivery and read counts.
 * County-scoped staff only see and reach their county (the server enforces it).
 */
import { useEffect, useMemo, useState } from "react";
import { useFormat, useT } from "@/i18n";
import { useAuth } from "@/contexts/AuthContext";
import { apiGet } from "@/lib/api-client";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { isNotSupported, num, officerApi, personName, staffApi, type AdminUser } from "@/services/opsApi";
import { PageHeader } from "@/components/ui/page-header";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { OptionSelect } from "@/components/ui/select";
import { InlineError, OpsCard, Section, displayPhone, focusFirstInvalid, useErrorText, useLoad } from "@/components/ops/kit";
import { ConfirmMessageBody, ConfirmSendDialog, DeliveryCounts, ReachBox, SmsCounter, TestSend, isConfirmLargeAudience, isLargeAudience, type ReachPreview } from "@/components/ops/outreach";
import { HowDoI } from "@/help/HowDoI";
import "@/i18n/ns/ops";

const quiet = { showErrorToast: false } as const;
const ROLES = ["FARMER", "LEAD_FARMER", "BUYER", "TRANSPORT_PROVIDER", "INPUT_PROVIDER", "AGGREGATION_MANAGER", "EXTENSION_OFFICER"] as const;
const DEFAULT_ROLES = ["FARMER", "LEAD_FARMER"];
const LARGE = ["all", "county", "sub_county"];
const TYPES = ["GENERAL", "HARVESTING", "STORAGE", "QUALITY", "PRICING", "MARKETING"] as const;
type Where = "all" | "county" | "sub_county" | "ward" | "farmer_group" | "individual";

type Preview = ReachPreview;
interface SentMessage {
  id: string;
  title: string;
  content?: string;
  titleSw?: string | null;
  contentSw?: string | null;
  targetAudience?: string[] | string | null;
  targetValue?: string | null;
  targetRoles?: string[] | null;
  deliveryCount?: number | null;
  smsDeliveredCount?: number | null;
  readCount?: number | null;
  sentDate?: string | null;
  createdAt: string;
  sender?: { name?: string | null; role?: string | null } | null;
  creator?: { role?: string; profile?: { firstName?: string | null; lastName?: string | null } | null } | null;
  stats?: { recipients?: number; inApp?: number; read?: number; smsSent?: number; smsDelivered?: number; smsFailed?: number; smsPending?: number };
}

export function Messages() {
  const t = useT();
  const f = useFormat();
  const errorText = useErrorText();
  const isAdmin = useAuth().role === "admin";
  const area = useLoad(() => officerApi.myArea(), []);
  // Nothing chosen at the start: a wide audience is never one tap away.
  const [roles, setRoles] = useState<string[]>([]);
  const [rolesSupported, setRolesSupported] = useState<boolean | null>(null);
  const [where, setWhere] = useState<Where | "">("");
  const [county, setCounty] = useState("");
  const [subCounty, setSubCounty] = useState("");
  const [ward, setWard] = useState("");
  const [groupId, setGroupId] = useState("");
  const [person, setPerson] = useState<AdminUser | null>(null);
  const [personSearch, setPersonSearch] = useState("");
  const [type, setType] = useState<string>("GENERAL");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [titleSw, setTitleSw] = useState("");
  const [messageSw, setMessageSw] = useState("");
  const [reach, setReach] = useState<Preview | null | undefined>(undefined);
  const [reachLoading, setReachLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const roleLabel = (r: string) => t.dynamic(`ops.staff.messages.roles.${r}`, undefined, t.dynamic(`common.roles.${r.toLowerCase()}`, undefined, r));

  // Places this sender may reach (county-scoped staff: their county only).
  const a = area.data;
  const scopedCounty = a && !a.unrestricted && !a.assignment.hasAllAccess ? a.assignment.county : null;
  useEffect(() => {
    if (scopedCounty && !county) setCounty(scopedCounty);
  }, [scopedCounty, county]);
  const counties = useMemo(() => (a?.counties ?? []).map((c) => c.name).sort(), [a]);
  const subCounties = useMemo(
    () => (a?.subCounties ?? []).filter((s) => !county || !s.county || s.county.toLowerCase() === county.toLowerCase()).map((s) => s.name).sort(),
    [a, county],
  );
  const wards = useMemo(
    () => (a?.wards ?? []).filter((w) => !subCounty || !w.subCounty || w.subCounty.toLowerCase() === subCounty.toLowerCase()).map((w) => w.name).sort(),
    [a, subCounty],
  );
  const people = useLoad(
    () => (where === "individual" && personSearch.trim().length >= 2 ? staffApi.users({ search: personSearch.trim() }) : Promise.resolve([] as AdminUser[])),
    [where, personSearch],
  );

  const targetValue =
    where === "county" ? county : where === "sub_county" ? subCounty : where === "ward" ? ward : where === "farmer_group" ? groupId : where === "individual" ? person?.id ?? "" : "";
  const ready = where !== "" && (where === "all" || !!targetValue) && (where === "individual" || roles.length > 0);
  const sendRoles = where === "individual" && person ? [person.role].filter((r) => (ROLES as readonly string[]).includes(r)) : roles;
  const rolesKey = sendRoles.join(",");

  useEffect(() => {
    if (!ready) {
      setReach(undefined);
      return;
    }
    let cancelled = false;
    setReachLoading(true);
    const h = setTimeout(async () => {
      try {
        const r = await apiGet<Preview>(
          "/analytics/advisories/preview",
          { targetAudience: where, targetValue: targetValue || undefined, targetRoles: rolesKey || undefined },
          quiet,
        );
        if (cancelled) return;
        setReach(r);
        setRolesSupported(Array.isArray(r?.targetRoles));
      } catch (e) {
        if (!cancelled) setReach(isNotSupported(e) ? null : { total: 0, sms: 0, app: 0 });
      } finally {
        if (!cancelled) setReachLoading(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(h);
    };
  }, [ready, where, targetValue, rolesKey]);

  // An older server ignores the roles and counts farmers only: keep the choice honest.
  const onlyFarmers = rolesSupported === false;
  const nonFarmerChosen = sendRoles.some((r) => !DEFAULT_ROLES.includes(r));
  const blocked = !ready || reachLoading || (reach != null && reach.total === 0) || (onlyFarmers && nonFarmerChosen);
  // Above 20 people: check the message first (a server that cannot count: any area wider than a ward).
  const large = reach === null ? LARGE.includes(where) : isLargeAudience(reach);

  const sent = useLoad(() => apiGet<unknown>("/analytics/advisories", { limit: 50 }, quiet).then((r) => (Array.isArray(r) ? (r as SentMessage[]) : [])), []);

  const send = async (confirmed = false) => {
    const e: Record<string, string> = {};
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
        targetAudience: where,
        targetValue: targetValue || undefined,
        ...(rolesSupported ? { targetRoles: sendRoles } : {}),
        ...(rolesSupported && titleSw.trim() && messageSw.trim() ? { titleSw: titleSw.trim(), contentSw: messageSw.trim() } : {}),
        ...(large || confirmed ? { confirmLargeAudience: true } : {}),
      });
      const delivered = typeof r.delivered === "object" && r.delivered ? r.delivered.total : num(r.recipients ?? r.deliveryCount ?? r.delivered);
      const msg = t("ops.staff.messages.sent", { count: delivered });
      showSuccess(msg);
      announce(msg);
      setTitle("");
      setMessage("");
      setTitleSw("");
      setMessageSw("");
      setConfirming(false);
      void sent.reload();
    } catch (err) {
      // The server counted more than 20 people: show the check instead of an error.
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

  const whereOptions: { value: Where; label: string }[] = [
    { value: "all", label: scopedCounty ? t("ops.staff.messages.where.allIn", { county: scopedCounty }) : t("ops.staff.messages.where.all") },
    ...(scopedCounty ? [] : [{ value: "county" as Where, label: t("ops.staff.messages.where.county") }]),
    { value: "sub_county", label: t("ops.staff.messages.where.sub_county") },
    { value: "ward", label: t("ops.staff.messages.where.ward") },
    { value: "farmer_group", label: t("ops.staff.messages.where.farmer_group") },
    { value: "individual", label: t("ops.staff.messages.where.individual") },
  ];
  const whoText = (list: string[]) => list.map(roleLabel).join(", ");
  // The version people in this language got (Kiswahili when it was written).
  const inLang = (m: SentMessage) => (t.lang === "sw" && m.titleSw && m.contentSw ? { title: m.titleSw, content: m.contentSw } : { title: m.title, content: m.content ?? "" });
  const whereText = (list: string[]) => (list.length ? whoText(list) : t("ops.staff.messages.where.individual"));
  const placeText =
    where === "all"
      ? scopedCounty ?? t("ops.staff.messages.everywhere")
      : where === "farmer_group"
        ? a?.farmerGroups.find((g) => g.id === groupId)?.name ?? ""
        : where === "individual"
          ? personName(person, person?.phone ?? "")
          : targetValue;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.staff.messages.title")} description={isAdmin ? t("ops.staff.messages.descriptionAdmin") : t("ops.staff.messages.description")} />
      <HowDoI guides={["staff-messages"]} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] [&>*]:min-w-0">
        <OpsCard>
          <h2 className="text-xl font-bold">{t("ops.staff.messages.compose")}</h2>
          {area.error ? <ErrorState error={area.error} onRetry={area.reload} /> : null}
          {where !== "individual" && (
            <fieldset className="flex min-w-0 flex-col gap-2" data-invalid-scope={roles.length === 0 ? "" : undefined}>
              <legend className="mb-1 text-base font-semibold">{t("ops.staff.messages.who")}</legend>
              <div className="grid gap-1 sm:grid-cols-2">
                {ROLES.map((r) => {
                  const disabled = onlyFarmers && !DEFAULT_ROLES.includes(r);
                  return (
                    <label key={r} className={`flex min-h-12 items-center gap-3 text-base ${disabled ? "text-muted-foreground" : ""}`}>
                      <input
                        type="checkbox"
                        className="size-5"
                        disabled={disabled}
                        checked={roles.includes(r)}
                        onChange={(e) => setRoles((prev) => (e.target.checked ? [...prev, r] : prev.filter((x) => x !== r)))}
                      />
                      {roleLabel(r)}
                    </label>
                  );
                })}
              </div>
              {roles.length === 0 && <p className="text-base text-muted-foreground">{t("ops.staff.messages.chooseRole")}</p>}
              {onlyFarmers && <p className="text-sm text-muted-foreground">{t("ops.staff.messages.rolesNotSupported")}</p>}
            </fieldset>
          )}
          <Field>
            <FieldLabel>{t("ops.staff.messages.whereLabel")}</FieldLabel>
            <OptionSelect
              value={where || null}
              placeholder={t("common.form.choose")}
              onValueChange={(v) => {
                setWhere(v as Where);
                setSubCounty("");
                setWard("");
                setGroupId("");
                setPerson(null);
                if (!scopedCounty) setCounty("");
              }}
              options={whereOptions}
            />
          </Field>
          {(where === "county" || ((where === "sub_county" || where === "ward") && !scopedCounty)) && (
            <Field>
              <FieldLabel>{t("ops.staff.users.county")}</FieldLabel>
              <OptionSelect value={county || null} placeholder={t("common.form.choose")} onValueChange={(v) => { setCounty(v); setSubCounty(""); setWard(""); }} options={counties.map((c) => ({ value: c, label: c }))} />
            </Field>
          )}
          {(where === "sub_county" || where === "ward") && (
            <Field>
              <FieldLabel>{t("ops.staff.users.subCounty")}</FieldLabel>
              <OptionSelect value={subCounty || null} placeholder={t("common.form.choose")} onValueChange={(v) => { setSubCounty(v); setWard(""); }} options={subCounties.map((s) => ({ value: s, label: s }))} />
            </Field>
          )}
          {where === "ward" && (
            <Field>
              <FieldLabel>{t("ops.officer.advisory.ward")}</FieldLabel>
              <OptionSelect value={ward || null} placeholder={t("common.form.choose")} onValueChange={setWard} options={wards.map((w) => ({ value: w, label: w }))} />
            </Field>
          )}
          {where === "farmer_group" && (
            <Field>
              <FieldLabel>{t("ops.officer.advisory.group")}</FieldLabel>
              <OptionSelect
                value={groupId || null}
                placeholder={t("common.form.choose")}
                onValueChange={setGroupId}
                options={(a?.farmerGroups ?? []).map((g) => ({ value: g.id, label: g.memberCount != null ? `${g.name} (${g.memberCount})` : g.name }))}
              />
            </Field>
          )}
          {where === "individual" && (
            <div className="flex flex-col gap-2">
              <Field>
                <FieldLabel>{t("ops.staff.messages.findPerson")}</FieldLabel>
                <Input type="search" value={personSearch} onChange={(e) => setPersonSearch(e.target.value)} placeholder={t("ops.staff.users.searchPlaceholder")} />
                <FieldDescription>{person ? t("ops.staff.messages.personChosen", { name: personName(person, person.phone), role: roleLabel(person.role) }) : t("ops.staff.messages.personHelp")}</FieldDescription>
              </Field>
              {(people.data ?? []).length > 0 && !person && (
                <ul className="flex flex-col divide-y divide-border rounded-lg border border-border" aria-label={t("ops.staff.messages.findPerson")}>
                  {(people.data ?? []).slice(0, 8).map((u) => (
                    <li key={u.id}>
                      <button type="button" className="flex min-h-12 w-full flex-col items-start px-3 py-2 text-left hover:bg-accent" onClick={() => setPerson(u)}>
                        <span className="text-base font-semibold">{personName(u, u.phone)}</span>
                        <span className="text-sm text-muted-foreground">
                          {roleLabel(u.role)} · {displayPhone(u.phone)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {person && (
                <Button variant="outline" size="sm" className="self-start" onClick={() => setPerson(null)}>
                  {t("ops.staff.messages.choosePersonAgain")}
                </Button>
              )}
            </div>
          )}
          <ReachBox ready={ready} loading={reachLoading} reach={reach} people="people" />
          {onlyFarmers && nonFarmerChosen && <InlineError>{t("ops.staff.messages.rolesNotSupported")}</InlineError>}
          <Field>
            <FieldLabel>{t("ops.officer.advisory.type")}</FieldLabel>
            <OptionSelect value={type} onValueChange={setType} options={TYPES.map((ty) => ({ value: ty, label: t(`ops.officer.advisory.types.${ty}`) }))} />
          </Field>
          <Field>
            <FieldLabel>{t("ops.officer.advisory.titleLabel")}</FieldLabel>
            <Input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} aria-invalid={!!errors.title} />
            {errors.title && <FieldError>{errors.title}</FieldError>}
          </Field>
          <Field>
            <FieldLabel>{t("ops.staff.messages.messageEn")}</FieldLabel>
            <Textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} aria-invalid={!!errors.message} />
            <FieldDescription>
              <SmsCounter text={message} />
            </FieldDescription>
            {errors.message && <FieldError>{errors.message}</FieldError>}
          </Field>
          {rolesSupported && (
            <fieldset className="flex min-w-0 flex-col gap-3 rounded-lg border border-border p-3">
              <legend className="px-1 text-base font-semibold">{t("ops.staff.messages.swTitle")}</legend>
              <p className="text-sm text-muted-foreground">{t("ops.staff.messages.swHelp")}</p>
              <Field>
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
          <TestSend
            en={{ title, content: message }}
            sw={rolesSupported && titleSw.trim() && messageSw.trim() ? { title: titleSw, content: messageSw } : null}
          />
          <InlineError>{error}</InlineError>
          <Button size="lg" className="w-full md:w-auto md:self-start" disabled={busy || blocked} onClick={() => void send()}>
            {busy ? t("common.states.sending") : reach && reach.total > 0 ? t("ops.staff.messages.sendTo", { count: reach.total }) : t("ops.staff.messages.send")}
          </Button>
        </OpsCard>
        <ConfirmSendDialog
          open={confirming}
          busy={busy}
          title={t("ops.staff.messages.confirmTitle", { count: reach?.total ?? 0 })}
          body={
            <ConfirmMessageBody
              who={t("ops.desk3.outreach.whoPlace", { who: whereText(where === "individual" ? [] : sendRoles), place: placeText })}
              reachText={reach ? t("ops.staff.messages.reach", { count: reach.total, sms: reach.sms, app: reach.app }) : null}
              en={{ title: title.trim(), content: message.trim() }}
              sw={rolesSupported && titleSw.trim() && messageSw.trim() ? { title: titleSw.trim(), content: messageSw.trim() } : null}
            />
          }
          onCancel={() => setConfirming(false)}
          onConfirm={() => void send(true)}
        />

        <Section id="sent" title={t("ops.staff.messages.history")}>
          <DataList<SentMessage>
            label={t("ops.staff.messages.history")}
            items={sent.data ?? []}
            getKey={(m) => m.id}
            loading={sent.loading}
            error={sent.error || undefined}
            onRetry={sent.reload}
            empty={<EmptyState title={t("ops.staff.messages.noneSent")} />}
            renderCard={(m) => (
              <OpsCard as="article">
                <h3 className="text-lg font-bold">{inLang(m).title}</h3>
                <p className="line-clamp-3 text-base">{inLang(m).content}</p>
                <p className="text-sm text-muted-foreground">
                  <AudienceWords m={m} /> · {f.date(m.sentDate ?? m.createdAt)}
                </p>
                <SenderLine m={m} />
                <Stats m={m} />
              </OpsCard>
            )}
            columns={[
              {
                id: "msg",
                header: t("ops.staff.messages.message"),
                className: "whitespace-normal",
                cell: (m) => (
                  <span className="flex flex-col">
                    <span className="font-semibold">{inLang(m).title}</span>
                    <SenderLine m={m} />
                  </span>
                ),
              },
              { id: "to", header: t("ops.officer.advisory.to"), className: "whitespace-normal", cell: (m) => <AudienceWords m={m} /> },
              { id: "when", header: t("ops.common.when"), priority: 2, cell: (m) => f.date(m.sentDate ?? m.createdAt) },
              { id: "stats", header: t("ops.staff.messages.delivery"), className: "whitespace-normal", cell: (m) => <Stats m={m} /> },
            ]}
          />
        </Section>
      </div>
    </div>
  );
}

function SenderLine({ m }: { m: SentMessage }) {
  const t = useT();
  const name = m.sender?.name || [m.creator?.profile?.firstName, m.creator?.profile?.lastName].filter(Boolean).join(" ");
  const role = m.sender?.role ?? m.creator?.role;
  if (!name) return null;
  return (
    <span className="text-sm text-muted-foreground">
      {t("ops.staff.messages.sentBy", { name, role: role ? t.dynamic(`common.roles.${role.toLowerCase()}`, undefined, "") : "" })}
    </span>
  );
}

/** "Buyers and farmers in Machakos county" from the stored audience, in the screen's language. */
function AudienceWords({ m }: { m: SentMessage }) {
  const t = useT();
  const roles = m.targetRoles?.length ? m.targetRoles : DEFAULT_ROLES;
  const who = roles.map((r) => t.dynamic(`ops.staff.messages.roles.${r}`, undefined, r)).join(", ");
  const aud = String((Array.isArray(m.targetAudience) ? m.targetAudience[0] : m.targetAudience) ?? "all");
  const v = m.targetValue ?? "";
  if (aud === "individual") return <>{t("ops.staff.messages.to.individual")}</>;
  if (aud === "farmer_group") return <>{t("ops.staff.messages.to.farmer_group", { who, place: v })}</>;
  if (aud === "county" || aud === "sub_county" || aud === "ward") return <>{t(`ops.staff.messages.to.${aud}`, { who, place: v })}</>;
  return <>{t("ops.staff.messages.to.all", { who })}</>;
}

function Stats({ m }: { m: SentMessage }) {
  const s = m.stats;
  return (
    <DeliveryCounts
      s={
        s
          ? { recipients: s.recipients ?? m.deliveryCount ?? 0, inApp: s.inApp, read: s.read, smsDelivered: s.smsDelivered, smsFailed: s.smsFailed, smsPending: s.smsPending }
          : { recipients: m.deliveryCount ?? 0, smsDelivered: m.smsDeliveredCount, read: m.readCount }
      }
    />
  );
}

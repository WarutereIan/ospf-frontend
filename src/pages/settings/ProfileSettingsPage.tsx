import { useState, type ReactNode } from "react";
import { useLoad } from "@/hooks/useLoad";
import { Link } from "react-router-dom";
import { IconChevronRight, IconLogout } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { ErrorState } from "@/components/ui/error-state";
import { PageSkeleton } from "@/components/ui/skeleton";
import { LanguageSwitch } from "@/components/i18n/LanguageSwitch";
import { SignOutDialog } from "@/components/layout/SignOutDialog";
import { useAuth } from "@/contexts/AuthContext";
import { useT } from "@/i18n";
import { isApiError } from "@/lib/api-client";
import { isNetworkFailure } from "@/components/ui/error-state";
import { PATHS, roleLabelKey } from "@/lib/navigation";
import { showSuccess } from "@/lib/toast";
import { announce } from "@/lib/announce";
import { getMyProfile, sendOtp, updateMyProfile, verifyOtp } from "@/services/userService";

interface Me {
  id: string;
  email?: string | null;
  phone?: string | null;
  profile?: { firstName?: string | null; lastName?: string | null; mpesaNumber?: string | null } | null;
}

/** "+254712345678" from 0712345678 / 712345678 / 254712345678 / +254 712 345 678; null if not a Kenyan mobile. */
function toKenyanMobile(raw: string): string | null {
  const digits = raw.replace(/[^\d]/g, "");
  const m = digits.match(/^(?:254|0)?([17]\d{8})$/);
  return m ? `+254${m[1]}` : null;
}

/** "0712 345 678" for display. */
function localPhone(raw: string | null | undefined): string {
  const e164 = raw ? toKenyanMobile(raw) : null;
  if (!e164) return raw ?? "";
  const local = `0${e164.slice(4)}`;
  return `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}`;
}

function Section({ id, title, description, children }: { id: string; title: string; description?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 md:p-6">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-lg font-bold">
          {title}
        </h2>
        {description && <p className="text-base text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function InlineError({ message }: { message: string | null }) {
  return (
    <div role="alert" aria-live="assertive">
      {message && <p className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">{message}</p>}
    </div>
  );
}

/**
 * Profile and language (every role, from More): name, phone number (changed
 * with an SMS code + the current password), the M-Pesa payout number for
 * farmers and lead farmers, language, password and sign out.
 */
export function ProfileSettingsPage() {
  const t = useT();
  const { user, updateUser } = useAuth();
  const isFarmer = user?.role === "farmer" || user?.role === "lead_farmer";
  const { data, error, reload: load, setData } = useLoad(async () => (await getMyProfile()) as unknown as Me, []);
  const me = data ?? null;
  const setMe = (fn: (m: Me | null) => Me | null) => {
    const next = fn(me);
    if (next) setData(next);
  };
  const [signOutOpen, setSignOutOpen] = useState(false);

  const saveError = (e: unknown) => (isNetworkFailure(e) ? t("common.errors.network") : t("auth.profile.saveFailed"));

  if (error !== undefined && !me) {
    return (
      <div className="mx-auto w-full max-w-2xl">
        <PageHeader title={t("auth.profile.title")} />
        <ErrorState error={error} message={isNetworkFailure(error) ? undefined : t("auth.profile.loadFailed")} onRetry={load} />
      </div>
    );
  }
  if (!me) return <PageSkeleton />;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <PageHeader title={t("auth.profile.title")} description={t("auth.profile.description")} />

      <NameSection
        me={me}
        onSaved={(first, last) => {
          setMe((m) => (m ? { ...m, profile: { ...m.profile, firstName: first, lastName: last } } : m));
          updateUser({ name: `${first} ${last}` });
        }}
        saveError={saveError}
      />

      <PhoneSection
        phone={me.phone ?? user?.phone ?? ""}
        onChanged={(phone) => {
          setMe((m) => (m ? { ...m, phone } : m));
          updateUser({ phone });
        }}
      />

      {isFarmer && (
        <PayoutSection
          current={me.profile?.mpesaNumber ?? null}
          loginPhone={me.phone ?? ""}
          onSaved={(n) => setMe((m) => (m ? { ...m, profile: { ...m.profile, mpesaNumber: n } } : m))}
          saveError={saveError}
        />
      )}

      <Section id="profile-language" title={t("auth.profile.languageTitle")} description={t("auth.profile.languageBody")}>
        <LanguageSwitch />
      </Section>

      <Section id="profile-password" title={t("auth.profile.passwordTitle")} description={t("auth.profile.passwordBody")}>
        <Link to={PATHS.changePassword} className="flex min-h-12 items-center justify-between gap-3 rounded-lg border border-input/60 px-4 text-base font-semibold hover:bg-accent">
          {t("auth.changePassword.title")}
          <IconChevronRight aria-hidden="true" className="size-5 text-muted-foreground" />
        </Link>
      </Section>

      <Section id="profile-account" title={t("auth.profile.accountTitle")}>
        <div className="flex flex-col gap-1 text-base">
          <p>{t("auth.profile.role", { role: t(roleLabelKey(user?.role)) })}</p>
          {me.email && <p className="break-all text-muted-foreground">{t("auth.profile.email", { email: me.email })}</p>}
        </div>
        <Button variant="destructive-outline" className="w-full md:w-auto" onClick={() => setSignOutOpen(true)}>
          <IconLogout aria-hidden="true" />
          {t("auth.profile.signOut")}
        </Button>
      </Section>
      <SignOutDialog open={signOutOpen} onOpenChange={setSignOutOpen} />
    </div>
  );
}

function NameSection({ me, onSaved, saveError }: { me: Me; onSaved: (first: string, last: string) => void; saveError: (e: unknown) => string }) {
  const t = useT();
  const [first, setFirst] = useState(me.profile?.firstName ?? "");
  const [last, setLast] = useState(me.profile?.lastName ?? "");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changed = first.trim() !== (me.profile?.firstName ?? "") || last.trim() !== (me.profile?.lastName ?? "");
  const invalid = !first.trim() || !last.trim();

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    setError(null);
    if (invalid) return;
    setBusy(true);
    try {
      await updateMyProfile({ firstName: first.trim(), lastName: last.trim() });
      onSaved(first.trim(), last.trim());
      showSuccess(t("auth.profile.nameSaved"));
    } catch (err) {
      setError(saveError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section id="profile-name" title={t("auth.profile.nameTitle")}>
      <form onSubmit={save} noValidate className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel>{t("auth.profile.firstName")}</FieldLabel>
            <Input value={first} onChange={(e) => setFirst(e.target.value)} autoComplete="given-name" maxLength={100} />
          </Field>
          <Field>
            <FieldLabel>{t("auth.profile.lastName")}</FieldLabel>
            <Input value={last} onChange={(e) => setLast(e.target.value)} autoComplete="family-name" maxLength={100} />
          </Field>
        </div>
        {tried && invalid && <p className="text-sm font-semibold text-destructive">{t("auth.profile.nameRequired")}</p>}
        <InlineError message={error} />
        <Button type="submit" variant={changed ? "default" : "outline"} disabled={busy || !changed} className="w-full md:w-auto md:self-start">
          {busy ? t("common.states.saving") : t("auth.profile.saveName")}
        </Button>
      </form>
    </Section>
  );
}

type PhoneStep = "idle" | "details" | "code";

function PhoneSection({ phone, onChanged }: { phone: string; onChanged: (phone: string) => void }) {
  const t = useT();
  const [step, setStep] = useState<PhoneStep>("idle");
  const [newPhone, setNewPhone] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [masked, setMasked] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const normalized = toKenyanMobile(newPhone);
  const phoneError = tried && !normalized ? t("auth.profile.phoneInvalid") : null;
  const passwordError = tried && !password ? t("auth.profile.passwordRequired") : null;
  const cleanCode = code.replace(/\s+/g, "");
  const codeError = tried && !/^\d{6}$/.test(cleanCode) ? t("auth.profile.codeInvalid") : null;

  const reset = () => {
    setStep("idle");
    setNewPhone("");
    setPassword("");
    setCode("");
    setTried(false);
    setError(null);
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    setError(null);
    if (!normalized || !password) return;
    setBusy(true);
    try {
      const res = await sendOtp("PHONE_CHANGE", normalized, password);
      setMasked(res?.maskedTarget || localPhone(normalized));
      setStep("code");
      setTried(false);
      announce(t("auth.profile.codeSent", { target: res?.maskedTarget || localPhone(normalized) }));
    } catch (err) {
      const msg = isApiError(err) ? err.message : "";
      if (isNetworkFailure(err)) setError(t("common.errors.network"));
      else if (isApiError(err) && err.status === 429) setError(t("auth.profile.waitBeforeResend"));
      else if (/password/i.test(msg)) setError(t("auth.profile.wrongPassword"));
      else if (/in use|already/i.test(msg)) setError(t("auth.profile.phoneInUse"));
      else if (/valid/i.test(msg)) setError(t("auth.profile.phoneInvalid"));
      else setError(t("auth.profile.phoneFailed"));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    setError(null);
    if (!/^\d{6}$/.test(cleanCode) || !normalized) return;
    setBusy(true);
    try {
      await verifyOtp(cleanCode, "PHONE_CHANGE");
      onChanged(normalized);
      showSuccess(t("auth.profile.phoneChanged", { phone: localPhone(normalized) }));
      reset();
    } catch (err) {
      if (isNetworkFailure(err)) setError(t("common.errors.network"));
      else if (isApiError(err) && err.status === 429) setError(t("auth.errors.tooMany"));
      else if (isApiError(err) && err.status === 400) setError(t("auth.profile.codeWrong"));
      else setError(t("auth.profile.phoneFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section id="profile-phone" title={t("auth.profile.phoneTitle")} description={t("auth.profile.phoneBody")}>
      <p className="text-2xl font-bold tabular-nums">{localPhone(phone) || "—"}</p>
      {step === "idle" && (
        <Button variant="outline" className="w-full md:w-auto md:self-start" onClick={() => setStep("details")}>
          {t("auth.profile.changePhone")}
        </Button>
      )}
      {step === "details" && (
        <form onSubmit={send} noValidate className="flex flex-col gap-4">
          <Field>
            <FieldLabel>{t("auth.profile.newPhone")}</FieldLabel>
            <Input type="tel" inputMode="tel" autoComplete="tel" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} />
            {phoneError ? <FieldError>{phoneError}</FieldError> : <FieldDescription>{t("auth.profile.newPhoneHint")}</FieldDescription>}
          </Field>
          <Field>
            <FieldLabel>{t("auth.profile.currentPassword")}</FieldLabel>
            <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            {passwordError ? <FieldError>{passwordError}</FieldError> : <FieldDescription>{t("auth.profile.currentPasswordHint")}</FieldDescription>}
          </Field>
          <InlineError message={error} />
          <div className="flex flex-col gap-2 md:flex-row">
            <Button type="submit" disabled={busy} className="w-full md:w-auto">
              {busy ? t("auth.profile.sendingCode") : t("auth.profile.sendCode")}
            </Button>
            <Button type="button" variant="ghost" className="w-full md:w-auto" onClick={reset}>
              {t("auth.profile.cancel")}
            </Button>
          </div>
        </form>
      )}
      {step === "code" && (
        <form onSubmit={confirm} noValidate className="flex flex-col gap-4">
          <p className="text-base">{t("auth.profile.codeSent", { target: masked })}</p>
          <Field>
            <FieldLabel>{t("auth.profile.code")}</FieldLabel>
            <Input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^\d\s]/g, ""))}
              className="text-xl font-bold tracking-[0.3em] tabular-nums"
            />
            {codeError && <FieldError>{codeError}</FieldError>}
          </Field>
          <InlineError message={error} />
          <div className="flex flex-col gap-2 md:flex-row">
            <Button type="submit" disabled={busy} className="w-full md:w-auto">
              {busy ? t("auth.profile.confirming") : t("auth.profile.confirmPhone")}
            </Button>
            <Button type="button" variant="ghost" className="w-full md:w-auto" onClick={reset}>
              {t("auth.profile.cancel")}
            </Button>
          </div>
        </form>
      )}
    </Section>
  );
}

function PayoutSection({
  current,
  loginPhone,
  onSaved,
  saveError,
}: {
  current: string | null;
  loginPhone: string;
  onSaved: (n: string) => void;
  saveError: (e: unknown) => string;
}) {
  const t = useT();
  const [value, setValue] = useState(current ? localPhone(current) : "");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const normalized = toKenyanMobile(value);
  const invalid = tried && !normalized ? t("auth.profile.mpesaInvalid") : null;
  const unchanged = !!current && normalized === toKenyanMobile(current);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    setError(null);
    if (!normalized) return;
    setBusy(true);
    try {
      await updateMyProfile({ mpesaNumber: normalized });
      onSaved(normalized);
      showSuccess(t("auth.profile.payoutSaved", { phone: localPhone(normalized) }));
    } catch (err) {
      setError(saveError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section id="profile-payout" title={t("auth.profile.payoutTitle")} description={t("auth.profile.payoutBody")}>
      {!current && <p className="rounded-lg bg-warning-tint p-3 text-base font-semibold text-warning-ink">{t("auth.profile.payoutMissing")}</p>}
      <form onSubmit={save} noValidate className="flex flex-col gap-4">
        <Field>
          <FieldLabel>{t("auth.profile.mpesaNumber")}</FieldLabel>
          <Input type="tel" inputMode="tel" value={value} onChange={(e) => setValue(e.target.value)} className="text-lg font-semibold tabular-nums" />
          {invalid && <FieldError>{invalid}</FieldError>}
        </Field>
        {loginPhone && toKenyanMobile(loginPhone) && normalized !== toKenyanMobile(loginPhone) && (
          <Button type="button" variant="outline" className="w-full md:w-auto md:self-start" onClick={() => setValue(localPhone(loginPhone))}>
            {t("auth.profile.useLoginPhone", { phone: localPhone(loginPhone) })}
          </Button>
        )}
        <InlineError message={error} />
        <Button type="submit" disabled={busy || unchanged} className="w-full md:w-auto md:self-start">
          {busy ? t("common.states.saving") : t("auth.profile.savePayout")}
        </Button>
      </form>
    </Section>
  );
}

export default ProfileSettingsPage;

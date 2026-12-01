import { useState } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { changePassword } from "@/services/authService";
import { PATHS } from "@/lib/navigation";
import { showSuccess } from "@/lib/toast";
import { useT } from "@/i18n";
import { PasswordToggle } from "@/pages/auth/AuthShell";

const MIN = 8;
const MAX = 72;

/** Change password (every role, from Profile and language). */
export function ChangePasswordPage() {
  const t = useT();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const currentError = tried && !current ? t("auth.profile.passwordRequired") : null;
  const nextError =
    tried && next.length < MIN
      ? t("auth.errors.passwordTooShort", { min: MIN })
      : tried && next.length > MAX
        ? t("auth.errors.passwordTooLong", { max: MAX })
        : tried && next === current && next
          ? t("auth.changePassword.sameAsOld")
          : null;
  const confirmError = tried && !nextError && next !== confirm ? t("auth.errors.passwordsDontMatch") : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    setError(null);
    setDone(false);
    if (!current || next.length < MIN || next.length > MAX || next === current || next !== confirm) return;
    setBusy(true);
    const result = await changePassword(current, next);
    setBusy(false);
    if (result.success) {
      setCurrent("");
      setNext("");
      setConfirm("");
      setTried(false);
      setDone(true);
      showSuccess(t("auth.changePassword.done"));
      return;
    }
    const msg = result.error ?? "";
    if (/current password|incorrect/i.test(msg)) setError(t("auth.changePassword.wrongCurrent"));
    else if (/too many/i.test(msg)) setError(t("auth.errors.tooMany"));
    else if (/reach|network|fetch/i.test(msg)) setError(t("common.errors.network"));
    else setError(t("auth.changePassword.failed"));
  };

  return (
    <div className="mx-auto w-full max-w-lg">
      <PageHeader
        title={t("auth.changePassword.title")}
        description={t("auth.changePassword.description")}
        back={{ to: PATHS.profile, label: t("auth.changePassword.back") }}
      />
      <form onSubmit={submit} noValidate className="flex flex-col gap-5 rounded-xl border border-border bg-card p-4 md:p-6">
        <Field>
          <FieldLabel>{t("auth.changePassword.current")}</FieldLabel>
          <div className="relative">
            <Input type={show ? "text" : "password"} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className="pr-12" />
            <PasswordToggle shown={show} onToggle={() => setShow((s) => !s)} />
          </div>
          {currentError && <FieldError>{currentError}</FieldError>}
        </Field>
        <Field>
          <FieldLabel>{t("auth.changePassword.new")}</FieldLabel>
          <Input type={show ? "text" : "password"} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} maxLength={MAX} />
          {nextError ? <FieldError>{nextError}</FieldError> : <FieldDescription>{t("auth.changePassword.newHint", { min: MIN })}</FieldDescription>}
        </Field>
        <Field>
          <FieldLabel>{t("auth.changePassword.confirm")}</FieldLabel>
          <Input type={show ? "text" : "password"} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          {confirmError && <FieldError>{confirmError}</FieldError>}
        </Field>
        <div role="alert" aria-live="assertive">
          {error && <p className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">{error}</p>}
          {done && <p className="rounded-lg bg-success-tint p-3 text-base font-semibold text-success-ink">{t("auth.changePassword.done")}</p>}
        </div>
        <Button type="submit" size="lg" disabled={busy} className="w-full md:w-auto md:self-start">
          {busy ? t("auth.changePassword.submitting") : t("auth.changePassword.submit")}
        </Button>
      </form>
    </div>
  );
}

export default ChangePasswordPage;

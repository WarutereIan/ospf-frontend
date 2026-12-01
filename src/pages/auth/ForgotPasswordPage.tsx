import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { IconCircleCheck } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { forgotPassword, resetPassword } from "@/services/authService";
import { useT } from "@/i18n";
import { announce } from "@/lib/announce";
import { AuthShell, PasswordToggle } from "./AuthShell";

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72; // bcrypt limit enforced by the backend

type Step = "request" | "reset" | "done";

/**
 * Two-step password reset, one screen per step:
 *  1. phone number / email → a code is sent (the answer never says whether the account exists)
 *  2. code + new password
 */
export function ForgotPasswordPage() {
  const t = useT();
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("request");
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [tried, setTried] = useState(false);

  const requestCode = async (resend = false) => {
    setError("");
    setIsLoading(true);
    const result = await forgotPassword(identifier);
    setIsLoading(false);
    if (result.success) {
      setStep("reset");
      setTried(false);
      if (resend) announce(t("auth.forgot.resent"));
    } else {
      setError(/too many/i.test(result.error ?? "") ? t("auth.errors.tooMany") : t("common.errors.network"));
    }
  };

  const cleanCode = code.replace(/\s+/g, "");
  const codeError = tried && !/^\d{6}$/.test(cleanCode) ? t("auth.forgot.codeInvalid") : null;
  const passwordError =
    tried && newPassword.length < MIN_PASSWORD_LENGTH
      ? t("auth.errors.passwordTooShort", { min: MIN_PASSWORD_LENGTH })
      : tried && newPassword.length > MAX_PASSWORD_LENGTH
        ? t("auth.errors.passwordTooLong", { max: MAX_PASSWORD_LENGTH })
        : null;
  const confirmError = tried && !passwordError && newPassword !== confirmPassword ? t("auth.errors.passwordsDontMatch") : null;

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setTried(true);
    if (!/^\d{6}$/.test(cleanCode) || newPassword.length < MIN_PASSWORD_LENGTH || newPassword.length > MAX_PASSWORD_LENGTH || newPassword !== confirmPassword) {
      return;
    }
    setIsLoading(true);
    const result = await resetPassword(identifier, cleanCode, newPassword);
    setIsLoading(false);
    if (result.success) {
      setStep("done");
      return;
    }
    const message = result.error ?? "";
    if (/too many incorrect/i.test(message)) setError(t("auth.forgot.codeBurned"));
    else if (/too many/i.test(message)) setError(t("auth.errors.tooMany"));
    else if (/code|invalid|expired/i.test(message)) setError(t("auth.forgot.codeWrong"));
    else if (/fetch|network|reach/i.test(message)) setError(t("common.errors.network"));
    else setError(t("auth.forgot.failed"));
  };

  const back = (
    <Link to="/login" className="inline-flex min-h-12 items-center px-1 font-semibold text-primary underline underline-offset-4">
      {t("auth.forgot.backToSignIn")}
    </Link>
  );

  if (step === "done") {
    return (
      <AuthShell title={t("auth.forgot.doneTitle")}>
        <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 sm:p-6">
          <p className="flex items-start gap-3 text-base font-semibold text-success-ink">
            <IconCircleCheck aria-hidden="true" className="size-6 shrink-0 text-success" />
            {t("auth.forgot.doneBody")}
          </p>
          <Button size="lg" className="w-full" onClick={() => navigate("/login", { replace: true })}>
            {t("auth.forgot.goSignIn")}
          </Button>
        </div>
      </AuthShell>
    );
  }

  if (step === "request") {
    return (
      <AuthShell title={t("auth.forgot.title")} description={t("auth.forgot.stepRequest")} footer={back}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (identifier.trim()) void requestCode();
          }}
          noValidate
          className="flex flex-col gap-5 rounded-xl border border-border bg-card p-4 sm:p-6"
        >
          <Field>
            <FieldLabel>{t("auth.forgot.identifier")}</FieldLabel>
            <Input
              type="text"
              inputMode="email"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
            />
            <FieldDescription>{t("auth.login.identifierHint")}</FieldDescription>
          </Field>
          <div role="alert" aria-live="assertive">
            {error && <p className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">{error}</p>}
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={isLoading || !identifier.trim()}>
            {isLoading ? t("auth.forgot.sending") : t("auth.forgot.send")}
          </Button>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t("auth.forgot.stepCode")} description={t("auth.forgot.sentTo", { target: identifier.trim() })} footer={back}>
      <form onSubmit={handleReset} noValidate className="flex flex-col gap-5 rounded-xl border border-border bg-card p-4 sm:p-6">
        <Field>
          <FieldLabel>{t("auth.forgot.code")}</FieldLabel>
          <Input
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={7}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^\d\s]/g, ""))}
            className="text-xl font-bold tracking-[0.3em] tabular-nums"
            required
          />
          {codeError && <FieldError>{codeError}</FieldError>}
        </Field>
        <Field>
          <FieldLabel>{t("auth.forgot.newPassword")}</FieldLabel>
          <div className="relative">
            <Input
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              maxLength={MAX_PASSWORD_LENGTH}
              className="pr-12"
              required
            />
            <PasswordToggle shown={showPassword} onToggle={() => setShowPassword((v) => !v)} />
          </div>
          {passwordError ? <FieldError>{passwordError}</FieldError> : <FieldDescription>{t("auth.forgot.newPasswordHint", { min: MIN_PASSWORD_LENGTH })}</FieldDescription>}
        </Field>
        <Field>
          <FieldLabel>{t("auth.forgot.confirmPassword")}</FieldLabel>
          <Input type={showPassword ? "text" : "password"} autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
          {confirmError && <FieldError>{confirmError}</FieldError>}
        </Field>
        <div role="alert" aria-live="assertive">
          {error && <p className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">{error}</p>}
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
          {isLoading ? t("auth.forgot.resetting") : t("auth.forgot.reset")}
        </Button>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
          <Button type="button" variant="outline" disabled={isLoading} onClick={() => void requestCode(true)}>
            {t("auth.forgot.resend")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setStep("request");
              setCode("");
              setError("");
            }}
          >
            {t("auth.forgot.changeTarget")}
          </Button>
        </div>
      </form>
    </AuthShell>
  );
}

import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { useAuth } from "@/contexts/AuthContext";
import { homePathForRole } from "@/lib/navigation";
import { USSD_CODE, telHref } from "@/lib/config";
import { useT } from "@/i18n";
import { AuthShell, PasswordToggle } from "./AuthShell";

/** Sign in with phone (07…, +254…) or email and password. Errors are announced. */
export function LoginPage() {
  const t = useT();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { login, isAuthenticated, isLoading: isAuthLoading, role } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!identifier.trim() || !password) {
      setError(t("auth.login.required"));
      return;
    }
    setIsLoading(true);
    try {
      const result = await login(identifier, password);
      // On success AuthContext holds the user and the redirect below runs.
      if (!result.success) {
        const status = result.status;
        if (status === 429) setError(t("auth.errors.tooMany"));
        else if (status === 0 || status === undefined) setError(t("common.errors.network"));
        else if (/suspended|inactive/i.test(result.error ?? "")) setError(t("auth.errors.accountBlocked"));
        else if (status === 401 || status === 400) setError(t("auth.errors.wrongDetails"));
        else setError(t("common.errors.generic"));
      }
    } catch {
      setError(t("common.errors.generic"));
    } finally {
      setIsLoading(false);
    }
  };

  // Already signed in (cookie session restored): go to the role's home.
  if (!isAuthLoading && isAuthenticated) {
    return <Navigate to={homePathForRole(role)} replace />;
  }

  return (
    <AuthShell
      title={t("auth.login.welcome")}
      description={t("auth.login.description")}
      footer={
        <>
          <p>
            {t("auth.login.noAccount")}{" "}
            <Link to="/register" className="inline-flex min-h-12 items-center px-1 font-semibold text-primary underline underline-offset-4">
              {t("auth.login.howToJoin")}
            </Link>
          </p>
          <p className="text-muted-foreground">
            <a href={telHref(USSD_CODE)} className="inline-flex min-h-12 items-center text-foreground underline underline-offset-4">
              {t("auth.login.ussd", { code: USSD_CODE })}
            </a>
          </p>
          <p>
            <Link to="/help" className="inline-flex min-h-12 items-center font-semibold text-primary underline underline-offset-4">
              {t("common.nav.help")}
            </Link>
          </p>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5 rounded-xl border border-border bg-card p-4 sm:p-6">
        <Field>
          <FieldLabel>{t("auth.login.identifier")}</FieldLabel>
          <Input
            type="text"
            inputMode="email"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
          />
          <FieldDescription>{t("auth.login.identifierHint")}</FieldDescription>
        </Field>
        <Field>
          <FieldLabel>{t("auth.login.password")}</FieldLabel>
          <div className="relative">
            <Input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              className="pr-12"
              required
            />
            <PasswordToggle shown={showPassword} onToggle={() => setShowPassword((p) => !p)} />
          </div>
        </Field>
        {/* Always-present live region so the error is announced when it appears. */}
        <div role="alert" aria-live="assertive">
          {error && <p className="rounded-lg bg-destructive-tint p-3 text-base font-semibold text-destructive-ink">{error}</p>}
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
          {isLoading ? t("auth.login.submitting") : t("auth.login.submit")}
        </Button>
        <Link to="/forgot-password" className="inline-flex min-h-12 items-center justify-center text-base font-semibold text-primary underline-offset-4 hover:underline">
          {t("auth.login.forgot")}
        </Link>
      </form>
    </AuthShell>
  );
}

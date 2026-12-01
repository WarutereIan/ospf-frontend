import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { IconArrowLeft, IconCheck, IconPhone, IconMail, IconEye, IconEyeOff } from "@tabler/icons-react";
import { forgotPassword, resetPassword } from "@/services/authService";

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72; // bcrypt limit enforced by the backend

type Step = "request" | "reset" | "done";

/**
 * Two-step password reset:
 *  1. request a code for a phone number / email (generic response, no enumeration)
 *  2. enter the code + new password
 */
export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("request");
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const requestCode = async () => {
    setError("");
    setCode("");
    setIsLoading(true);
    const result = await forgotPassword(identifier);
    setIsLoading(false);
    if (result.success) {
      setInfo(result.message ?? "");
      setStep("reset");
    } else {
      setError(result.error || "Something went wrong. Please try again.");
    }
  };

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    await requestCode();
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!/^\d{6}$/.test(code.replace(/\s+/g, ""))) {
      setError("Enter the 6-digit code you received.");
      return;
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH || newPassword.length > MAX_PASSWORD_LENGTH) {
      setError(`New password must be ${MIN_PASSWORD_LENGTH}-${MAX_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    setIsLoading(true);
    const result = await resetPassword(identifier, code, newPassword);
    setIsLoading(false);
    if (result.success) {
      setStep("done");
    } else {
      const message = result.error || "Could not reset your password. Check the code and try again.";
      // After 5 wrong tries the code is burned: the user must request a new one.
      setError(/too many incorrect attempts/i.test(message) ? `${message} Request a new code with "Resend code".` : message);
    }
  };

  const passwordToggle = (
    <button
      type="button"
      onClick={() => setShowPassword((v) => !v)}
      className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground hover:text-foreground"
      aria-label={showPassword ? "Hide password" : "Show password"}
    >
      {showPassword ? <IconEyeOff className="h-4 w-4" /> : <IconEye className="h-4 w-4" />}
    </button>
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold">Reset your password</CardTitle>
          <CardDescription>
            {step === "request" &&
              "Enter your phone number or email address and we'll send you a reset code."}
            {step === "reset" && "Enter the code we sent you and choose a new password."}
            {step === "done" && "Your password has been reset."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {step === "done" && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 p-4 dark:border-green-800 dark:bg-green-950/30">
                <IconCheck className="mt-0.5 h-5 w-5 flex-shrink-0 text-success" />
                <p className="text-sm font-medium text-green-800 dark:text-green-200">
                  Password updated. You can now sign in with your new password.
                </p>
              </div>
              <Button className="w-full" onClick={() => navigate("/login", { replace: true })}>
                Go to sign in
              </Button>
            </div>
          )}

          {step === "request" && (
            <form onSubmit={handleRequest} className="space-y-4">
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="identifier">Phone number or email</FieldLabel>
                  <div className="relative">
                    <Input
                      id="identifier"
                      type="text"
                      autoComplete="username"
                      placeholder="+254 7XX XXX XXX or email@example.com"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      required
                      className="pl-10"
                    />
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">
                      {identifier.includes("@") ? (
                        <IconMail className="h-4 w-4" />
                      ) : (
                        <IconPhone className="h-4 w-4" />
                      )}
                    </div>
                  </div>
                </Field>
                {error && (
                  <div role="alert" className="text-sm text-destructive bg-destructive/10 p-3 rounded-lg">
                    {error}
                  </div>
                )}
                <Button type="submit" className="w-full" disabled={isLoading || !identifier.trim()}>
                  {isLoading ? "Sending..." : "Send reset code"}
                </Button>
              </FieldGroup>
            </form>
          )}

          {step === "reset" && (
            <form onSubmit={handleReset} className="space-y-4">
              <FieldGroup>
                <div className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
                  {info ||
                    "If an account exists for these details, a reset code has been sent by SMS or email."}
                  <div className="mt-1 text-sm">
                    Sent to: <span className="font-medium text-foreground">{identifier.trim()}</span>
                  </div>
                </div>
                <Field>
                  <FieldLabel htmlFor="code">Reset code</FieldLabel>
                  <Input
                    id="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="6-digit code"
                    maxLength={6}
                    pattern="\d{6}"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="new-password">New password</FieldLabel>
                  <div className="relative">
                    <Input
                      id="new-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      minLength={MIN_PASSWORD_LENGTH}
                      maxLength={MAX_PASSWORD_LENGTH}
                      required
                      className="pr-10"
                    />
                    {passwordToggle}
                  </div>
                </Field>
                <Field>
                  <FieldLabel htmlFor="confirm-password">Confirm new password</FieldLabel>
                  <Input
                    id="confirm-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </Field>
                {error && (
                  <div role="alert" className="text-sm text-destructive bg-destructive/10 p-3 rounded-lg">
                    {error}
                  </div>
                )}
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? "Resetting..." : "Reset password"}
                </Button>
                <div className="flex justify-between text-sm">
                  <button
                    type="button"
                    className="text-muted-foreground hover:text-primary-hover"
                    onClick={() => {
                      setStep("request");
                      setCode("");
                      setError("");
                    }}
                  >
                    Use different details
                  </button>
                  <button
                    type="button"
                    className="text-primary hover:underline disabled:opacity-50"
                    disabled={isLoading}
                    onClick={requestCode}
                  >
                    Resend code
                  </button>
                </div>
              </FieldGroup>
            </form>
          )}

          {step !== "done" && (
            <div className="mt-4 text-center">
              <Link
                to="/login"
                className="inline-flex items-center text-sm text-muted-foreground hover:text-primary-hover"
              >
                <IconArrowLeft className="mr-1 h-3 w-3" />
                Back to sign in
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

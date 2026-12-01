import { useState } from "react";
import { Navigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Link } from "react-router-dom";
import { IconEye, IconEyeOff } from "@tabler/icons-react";
import { useAuth } from "@/contexts/AuthContext";
import { homePathForRole } from "@/lib/navigation";
import { LanguageSwitch } from "@/components/i18n/LanguageSwitch";

export function LoginPage() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { login, isAuthenticated, isLoading: isAuthLoading, role } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const result = await login(identifier, password);

      // On success the user is set in AuthContext and the redirect below runs.
      if (!result.success) {
        setError(result.error || "Invalid credentials.");
      }
    } catch (err) {
      setError("An error occurred during login. Please try again.");
      console.error("Login error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  // Already signed in (cookie session restored): go to the dashboard instead of
  // showing the form or clearing local state.
  if (!isAuthLoading && isAuthenticated) {
    return <Navigate to={homePathForRole(role)} replace />;
  }

  return (
    <main id="main-content" className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background p-4">
      <div className="flex w-full max-w-md justify-end">
        <LanguageSwitch />
      </div>
      <Card className="w-full max-w-md">
          <CardHeader className="space-y-1">
            <h1 className="text-2xl font-bold">Welcome back</h1>
            <CardDescription>
              Sign in to your OFSP Marketplace account
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="identifier">Phone Number or Email</FieldLabel>
                  <Input
                    id="identifier"
                    type="text"
                    placeholder="+254 7XX XXX XXX or name@example.com"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    autoComplete="username"
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="password">Password</FieldLabel>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pr-10"
                      required
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-full px-3 text-muted-foreground hover:text-foreground"
                      onClick={() => setShowPassword((p) => !p)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <IconEyeOff className="h-4 w-4" /> : <IconEye className="h-4 w-4" />}
                    </Button>
                  </div>
                </Field>
                {/* Always-present live region so the error is announced when it appears. */}
                <div role="alert" aria-live="assertive">
                  {error && (
                    <p className="text-base font-semibold text-destructive-ink bg-destructive-tint p-3 rounded-lg">
                      {error}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-end">
                  <Link
                    to="/forgot-password"
                    className="text-sm text-primary hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? "Signing in..." : "Sign In"}
                </Button>
              </FieldGroup>
            </form>
          </CardContent>
        </Card>
    </main>
  );
}

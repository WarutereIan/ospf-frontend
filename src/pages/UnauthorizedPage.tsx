import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Shown when the signed-in account has a role this app doesn't support,
 * instead of silently treating it as a farmer.
 */
export function UnauthorizedPage() {
  const { logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <div className="mx-auto mb-4 text-5xl font-bold text-muted-foreground">403</div>
          <CardTitle className="text-2xl">Access not available</CardTitle>
          <CardDescription>
            Your account type is not supported by this app. Please contact the platform
            administrator for help.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isAuthenticated ? (
            <Button className="w-full" onClick={handleSignOut}>
              Sign out
            </Button>
          ) : (
            <Button className="w-full" onClick={() => navigate("/login")}>
              Go to sign in
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

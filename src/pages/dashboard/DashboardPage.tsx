import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { homePathForRole } from "@/lib/navigation";

/** /dashboard → the role's landing route (DESIGN.md "Routes"). */
export function DashboardPage() {
  const { role } = useAuth();
  // Unknown / missing role: homePathForRole returns /unauthorized, never a farmer page.
  return <Navigate to={homePathForRole(role)} replace />;
}

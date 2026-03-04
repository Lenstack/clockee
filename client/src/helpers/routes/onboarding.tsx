import { useSession } from "@/contexts/session-context";
import { Navigate, Outlet, useParams } from "react-router";

export const RequireOnboarding = () => {
  const { session, isLoading } = useSession();
  const { org } = useParams();

  if (isLoading) return null;

  if (!session?.organization?.onboarding_completed) {
    return <Navigate to={`/${org}/onboarding`} replace />;
  }

  return <Outlet />;
};

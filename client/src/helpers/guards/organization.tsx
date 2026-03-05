import { useSession } from "@/contexts/session-context";
import { Navigate, Outlet, useLocation, useParams } from "react-router";

export const OrganizationGuard = () => {
  const { session, isLoading } = useSession();
  const { org: orgSlug } = useParams();
  const location = useLocation();

  if (isLoading) return null;

  const currentOrg = session?.organizations?.find((o) => o.slug === orgSlug);

  const isOnboardingComplete = currentOrg?.onboarding_completed;
  const isSubscribed = !!currentOrg?.subscription;

  if (!currentOrg) return <Navigate to="/orgs" replace />;
  if (!isOnboardingComplete && !location.pathname.includes("/onboarding")) {
    return <Navigate to={`/${orgSlug}/onboarding`} replace />;
  }
  if (
    isOnboardingComplete &&
    !isSubscribed &&
    !location.pathname.includes("/subscribe")
  ) {
    return <Navigate to={`/${orgSlug}/subscribe`} replace />;
  }

  return <Outlet />;
};

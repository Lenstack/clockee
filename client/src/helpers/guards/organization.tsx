import { useSession } from "@/contexts/session-context";
import { Navigate, Outlet, useLocation, useParams } from "react-router";

export const OrganizationGuard = () => {
  const { session, isLoading } = useSession();
  const { org: orgSlug } = useParams();
  const location = useLocation();

  if (isLoading) return null;

  const org = session?.organizations?.find((o) => o.slug === orgSlug);

  if (!org) return <Navigate to="/orgs" replace />;

  const isComplete = org.onboarding_completed;
  const isSubscribed = !!org.subscription;

  if (!isComplete && !location.pathname.includes("/onboarding")) {
    return <Navigate to={`/${orgSlug}/onboarding`} replace />;
  }

  if (
    isComplete &&
    !isSubscribed &&
    !location.pathname.includes("/subscribe")
  ) {
    return <Navigate to={`/${orgSlug}/subscribe`} replace />;
  }

  return <Outlet />;
};

import { useSession } from "@/contexts/session-context";
import { Navigate, Outlet, useParams } from "react-router";

export const RequireOnboarding = () => {
  const { session, isLoading } = useSession();
  const { org: orgSlug } = useParams();

  if (isLoading) return null;

  if (
    !session?.organizations?.find((org) => org.slug === orgSlug)
      ?.onboarding_completed
  ) {
    return <Navigate to={`/${orgSlug}/onboarding`} replace />;
  }

  return <Outlet />;
};

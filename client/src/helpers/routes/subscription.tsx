import { useSession } from "@/contexts/session-context";
import { Navigate, Outlet, useParams } from "react-router";

export const RequireSubscription = () => {
  const { session, isLoading } = useSession();
  const { org: orgSlug } = useParams();

  if (isLoading) return null;

  const active =
    session?.organizations?.find((org) => org.slug === orgSlug)?.subscription
      .status === "active" ||
    session?.organizations?.find((org) => org.slug === orgSlug)?.subscription
      .status === "trialing";

  if (!active) {
    return <Navigate to={`/${orgSlug}/subscribe`} replace />;
  }

  return <Outlet />;
};

import { useSession } from "@/contexts/session-context";
import { Navigate, Outlet, useParams } from "react-router";

export const RequireSubscription = () => {
  const { session, isLoading } = useSession();
  const { org } = useParams();

  if (isLoading) return null;

  const active =
    session?.subscription?.status === "active" ||
    session?.subscription?.status === "trialing";

  if (!active) {
    return <Navigate to={`/${org}/subscribe`} replace />;
  }

  return <Outlet />;
};

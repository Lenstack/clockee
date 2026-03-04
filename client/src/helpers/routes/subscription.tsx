import { Navigate, Outlet, useParams } from "react-router";
import { useGetMe } from "@/hooks/use-me";

export const RequireSubscription = () => {
  const { org } = useParams<{ org: string }>();
  const { data } = useGetMe();

  if (!data?.session.subscription) {
    return <Navigate to={`/${org}/subscribe`} replace />;
  }

  const { subscription } = data.session;

  /**
   * Adjust this depending on your API shape.
   * Common patterns:
   * - organization.subscription_status === "active"
   * - organization.subscription?.status === "active"
   * - organization.plan !== "free"
   */

  const hasActiveSubscription =
    subscription.status === "active" || subscription.status === "trialing";

  if (!hasActiveSubscription) {
    return <Navigate to={`/${org}/subscribe`} replace />;
  }

  return <Outlet />;
};

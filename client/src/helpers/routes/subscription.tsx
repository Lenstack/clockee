import { Navigate, Outlet, useParams } from "react-router";
import { useGetMe } from "@/hooks/use-me";

export const RequireSubscription = () => {
  const { org } = useParams<{ org: string }>();
  const { data, isLoading } = useGetMe();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Loading...
      </div>
    );
  }

  if (!data) {
    return <Navigate to="/sign-in" replace />;
  }

  const { subscription } = data.session;

  /**
   * Adjust this depending on your API shape.
   * Common patterns:
   * - organization.subscription_status === "active"
   * - organization.subscription?.status === "active"
   * - organization.plan !== "free"
   */

  const hasActiveSubscription = subscription.status === "active";

  if (!hasActiveSubscription) {
    return <Navigate to={`/${org}/subscribe`} replace />;
  }

  return <Outlet />;
};

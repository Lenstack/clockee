import { Navigate, Outlet, useParams } from "react-router";
import { useGetMe } from "@/hooks/use-me";
import { PRIVATE_ROUTES } from "@/constants/routes";

export const RequireOnboarding = () => {
  const { org } = useParams<{ org: string }>();
  const { data } = useGetMe();

  if (!data?.session.organization) {
    return <Navigate to={PRIVATE_ROUTES.ORGS} replace />;
  }

  const { organization } = data.session;

  if (!organization.onboarding_completed) {
    return <Navigate to={`/${org}/onboarding`} replace />;
  }

  return <Outlet />;
};

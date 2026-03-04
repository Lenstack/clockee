import { Navigate, Outlet, useParams } from "react-router";
import { useGetMe } from "@/hooks/use-me";
import { PUBLIC_ROUTES } from "@/constants/routes";

export const RequireOnboarding = () => {
  const { org } = useParams<{ org: string }>();
  const { data, isLoading } = useGetMe();

  if (isLoading) return null;

  if (!data) {
    return <Navigate to={PUBLIC_ROUTES.SIGN_IN} replace />;
  }

  const { organization } = data.session;

  if (!organization.onboarding_completed) {
    return <Navigate to={`/${org}/onboarding`} replace />;
  }

  return <Outlet />;
};

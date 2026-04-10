import { PRIVATE_ROUTES } from "@/constants/routes";
import { useGetOrganization } from "@/hooks/use-organizations";
import { $currentOrganizationId } from "@/stores/(organization)/organization.store";
import { useStore } from "@nanostores/react";
import { Navigate, Outlet, useParams } from "react-router";

export const OrganizationGuard = () => {
  const { organization } = useParams<{ organization: string }>();
  const currentOrganizationId = useStore($currentOrganizationId);
  const { data } = useGetOrganization(currentOrganizationId);

  if (data && !data.onboarding_completed) {
    return <Navigate to={`/${organization}${PRIVATE_ROUTES.ONBOARDING}`} />;
  }

  return <Outlet />;
};

import { PRIVATE_ROUTES } from "@/constants/routes";
import { $currentOrganizationId } from "@/stores/(organization)/organization.store";
import { useStore } from "@nanostores/react";
import { Navigate, Outlet, useParams } from "react-router";

export const OrganizationGuard = () => {
  const { organization } = useParams<{ organization: string }>();
  const currentOrganizationId = useStore($currentOrganizationId);

  if (organization !== currentOrganizationId) {
    return <Navigate to={PRIVATE_ROUTES.ORGANIZATIONS} replace />;
  }

  return <Outlet />;
};

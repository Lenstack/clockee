import { Navigate, Outlet, useLocation } from "react-router";
import { useMe } from "@/hooks/use-auth";
import { PRIVATE_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";

export function RequireAuth() {
  const location = useLocation();
  const { data, isLoading } = useMe();

  if (isLoading) return null;

  if (!data?.user) {
    return (
      <Navigate
        to={PUBLIC_ROUTES.SIGN_IN}
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  return <Outlet />;
}

export function RequireGuest() {
  const location = useLocation();
  const { data, isLoading } = useMe();

  if (isLoading) return null;

  if (data?.user) {
    return (
      <Navigate
        to={PRIVATE_ROUTES.ORGANIZATIONS}
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  return <Outlet />;
}

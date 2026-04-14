/**
 * Auth Guard Components
 *
 * Internal components only — not exported for use outside the guard.
 * Kept in a separate file so Fast Refresh works correctly.
 */

import { useStore } from "@nanostores/react";
import { Navigate, Outlet } from "react-router";
import { $isAuthenticated, $isLoading } from "@/stores/auth.store";
import { PRIVATE_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";

export function RequireAuth() {
  const isAuthenticated = useStore($isAuthenticated);
  const isLoading = useStore($isLoading);

  if (isLoading) return null;

  if (!isAuthenticated) {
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
  const isAuthenticated = useStore($isAuthenticated);
  const isLoading = useStore($isLoading);

  if (isLoading) return null;

  if (isAuthenticated) {
    return <Navigate to={PRIVATE_ROUTES.ORGANIZATIONS} replace />;
  }

  return <Outlet />;
}

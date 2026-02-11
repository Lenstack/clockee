import { Navigate, Outlet } from "react-router";
import { useStore } from "@nanostores/react";
import { $isAuthenticated } from "@/stores/(auth)/auth";
import { PUBLIC_ROUTES } from "@/constants/routes";

export function ProtectedRoute() {
  const isAuthenticated = useStore($isAuthenticated);

  if (!isAuthenticated) {
    return <Navigate to={PUBLIC_ROUTES.SIGN_IN} replace />;
  }

  return <Outlet />;
}

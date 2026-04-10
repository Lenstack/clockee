import { PUBLIC_ROUTES } from "@/constants/routes";
import { $isAuthenticated } from "@/stores/(auth)/auth";
import { useStore } from "@nanostores/react";
import { Navigate, Outlet } from "react-router";

export const ProtectedRouteGuard = () => {
  const isAuthenticated = useStore($isAuthenticated);

  if (!isAuthenticated) {
    return <Navigate to={PUBLIC_ROUTES.SIGN_IN} replace />;
  }

  return <Outlet />;
};

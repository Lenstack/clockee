import { Navigate, Outlet } from "react-router";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { useSession } from "@/contexts/session-context";

export const ProtectedRouteGuard = () => {
  const { session, isLoading } = useSession();

  if (isLoading) return <div></div>;

  if (!session) {
    return <Navigate to={PUBLIC_ROUTES.SIGN_IN} replace />;
  }

  return <Outlet />;
};

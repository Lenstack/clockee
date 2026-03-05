import { Navigate, Outlet } from "react-router";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { useSession } from "@/contexts/session-context";
import { Empty, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";

export const ProtectedRouteGuard = () => {
  const { session, isLoading } = useSession();

  if (isLoading)
    return (
      <Empty className="h-screen flex justify-center items-center">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Spinner />
          </EmptyMedia>
        </EmptyHeader>
      </Empty>
    );

  if (!session) {
    return <Navigate to={PUBLIC_ROUTES.SIGN_IN} replace />;
  }

  return <Outlet />;
};

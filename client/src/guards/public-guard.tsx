/**
 * Public Guard
 *
 * Redirects authenticated users away from public/auth pages.
 * Used for routes like /auth/sign-in, /auth/sign-up that should
 * only be accessible to unauthenticated users.
 */

import { Navigate } from "react-router";
import { useStore } from "@nanostores/react";
import { $isAuthenticated, $authHydrated } from "@/stores/auth.store";
import { Spinner } from "@/components/ui/spinner";

interface PublicGuardProps {
  /** Content to render if not authenticated */
  children: React.ReactNode;
  /** Path to redirect to when authenticated (default: /dashboard) */
  authenticatedPath?: string;
}

/**
 * Public Guard Component
 *
 * Protects public/auth routes by redirecting authenticated users.
 * - If user is authenticated, redirects to dashboard
 * - Shows loading spinner while auth state is being hydrated
 *
 * @param props - Guard configuration
 * @returns Public content or redirect
 */
export const PublicGuard = ({
  children,
  authenticatedPath = "/:organizationId/dashboard",
}: PublicGuardProps) => {
  const isAuthenticated = useStore($isAuthenticated);
  const isHydrated = useStore($authHydrated);

  // Show loading while auth state is being determined
  if (!isHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  // Redirect to dashboard if user is already authenticated
  if (isAuthenticated) {
    return <Navigate to={authenticatedPath} replace />;
  }

  // Render public content
  return <>{children}</>;
};

/**
 * Public Route Component
 *
 * Higher-order component for public routes.
 * Use this to wrap auth page components that should redirect when authenticated.
 *
 * @param Component - Page component to wrap
 * @returns Public page component
 */
// eslint-disable-next-line react-refresh/only-export-components -- HOC pattern
export function withPublicGuard<P extends object>(
  Component: React.ComponentType<P>,
): React.ComponentType<P> {
  return function PublicComponent(props: P) {
    return (
      <PublicGuard>
        <Component {...props} />
      </PublicGuard>
    );
  };
}

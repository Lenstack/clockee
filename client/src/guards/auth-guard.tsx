/**
 * Auth Guard
 *
 * Phase 2: Placeholder implementation
 * Protects routes by checking authentication state
 *
 * TODO: Implement real authentication check and redirect logic
 */

import { Navigate } from "react-router";
import { useStore } from "@nanostores/react";
import { $isAuthenticated, $authHydrated } from "@/stores/auth.store";
import { Spinner } from "@/components/ui/spinner";

interface AuthGuardProps {
  /** Content to render if authenticated */
  children: React.ReactNode;
  /** Whether to redirect to sign-in when not authenticated (default: true) */
  requireAuth?: boolean;
  /** Whether to redirect to dashboard when already authenticated (default: false) */
  redirectIfAuthenticated?: boolean;
  /** Path to redirect to when not authenticated (default: /auth/sign-in) */
  signInPath?: string;
  /** Path to redirect to when already authenticated (default: /dashboard) */
  authenticatedPath?: string;
}

/**
 * Auth Guard Component
 *
 * Protects routes by checking authentication state.
 * - If requireAuth is true and user is not authenticated, redirects to sign-in
 * - If redirectIfAuthenticated is true and user is authenticated, redirects to dashboard
 * - Shows loading spinner while auth state is being hydrated
 *
 * @param props - Guard configuration
 * @returns Protected content or redirect
 *
 * TODO: Implement real authentication check
 * TODO: Add feature flag support
 */
export const AuthGuard = ({
  children,
  requireAuth = true,
  redirectIfAuthenticated = false,
  signInPath = "/auth/sign-in",
  authenticatedPath = "/:organizationId/dashboard",
}: AuthGuardProps) => {
  const isAuthenticated = useStore($isAuthenticated);
  const isHydrated = useStore($authHydrated);

  // Show loading while auth state is being determined
  // TODO: Replace with proper skeleton loader
  if (!isHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  // Redirect to sign-in if auth is required but user is not authenticated
  if (requireAuth && !isAuthenticated) {
    return <Navigate to={signInPath} replace />;
  }

  // Redirect to dashboard if user is already authenticated
  if (redirectIfAuthenticated && isAuthenticated) {
    return <Navigate to={authenticatedPath} replace />;
  }

  // Render protected content
  return <>{children}</>;
};

/**
 * Protected Route Component
 *
 * Higher-order component for protecting routes.
 * Use this to wrap page components that require authentication.
 *
 * @param Component - Page component to protect
 * @returns Protected page component
 *
 * TODO: Add role-based access control
 */
// eslint-disable-next-line react-refresh/only-export-components -- HOC pattern
export function withAuthGuard<P extends object>(
  Component: React.ComponentType<P>,
): React.ComponentType<P> {
  return function ProtectedComponent(props: P) {
    return (
      <AuthGuard requireAuth>
        <Component {...props} />
      </AuthGuard>
    );
  };
}

/**
 * Auth guard helper for protecting routes
 * Wraps route elements with AuthGuard
 */
export const authGuard = {
  /**
   * Protect an array of route objects by wrapping their elements with AuthGuard
   * @param routes - Array of route objects
   * @returns Routes with protected elements
   */
  protect: (routes: any[]) => {
    return routes.map((route) => ({
      ...route,
      element: route.element ? (
        <AuthGuard requireAuth>{route.element}</AuthGuard>
      ) : undefined,
      children: route.children ? authGuard.protect(route.children) : undefined,
    }));
  },
};

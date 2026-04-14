import type { RouteObject } from "react-router";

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
  authenticatedPath = "/dashboard",
}: AuthGuardProps) => {
  return <>{children}</>;
};

export const authGuard = {
  protect: (routes: RouteObject[]) => {
    return routes.map((route) => ({
      ...route,
      element: route.element ? (
        <AuthGuard requireAuth>{route.element}</AuthGuard>
      ) : undefined,
      children: route.children ? authGuard.protect(route.children) : undefined,
    }));
  },
};

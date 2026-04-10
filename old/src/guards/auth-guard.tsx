/**
 * Authentication Guard
 * 
 * Protects routes that require authentication.
 * Redirects unauthenticated users to sign-in page.
 * 
 * Usage:
 *   <Route element={<AuthGuard />}>
 *     <Route path="dashboard" element={<DashboardPage />} />
 *   </Route>
 */

import { Navigate, Outlet, useLocation } from 'react-router';
import { useStore } from '@nanostores/react';
import { $isAuthenticated } from '@/stores/(auth)/auth';
import { PUBLIC_ROUTES } from '@/constants/routes';
import { Spinner } from '@/components/ui/spinner';

interface AuthGuardProps {
  /** Redirect URL after successful auth (default: /organizations) */
  redirectTo?: string;
  /** URL to redirect unauthenticated users to (default: /sign-in) */
  signInUrl?: string;
}

export const AuthGuard = ({
  redirectTo = '/organizations',
  signInUrl = PUBLIC_ROUTES.SIGN_IN,
}: AuthGuardProps) => {
  const isAuthenticated = useStore($isAuthenticated);
  const location = useLocation();

  // Show loading spinner while checking auth state
  if (isAuthenticated === undefined || isAuthenticated === null) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  // Redirect to sign-in if not authenticated
  if (!isAuthenticated) {
    return (
      <Navigate
        to={signInUrl}
        state={{ from: location.pathname + location.search }}
        replace
      />
    );
  }

  // User is authenticated - render child routes
  return <Outlet />;
};

/**
 * Redirect to dashboard if already authenticated
 * Use for public routes like sign-in, sign-up
 * 
 * Usage:
 *   <Route element={<AuthRedirectGuard />}>
 *     <Route path="sign-in" element={<SignInPage />} />
 *   </Route>
 */
export const AuthRedirectGuard = ({
  redirectUrl = '/organizations',
  children,
}: {
  redirectUrl?: string;
  children: React.ReactNode;
}) => {
  const isAuthenticated = useStore($isAuthenticated);

  if (isAuthenticated) {
    return <Navigate to={redirectUrl} replace />;
  }

  return <>{children}</>;
};

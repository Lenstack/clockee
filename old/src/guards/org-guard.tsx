/**
 * Organization Guard
 * 
 * Protects routes that require an active organization context.
 * Redirects users to organization selection if no org is selected.
 * 
 * Usage:
 *   <Route element={<OrgGuard />}>
 *     <Route path=":organization/dashboard" element={<DashboardPage />} />
 *   </Route>
 */

import { Navigate, Outlet, useParams } from 'react-router';
import { useCurrentOrg } from '@/contexts/current-org-context';
import { Spinner } from '@/components/ui/spinner';
import { PRIVATE_ROUTES } from '@/constants/routes';

interface OrgGuardProps {
  /** Redirect URL if no org selected (default: /organizations) */
  redirectTo?: string;
}

export const OrgGuard = ({ redirectTo = PRIVATE_ROUTES.ORGANIZATIONS }: OrgGuardProps) => {
  const { organization: orgSlug } = useParams<{ organization: string }>();
  const { org, isLoading } = useCurrentOrg();

  // Show loading while fetching organization
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  // No organization in URL - redirect to org selection
  if (!orgSlug) {
    return <Navigate to={redirectTo} replace />;
  }

  // Organization exists - render child routes
  return <Outlet />;
};

/**
 * Organization Access Guard
 * 
 * Checks if user has access to the current organization.
 * Redirects if user doesn't have permission to access this org.
 * 
 * Usage:
 *   <Route element={<OrgAccessGuard minRole="member" />}>
 *     <Route path=":organization/dashboard" element={<DashboardPage />} />
 *   </Route>
 */
export const OrgAccessGuard = ({
  minRole = 'viewer',
  redirectTo = PRIVATE_ROUTES.ORGANIZATIONS,
}: {
  minRole?: 'viewer' | 'member' | 'admin' | 'owner';
  redirectTo?: string;
}) => {
  const { hasRole } = useCurrentOrg();

  if (!hasRole(minRole)) {
    return <Navigate to={redirectTo} replace />;
  }

  return <Outlet />;
};

/**
 * Permission Guard
 * 
 * Protects routes based on user permissions within an organization.
 * Redirects users without required permissions to 403 or dashboard.
 * 
 * Usage:
 *   <Route element={<PermissionGuard permission="billing:manage" />}>
 *     <Route path="billing" element={<BillingPage />} />
 *   </Route>
 */

import { Navigate, Outlet } from 'react-router';
import { useCurrentOrg } from '@/contexts/current-org-context';
import { Spinner } from '@/components/ui/spinner';

interface PermissionGuardProps {
  /** Required permission to access route */
  permission: string;
  /** Redirect URL if permission denied (default: /403 or dashboard) */
  fallbackPath?: string;
  /** Custom message to show (optional) */
  message?: string;
}

export const PermissionGuard = ({
  permission,
  fallbackPath,
  message,
}: PermissionGuardProps) => {
  const { org, isLoading, hasPermission } = useCurrentOrg();

  // Show loading while fetching organization
  if (isLoading || !org) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  // Check if user has permission
  const userHasPermission = hasPermission(permission);

  if (!userHasPermission) {
    // Redirect to fallback or show 403
    const redirectPath = fallbackPath || '/403';
    return <Navigate to={redirectPath} replace />;
  }

  // Permission granted - render child routes
  return <Outlet />;
};

/**
 * Role-Based Guard
 * 
 * Protects routes based on user role hierarchy.
 * Requires minimum role level (owner > admin > member > viewer).
 * 
 * Usage:
 *   <Route element={<RoleGuard minRole="admin" />}>
 *     <Route path="members" element={<MembersPage />} />
 *   </Route>
 */
export const RoleGuard = ({
  minRole,
  fallbackPath,
}: {
  minRole: 'viewer' | 'member' | 'admin' | 'owner';
  fallbackPath?: string;
}) => {
  const { org, isLoading, hasRole } = useCurrentOrg();

  // Show loading while fetching organization
  if (isLoading || !org) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  // Check if user has required role or higher
  const userHasRole = hasRole(minRole);

  if (!userHasRole) {
    // Redirect to fallback or dashboard
    const redirectPath = fallbackPath || `/${org.id}/dashboard`;
    return <Navigate to={redirectPath} replace />;
  }

  // Role requirement met - render child routes
  return <Outlet />;
};

/**
 * Owner-Only Guard
 * 
 * Protects routes that require owner role.
 * Common use case: billing management, organization deletion.
 * 
 * Usage:
 *   <Route element={<OwnerGuard />}>
 *     <Route path="billing" element={<BillingPage />} />
 *   </Route>
 */
export const OwnerGuard = ({ fallbackPath }: { fallbackPath?: string }) => {
  return <RoleGuard minRole="owner" fallbackPath={fallbackPath} />;
};

/**
 * Admin-Or-Owner Guard
 * 
 * Protects routes that require admin or owner role.
 * Common use case: member management, settings.
 * 
 * Usage:
 *   <Route element={<AdminGuard />}>
 *     <Route path="members" element={<MembersPage />} />
 *   </Route>
 */
export const AdminGuard = ({ fallbackPath }: { fallbackPath?: string }) => {
  return <RoleGuard minRole="admin" fallbackPath={fallbackPath} />;
};

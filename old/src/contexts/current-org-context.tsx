/**
 * Current Organization Context
 * 
 * Provides organization context to all components within the provider.
 * Includes org metadata, user role, permissions, and org switching logic.
 * 
 * Usage:
 *   <CurrentOrgProvider>
 *     <YourApp />
 *   </CurrentOrgProvider>
 * 
 *   const { org, isLoading, switchOrg } = useCurrentOrg();
 */

import { createContext, useContext, useEffect, useCallback } from 'react';
import { useStore } from '@nanostores/react';
import { useParams, useNavigate } from 'react-router';
import {
  $currentOrg,
  $currentOrganizationId,
  setCurrentOrg,
  clearCurrentOrg,
  type OrgContext,
} from '@/stores/(organization)/current-org.store';
import { useGetOrganization } from '@/hooks/use-organizations';
import { useSwitchOrganization } from '@/hooks/use-organizations';
import type { QueryClient } from '@tanstack/react-query';

/**
 * Context value shape
 */
export interface CurrentOrgContextValue {
  /** Current organization object (null if not set) */
  org: OrgContext | null;
  /** Organization ID (empty string if not set) */
  orgId: string;
  /** Loading state */
  isLoading: boolean;
  /** Error state */
  error: Error | null;
  /** Switch to a different organization */
  switchOrg: (orgId: string) => void;
  /** Clear current organization */
  clearOrg: () => void;
  /** Check if user has permission */
  hasPermission: (permission: string) => boolean;
  /** Check if user has role or higher */
  hasRole: (role: OrgContext['role']) => boolean;
}

const CurrentOrgContext = createContext<CurrentOrgContextValue | null>(null);

/**
 * Current Organization Provider
 * 
 * Wraps the app and provides organization context to all children.
 * Automatically fetches organization data when org slug changes.
 */
export const CurrentOrgProvider = ({
  children,
  queryClient,
}: {
  children: React.ReactNode;
  queryClient?: QueryClient;
}) => {
  const { organization: orgSlug } = useParams<{ organization: string }>();
  const navigate = useNavigate();
  const currentOrg = useStore($currentOrg);
  const orgId = useStore($currentOrganizationId);

  // Fetch organization when slug changes
  const {
    data: orgData,
    isLoading,
    error,
  } = useGetOrganization(orgId || undefined);
  // Pass undefined when orgId is empty to prevent query from running

  // Update store when organization data is fetched
  useEffect(() => {
    if (orgData && orgSlug) {
      // orgData is the organization object itself (hook returns response.organization)
      setCurrentOrg({
        id: orgData.id,
        name: orgData.name,
        slug: orgData.slug,
        role: 'member' as OrgContext['role'], // TODO: Get from membership endpoint
        permissions: [], // TODO: Get from membership endpoint
        image: orgData.logo_url,
        onboardingCompleted: orgData.onboarding_completed,
      });
    } else if (!orgSlug) {
      // No org in URL - clear context
      clearCurrentOrg();
    }
  }, [orgData, orgSlug]);

  // Handle organization switching
  const { mutate: switchOrgMutation } = useSwitchOrganization();

  const switchOrg = useCallback(
    (newOrgId: string) => {
      switchOrgMutation(newOrgId, {
        onSuccess: (data) => {
          // Invalidate all org-scoped queries
          if (queryClient) {
            queryClient.invalidateQueries({ queryKey: [orgId] });
          }

          // Navigate to new org's dashboard
          navigate(`/${data.organization_id}/dashboard`, { replace: true });
        },
      });
    },
    [switchOrgMutation, orgId, queryClient, navigate]
  );

  const clearOrg = useCallback(() => {
    clearCurrentOrg();
    if (queryClient) {
      queryClient.invalidateQueries({ queryKey: [orgId] });
    }
  }, [queryClient, orgId]);

  const value: CurrentOrgContextValue = {
    org: currentOrg,
    orgId,
    isLoading,
    error,
    switchOrg,
    clearOrg,
    hasPermission: (permission: string) => {
      const org = $currentOrg.get();
      return org?.permissions.includes(permission) ?? false;
    },
    hasRole: (requiredRole: OrgContext['role']) => {
      const org = $currentOrg.get();
      if (!org) return false;

      const roleHierarchy: Record<OrgContext['role'], number> = {
        viewer: 0,
        member: 1,
        admin: 2,
        owner: 3,
      };

      return roleHierarchy[org.role] >= roleHierarchy[requiredRole];
    },
  };

  return (
    <CurrentOrgContext.Provider value={value}>
      {children}
    </CurrentOrgContext.Provider>
  );
};

/**
 * Use Current Organization Context
 * 
 * @returns Current organization context value
 * 
 * @example
 * const { org, orgId, isLoading, switchOrg } = useCurrentOrg();
 * 
 * @throws Error if used outside of CurrentOrgProvider
 */
export const useCurrentOrg = () => {
  const context = useContext(CurrentOrgContext);
  if (!context) {
    throw new Error('useCurrentOrg must be used within a CurrentOrgProvider');
  }
  return context;
};

/**
 * Convenience hook to get current organization ID
 */
export const useCurrentOrgId = () => useCurrentOrg().orgId;

/**
 * Convenience hook to get current organization role
 */
export const useCurrentUserRole = () => useCurrentOrg().org?.role ?? null;

/**
 * Convenience hook to check permissions
 */
export const useHasPermission = (permission: string) => {
  const { hasPermission } = useCurrentOrg();
  return hasPermission(permission);
};

/**
 * Convenience hook to check role
 */
export const useHasRole = (role: OrgContext['role']) => {
  const { hasRole } = useCurrentOrg();
  return hasRole(role);
};

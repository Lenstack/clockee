/**
 * useSession Hook
 * 
 * Phase 8: Placeholder implementation
 * Returns session state including user, subscription, and current org
 * 
 * TODO: Connect to real session API when backend is ready
 */

import { useStore } from '@nanostores/react';
import { $auth } from '@/stores/auth.store';
import { $organizations } from '@/stores/organizations.store';

/**
 * Session data return type
 */
export interface UseSessionReturn {
  /** Current user, empty object if not authenticated */
  user: any;
  /** Subscription data, empty object if not available */
  subscription: any;
  /** Current organization ID, empty string if not set */
  currentOrganizationId: string;
  /** Whether session is loaded */
  isLoaded: boolean;
}

/**
 * Get session state hook
 * 
 * @returns Session data including user, subscription, and org
 * 
 * TODO: Implement real session management
 * TODO: Add session refresh logic
 */
export const useSession = (): UseSessionReturn => {
  const auth = useStore($auth);
  const orgs = useStore($organizations);

  // Placeholder: Return mock session data
  // TODO: Replace with actual session API call
  return {
    user: auth?.user || {},
    subscription: {},
    currentOrganizationId: orgs?.currentOrg?.id || '',
    isLoaded: true,
  };
};

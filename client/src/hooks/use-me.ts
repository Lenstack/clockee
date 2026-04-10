/**
 * useMe Hook
 * 
 * Phase 8: Placeholder implementation
 * Returns current user data from auth store
 * 
 * TODO: Connect to real user API when backend is ready
 */

import { useStore } from '@nanostores/react';
import { $auth, type User } from '@/stores/auth.store';

/**
 * Hook return type
 */
export interface UseMeReturn {
  /** Current user data, undefined if not authenticated */
  user?: User;
  /** Whether user data is loading */
  isLoading: boolean;
  /** Error state */
  error: Error | null;
}

/**
 * Get current user (me) hook
 * 
 * @returns Current user data and loading state
 * 
 * TODO: Implement real user fetching logic
 * TODO: Add refetch capability
 */
export const useMe = (): UseMeReturn => {
  const auth = useStore($auth);

  // Placeholder: Return user from auth store
  // TODO: Replace with actual API call to get current user
  return {
    user: auth?.user,
    isLoading: !auth,
    error: null,
  };
};

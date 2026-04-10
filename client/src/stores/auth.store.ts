/**
 * Authentication Store
 * 
 * Phase 2: Placeholder implementation using Nanostores
 * Stores authentication state with localStorage persistence
 * 
 * TODO: Replace mock data with real authentication logic
 * TODO: Implement token refresh mechanism
 */

import { persistentAtom } from '@nanostores/persistent';
import { computed } from 'nanostores';

export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
  emailVerified: boolean;
}

export interface AuthState {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  user?: User;
}

/**
 * Authentication state
 * Persisted to localStorage for session recovery
 * 
 * TODO: Implement real auth state management
 */
export const $auth = persistentAtom<AuthState | null>('auth', null, {
  encode: JSON.stringify,
  decode: JSON.parse,
});

/**
 * Whether auth has been hydrated from localStorage
 * TODO: Implement proper hydration check
 */
export const $authHydrated = computed($auth, () => true);

/**
 * Computed: Is user authenticated?
 */
export const $isAuthenticated = computed(
  $auth,
  (auth) => Boolean(auth?.accessToken)
);

/**
 * Set authentication state
 * 
 * @param auth - Authentication state to set
 * 
 * TODO: Add token refresh logic
 * TODO: Add backend logout endpoint call
 */
export function setAuth(auth: AuthState) {
  $auth.set(auth);
}

/**
 * Clear authentication state (logout)
 * 
 * TODO: Call backend logout endpoint
 */
export function clearAuth() {
  $auth.set(null);
}

/**
 * Mock user for UI testing
 * TODO: Remove when implementing real authentication
 */
export const MOCK_USER: User = {
  id: 'user-1',
  email: 'john.doe@example.com',
  name: 'John Doe',
  avatarUrl: null,
  emailVerified: true,
};

/**
 * Mock auth state for UI testing
 * TODO: Remove when implementing real authentication
 */
export const MOCK_AUTH_STATE: AuthState = {
  accessToken: 'mock-access-token',
  refreshToken: 'mock-refresh-token',
  expiresAt: Date.now() + 3600000, // 1 hour from now
  user: MOCK_USER,
};

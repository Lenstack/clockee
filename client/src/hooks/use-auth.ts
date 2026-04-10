/**
 * useAuth Hook
 * 
 * Phase 2: Placeholder implementation
 * Connects to auth store and provides authentication state and actions
 * 
 * TODO: Replace mock implementation with real authentication logic
 */

import { useStore } from '@nanostores/react';
import { useCallback, useState } from 'react';
import {
  $auth,
  $isAuthenticated,
  $authHydrated,
  setAuth,
  clearAuth,
  type User,
} from '@/stores/auth.store';
import {
  signIn as signInService,
  signUp as signUpService,
  signOut as signOutService,
  forgotPassword as forgotPasswordService,
  resetPassword as resetPasswordService,
  verifyTwoFactor as verifyTwoFactorService,
  sendMagicLink as sendMagicLinkService,
  type SignInCredentials,
  type SignUpData,
  type ForgotPasswordRequest,
  type ResetPasswordRequest,
  type TwoFactorVerifyRequest,
} from '@/services/auth.service';

/**
 * Auth hook return type
 */
export interface UseAuthReturn {
  /** Current user, undefined if not authenticated */
  user?: User;
  /** Whether user is authenticated */
  isAuthenticated: boolean;
  /** Whether auth state is being loaded/hydrated */
  isLoading: boolean;
  /** Whether an auth operation is in progress */
  isAuthenticating: boolean;
  /** Sign in with credentials */
  signIn: (credentials: SignInCredentials) => Promise<void>;
  /** Sign up with email/password */
  signUp: (data: SignUpData) => Promise<void>;
  /** Sign out (logout) */
  signOut: () => Promise<void>;
  /** Send password reset email */
  forgotPassword: (request: ForgotPasswordRequest) => Promise<string>;
  /** Reset password with token */
  resetPassword: (request: ResetPasswordRequest) => Promise<string>;
  /** Verify 2FA code */
  verifyTwoFactor: (request: TwoFactorVerifyRequest) => Promise<boolean>;
  /** Send magic link */
  sendMagicLink: (email: string) => Promise<string>;
  /** Error from last operation */
  error: Error | null;
}

/**
 * Authentication hook
 * 
 * Provides authentication state and actions
 * 
 * @returns Authentication state and methods
 * 
 * TODO: Implement real authentication flow
 * TODO: Add error handling and retry logic
 */
export const useAuth = (): UseAuthReturn => {
  const auth = useStore($auth);
  const isAuthenticated = useStore($isAuthenticated);
  const isHydrated = useStore($authHydrated);

  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // Mock: Auto-populate with mock data for UI testing
  // TODO: Remove in production
  // useEffect(() => {
  //   if (!auth && isHydrated) {
  //     // Uncomment to enable mock auth for UI testing
  //     // setAuth(MOCK_AUTH_STATE);
  //   }
  // }, [auth, isHydrated]);

  const signIn = useCallback(async (credentials: SignInCredentials) => {
    setIsAuthenticating(true);
    setError(null);
    
    try {
      // TODO: Replace with real sign in
      const authState = await signInService(credentials);
      setAuth(authState);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Sign in failed');
      setError(error);
      throw error;
    } finally {
      setIsAuthenticating(false);
    }
  }, []);

  const signUp = useCallback(async (data: SignUpData) => {
    setIsAuthenticating(true);
    setError(null);
    
    try {
      // TODO: Replace with real sign up
      const authState = await signUpService(data);
      setAuth(authState);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Sign up failed');
      setError(error);
      throw error;
    } finally {
      setIsAuthenticating(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setIsAuthenticating(true);
    setError(null);
    
    try {
      // TODO: Replace with real sign out
      await signOutService();
      clearAuth();
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Sign out failed');
      setError(error);
      // Still clear auth even if backend call fails
      clearAuth();
    } finally {
      setIsAuthenticating(false);
    }
  }, []);

  const forgotPassword = useCallback(async (request: ForgotPasswordRequest): Promise<string> => {
    setIsAuthenticating(true);
    setError(null);
    
    try {
      // TODO: Replace with real forgot password
      return await forgotPasswordService(request);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Forgot password failed');
      setError(error);
      throw error;
    } finally {
      setIsAuthenticating(false);
    }
  }, []);

  const resetPassword = useCallback(async (request: ResetPasswordRequest): Promise<string> => {
    setIsAuthenticating(true);
    setError(null);
    
    try {
      // TODO: Replace with real reset password
      return await resetPasswordService(request);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Reset password failed');
      setError(error);
      throw error;
    } finally {
      setIsAuthenticating(false);
    }
  }, []);

  const verifyTwoFactor = useCallback(async (request: TwoFactorVerifyRequest): Promise<boolean> => {
    setIsAuthenticating(true);
    setError(null);
    
    try {
      // TODO: Replace with real 2FA verification
      return await verifyTwoFactorService(request);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('2FA verification failed');
      setError(error);
      throw error;
    } finally {
      setIsAuthenticating(false);
    }
  }, []);

  const sendMagicLink = useCallback(async (email: string): Promise<string> => {
    setIsAuthenticating(true);
    setError(null);
    
    try {
      // TODO: Replace with real magic link
      return await sendMagicLinkService(email);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Magic link failed');
      setError(error);
      throw error;
    } finally {
      setIsAuthenticating(false);
    }
  }, []);

  return {
    user: auth?.user,
    isAuthenticated,
    isLoading: !isHydrated,
    isAuthenticating,
    signIn,
    signUp,
    signOut,
    forgotPassword,
    resetPassword,
    verifyTwoFactor,
    sendMagicLink,
    error,
  };
};

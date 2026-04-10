/**
 * Authentication Hooks
 *
 * React hooks for authentication using TanStack Query.
 * Integrated with real Encore API via auth service.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { authService } from '@/services/auth.service';
import { authStore, type User } from '@/stores/auth.store';
import { organizationsService } from '@/services/organizations.service';

// ============================================================================
// Sign In Hook
// ============================================================================

export interface SignInParams {
  email: string;
  password: string;
  twoFactorCode?: string;
  rememberMe?: boolean;
}

/**
 * Hook for signing in users
 *
 * @example
 * const signIn = useSignIn();
 *
 * signIn.mutate({
 *   email: 'user@example.com',
 *   password: 'password123',
 * });
 */
export function useSignIn() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: authService.signIn,

    onSuccess: async (data) => {
      // First store the auth tokens
      authStore.setState({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken ?? '',
        expiresAt: data.expiresAt ?? 0,
        user: undefined,
      });

      // Wait a tick for the store to update, then fetch user data
      // This ensures the private API client has the new token
      await new Promise(resolve => setTimeout(resolve, 10));

      // Fetch user data separately after successful sign-in (with timeout)
      let userData = null;
      const userFetchPromise = authService.getMe().catch((error) => {
        console.warn('Failed to fetch user data (will retry automatically):', (error as any)?.message || error);
        return null;
      });

      // Don't wait too long for user data - redirect is most important
      try {
        userData = await Promise.race([
          userFetchPromise,
          new Promise<null>(resolve => setTimeout(() => resolve(null), 2000))
        ]);
        
        if (userData) {
          const user: User = {
            id: userData.id,
            email: userData.email,
            name: userData.name ?? '',
            avatarUrl: userData.avatarUrl ?? null,
            emailVerified: userData.emailVerified,
            twoFactorEnabled: userData.twoFactorEnabled,
          };

          // Update auth store with user data
          authStore.setUser(user);
        }
      } catch (error) {
        console.warn('User fetch failed (will retry):', error);
      }

      // Fetch organizations (may not be implemented yet - skip to avoid errors)
      // Commented out for now as organizations endpoint may not exist
      // Uncomment when backend implements /organizations endpoint
      try {
        const orgs = await Promise.race([
          organizationsService.getOrganizations(1, 20),
          new Promise<[]>(resolve => setTimeout(() => resolve([]), 1500))
        ]);
        if (orgs && orgs.length > 0) {
          authStore.setOrganizations(orgs);
          authStore.setCurrentOrg(orgs[0]);
        }
      } catch (error: any) {
        // Silently ignore organizations errors - endpoint may not exist
        // console.log('Organizations not loaded (endpoint may not exist yet)');
      }

      // Invalidate auth queries
      queryClient.invalidateQueries({ queryKey: ['auth'] });

      // Show success message
      toast.success('Welcome back!', {
        description: `Signed in as ${userData?.email || 'user'}`,
      });

      // Redirect to dashboard (most important!)
      navigate('/dashboard', { replace: true });
    },

    onError: (error: any) => {
      console.error('Sign in failed:', error);

      // Show error message
      toast.error('Sign in failed', {
        description: error.message || 'Invalid email or password',
      });
    },
  });
}

// ============================================================================
// Sign Up Hook
// ============================================================================

export interface SignUpParams {
  email: string;
  password: string;
  name?: string;
  organizationName?: string;
}

/**
 * Hook for signing up new users
 * Note: SignUp only returns {code, message}, user must sign in separately to get tokens
 */
export function useSignUp() {
  const navigate = useNavigate();

  return useMutation({
    mutationFn: authService.signUp,

    onSuccess: () => {
      // Show success message
      toast.success('Account created!', {
        description: 'Please sign in with your credentials',
      });

      // Redirect to sign-in page (signup doesn't return tokens, user must sign in)
      navigate('/auth/sign-in', { replace: true });
    },

    onError: (error: any) => {
      console.error('Sign up failed:', error);

      // Show error message
      toast.error('Sign up failed', {
        description: error.message || 'Please try again',
      });
    },
  });
}

// ============================================================================
// Sign Out Hook
// ============================================================================

/**
 * Hook for signing out users
 */
export function useSignOut() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: authService.signOut,

    onSuccess: () => {
      // Clear auth state
      authStore.clear();

      // Clear query cache
      queryClient.clear();

      // Show success message
      toast.success('Signed out successfully');

      // Redirect to sign in
      navigate('/auth/sign-in', { replace: true });
    },

    onError: (error) => {
      console.error('Sign out failed:', error);
      // Clear state anyway
      authStore.clear();
      navigate('/auth/sign-in', { replace: true });
    },
  });
}

// ============================================================================
// Current User Hook
// ============================================================================

/**
 * Hook for getting current user
 *
 * @example
 * const { data: user, isLoading } = useMe();
 *
 * if (isLoading) return <LoadingSpinner />;
 * if (!user) return <Navigate to="/auth/sign-in" />;
 *
 * return <div>Hello {user.name}</div>;
 */
export function useMe() {
  return useQuery({
    queryKey: ['auth', 'me'],
    queryFn: authService.getMe,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 1,
    refetchOnWindowFocus: true,
  });
}

// ============================================================================
// Magic Link Hook
// ============================================================================

/**
 * Hook for sending magic link
 */
export function useMagicLink() {
  return useMutation({
    mutationFn: async (email: string) => {
      return authService.signInMagicLink(email);
    },

    onSuccess: () => {
      toast.success('Magic link sent!', {
        description: 'Check your email for the sign-in link',
      });
    },

    onError: (error: any) => {
      console.error('Magic link failed:', error);
      toast.error('Failed to send magic link', {
        description: error.message || 'Please try again',
      });
    },
  });
}

// ============================================================================
// Forget Password Hook
// ============================================================================

/**
 * Hook for requesting password reset
 */
export function useForgotPassword() {
  return useMutation({
    mutationFn: async (email: string) => {
      return authService.forgotPassword(email);
    },

    onSuccess: () => {
      toast.success('Password reset email sent!', {
        description: 'Check your email for reset instructions',
      });
    },

    onError: (error: any) => {
      console.error('Forgot password failed:', error);
      toast.error('Failed to send reset email', {
        description: error.message || 'Please try again',
      });
    },
  });
}

// ============================================================================
// Reset Password Hook
// ============================================================================

export interface ResetPasswordParams {
  token: string;
  password: string;
}

/**
 * Hook for resetting password with token
 */
export function useResetPassword() {
  const navigate = useNavigate();

  return useMutation({
    mutationFn: async (params: ResetPasswordParams) => {
      return authService.resetPassword(params.token, params.password);
    },

    onSuccess: () => {
      toast.success('Password reset successful!', {
        description: 'You can now sign in with your new password',
      });

      // Redirect to sign in
      navigate('/auth/sign-in', { replace: true });
    },

    onError: (error: any) => {
      console.error('Reset password failed:', error);
      toast.error('Failed to reset password', {
        description: error.message || 'Invalid or expired token',
      });
    },
  });
}

// ============================================================================
// Organizations Hook
// ============================================================================

/**
 * Hook for getting user's organizations
 */
export function useOrganizations() {
  return useQuery({
    queryKey: ['auth', 'organizations'],
    queryFn: organizationsService.getOrganizations,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

// ============================================================================
// Auth Status Hook
// ============================================================================

/**
 * Hook for checking authentication status
 *
 * @example
 * const { isAuthenticated, isLoading } = useAuthStatus();
 *
 * if (isLoading) return <LoadingSpinner />;
 * if (!isAuthenticated) return <Navigate to="/auth/sign-in" />;
 */
export function useAuthStatus() {
  const { data: user, isLoading, error } = useMe();

  return {
    isAuthenticated: !!user,
    isLoading,
    user,
    error,
  };
}

// ============================================================================
// Protected Route Hook
// ============================================================================

/**
 * Hook for protecting routes
 *
 * @example
 * const { requireAuth } = useRequireAuth();
 *
 * function ProtectedComponent() {
 *   const user = requireAuth();
 *   return <div>Hello {user.name}</div>;
 * }
 */
export function useRequireAuth() {
  const { data: user, isLoading, error } = useMe();
  const navigate = useNavigate();

  const requireAuth = () => {
    if (isLoading) {
      return null;
    }

    if (error || !user) {
      navigate('/auth/sign-in', { replace: true });
      return null;
    }

    return user;
  };

  return { requireAuth, isAuthenticated: !!user, isLoading, user };
}

/**
 * useAuth Hook
 * Combined authentication hook with all auth methods
 * 
 * @example
 * const { sendMagicLink, forgotPassword, resetPassword, verifyTwoFactor, signUp, isAuthenticating } = useAuth();
 */
export function useAuth() {
  const signIn = useSignIn();
  const signUpMutation = useSignUp();
  const signOut = useSignOut();
  const magicLink = useMagicLink();
  const forgotPasswordMutation = useForgotPassword();
  const resetPasswordMutation = useResetPassword();
  const authStatus = useAuthStatus();

  return {
    // Sign in
    signIn: signIn.mutate,
    isSigningIn: signIn.isPending,
    
    // Sign up
    signUp: signUpMutation.mutate,
    isSigningUp: signUpMutation.isPending,
    
    // Sign out
    signOut: signOut.mutate,
    isSigningOut: signOut.isPending,
    
    // Magic link
    sendMagicLink: magicLink.mutate,
    isSendingMagicLink: magicLink.isPending,
    
    // Forgot password
    forgotPassword: forgotPasswordMutation.mutate,
    isSendingForgotPassword: forgotPasswordMutation.isPending,
    
    // Reset password
    resetPassword: resetPasswordMutation.mutate,
    isResettingPassword: resetPasswordMutation.isPending,
    
    // Two-factor (placeholder)
    verifyTwoFactor: async (_code: string) => {
      // TODO: Implement when backend supports 2FA
      console.warn('2FA not yet implemented');
      return true;
    },
    isVerifyingTwoFactor: false,
    
    // Auth status
    ...authStatus,
    
    // Combined loading state
    isAuthenticating: signIn.isPending || signUpMutation.isPending || 
                      magicLink.isPending || forgotPasswordMutation.isPending ||
                      resetPasswordMutation.isPending,
  };
}

export default {
  useSignIn,
  useSignUp,
  useSignOut,
  useMe,
  useMagicLink,
  useForgotPassword,
  useResetPassword,
  useOrganizations,
  useAuthStatus,
  useRequireAuth,
  useAuth,
};

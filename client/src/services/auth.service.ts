/**
 * Authentication Service
 * 
 * Phase 2: Placeholder implementation with mock data
 * All functions return mock data for UI testing
 * 
 * TODO: Replace with actual API calls to authentication endpoints
 */

import type { AuthState } from '@/stores/auth.store';

/**
 * Credentials for sign in
 */
export interface SignInCredentials {
  email: string;
  password: string;
}

/**
 * Data for sign up
 */
export interface SignUpData {
  name: string;
  email: string;
  password: string;
}

/**
 * Forgot password request
 */
export interface ForgotPasswordRequest {
  email: string;
}

/**
 * Reset password request
 */
export interface ResetPasswordRequest {
  token: string;
  password: string;
}

/**
 * Two-factor verification request
 */
export interface TwoFactorVerifyRequest {
  code: string;
}

/**
 * Social sign in request
 */
export interface SocialSignInRequest {
  provider: 'google' | 'microsoft' | 'discord' | 'apple';
}

/**
 * Sign in with credentials
 * 
 * @param credentials - Email and password
 * @returns Mock auth state
 * 
 * TODO: Implement API call to /auth/sign-in endpoint
 */
export async function signIn(credentials: SignInCredentials): Promise<AuthState> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.auth.signIn(credentials);
  
  console.log('[AuthService] Mock sign in with:', credentials.email);
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 500));
  
  return {
    accessToken: 'mock-access-token',
    refreshToken: 'mock-refresh-token',
    expiresAt: Date.now() + 3600000,
    user: {
      id: 'user-1',
      email: credentials.email,
      name: credentials.email.split('@')[0],
      emailVerified: true,
    },
  };
}

/**
 * Sign up with email and password
 * 
 * @param data - Sign up data (name, email, password)
 * @returns Mock auth state
 * 
 * TODO: Implement API call to /auth/sign-up endpoint
 */
export async function signUp(data: SignUpData): Promise<AuthState> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.auth.signUp(data);
  
  console.log('[AuthService] Mock sign up with:', data.email);
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 500));
  
  return {
    accessToken: 'mock-access-token',
    refreshToken: 'mock-refresh-token',
    expiresAt: Date.now() + 3600000,
    user: {
      id: 'user-1',
      email: data.email,
      name: data.name,
      emailVerified: false,
    },
  };
}

/**
 * Sign out (logout)
 * 
 * TODO: Implement API call to /auth/sign-out endpoint
 */
export async function signOut(): Promise<void> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // await api.auth.signOut();
  
  console.log('[AuthService] Mock sign out');
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 300));
}

/**
 * Send password reset email
 * 
 * @param request - Email address
 * @returns Success message
 * 
 * TODO: Implement API call to /auth/forgot-password endpoint
 */
export async function forgotPassword(request: ForgotPasswordRequest): Promise<string> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.auth.forgotPassword(request);
  
  console.log('[AuthService] Mock forgot password for:', request.email);
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 500));
  
  return 'If an account exists, you will receive a reset link.';
}

/**
 * Reset password with token
 * 
 * @param request - Token and new password
 * @returns Success message
 * 
 * TODO: Implement API call to /auth/reset-password endpoint
 */
export async function resetPassword({ token, password }: ResetPasswordRequest): Promise<string> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.auth.resetPassword({ token, password });
  
  console.log('[AuthService] Mock reset password with token:', token);
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 500));
  
  void password; // Used in production
  return 'Password reset successfully!';
}

/**
 * Verify two-factor authentication code
 * 
 * @param request - Verification code
 * @returns Success status
 * 
 * TODO: Implement API call to /auth/verify-2fa endpoint
 */
export async function verifyTwoFactor(request: TwoFactorVerifyRequest): Promise<boolean> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.auth.verifyTwoFactor(request);
  
  console.log('[AuthService] Mock verify two-factor');
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 500));
  
  // Mock: always accept "123456" as valid code
  return request.code === '123456';
}

/**
 * Sign in with social provider
 * 
 * @param request - Social provider
 * @returns Redirect URL for OAuth flow
 * 
 * TODO: Implement OAuth redirect logic
 */
export async function signInSocial({ provider }: SocialSignInRequest): Promise<string> {
  // TODO: Replace with actual OAuth redirect
  // const api = getApiClient();
  // return api.auth.getOAuthUrl(provider);
  
  console.log('[AuthService] Mock social sign in with:', provider);
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 300));
  
  // Mock: return a fake redirect URL
  return `https://mock-oauth.example.com/auth/${provider}`;
}

/**
 * Send magic link
 * 
 * @param email - Email address to send magic link
 * @returns Success message
 * 
 * TODO: Implement API call to /auth/magic-link endpoint
 */
export async function sendMagicLink(email: string): Promise<string> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.auth.sendMagicLink(email);
  
  console.log('[AuthService] Mock send magic link to:', email);
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 500));
  
  return 'If an account exists, you will receive a magic link.';
}

/**
 * Authentication Service
 * 
 * Real implementation using Encore-generated TypeScript client.
 * Replaces mock implementation from Phase 2.
 */

import Client, { Local } from '@/generated/client';
import type { 
  SignInRequest,
  SignUpRequest,
  ForgetPasswordRequest,
  ResetPasswordRequest,
  ChangePasswordRequest,
  EnableTwoFactorRequest,
  MagicLinkVerifyRequest,
} from '@/generated/client';

// Initialize Encore client
const encoreClient = new Client(Local);

/**
 * Authentication response type
 */
export interface AuthResult {
  user: {
    id: string;
    email: string;
    name?: string;
    avatarUrl?: string;
    emailVerified: boolean;
    twoFactorEnabled: boolean;
    createdAt: string;
  };
  token: string;
  refreshToken?: string;
  expiresAt?: string;
  organizations?: Array<{
    id: string;
    name: string;
    slug: string;
    role: string;
  }>;
}

/**
 * Sign in credentials
 */
export interface SignInCredentials {
  email: string;
  password: string;
  twoFactorCode?: string;
  rememberMe?: boolean;
}

/**
 * Sign up data
 */
export interface SignUpData {
  email: string;
  password: string;
  name?: string;
  organizationName?: string;
}

/**
 * Auth service implementation using Encore-generated client
 */
export const authService = {
  /**
   * Sign in with email/password
   */
  async signIn(credentials: SignInCredentials): Promise<AuthResult> {
    const request: SignInRequest = {
      email: credentials.email,
      password: credentials.password,
    };
    
    const response = await encoreClient.authentication.SignIn(request);
    
    return {
      user: {
        id: response.user.id,
        email: response.user.email,
        name: response.user.name,
        avatarUrl: response.user.avatar_url,
        emailVerified: response.user.email_verified,
        twoFactorEnabled: response.user.two_factor_enabled,
        createdAt: response.user.created_at,
      },
      token: response.token,
      refreshToken: response.refresh_token,
      expiresAt: response.expires_at,
      organizations: response.organizations?.map(org => ({
        id: org.id,
        name: org.name,
        slug: org.slug,
        role: org.role,
      })),
    };
  },

  /**
   * Sign up with email/password
   */
  async signUp(data: SignUpData): Promise<AuthResult> {
    const request: SignUpRequest = {
      email: data.email,
      password: data.password,
      name: data.name,
      organization_name: data.organizationName,
    };
    
    const response = await encoreClient.authentication.SignUp(request);
    
    return {
      user: {
        id: response.user.id,
        email: response.user.email,
        name: response.user.name,
        avatarUrl: response.user.avatar_url,
        emailVerified: response.user.email_verified,
        twoFactorEnabled: response.user.two_factor_enabled,
        createdAt: response.user.created_at,
      },
      token: response.token,
      refreshToken: response.refresh_token,
      expiresAt: response.expires_at,
      organizations: response.organizations?.map(org => ({
        id: org.id,
        name: org.name,
        slug: org.slug,
        role: org.role,
      })),
    };
  },

  /**
   * Sign out (delete current session)
   */
  async signOut(): Promise<void> {
    try {
      const sessions = await encoreClient.authentication.GetSessions();
      await Promise.all(
        sessions.sessions.map(session =>
          encoreClient.authentication.DeleteSession(session.id)
        )
      );
    } catch (error) {
      console.error('SignOut failed:', error);
    }
  },

  /**
   * Send magic link
   */
  async signInMagicLink(email: string): Promise<{ success: boolean }> {
    await encoreClient.authentication.SignInMagicLink({ email });
    return { success: true };
  },

  /**
   * Verify magic link
   */
  async verifyMagicLink(token: string): Promise<AuthResult> {
    const request: MagicLinkVerifyRequest = { token };
    const response = await encoreClient.authentication.MagicLinkVerify(request);
    
    return {
      user: {
        id: response.user.id,
        email: response.user.email,
        name: response.user.name,
        avatarUrl: response.user.avatar_url,
        emailVerified: response.user.email_verified,
        twoFactorEnabled: response.user.two_factor_enabled,
        createdAt: response.user.created_at,
      },
      token: response.token,
      refreshToken: response.refresh_token,
      expiresAt: response.expires_at,
    };
  },

  /**
   * Get OAuth URL for social sign-in
   */
  getSocialSignInUrl(provider: 'google' | 'microsoft' | 'discord' | 'apple'): string {
    return `${Local}/auth/oauth/${provider}`;
  },

  /**
   * Request password reset
   */
  async forgotPassword(email: string): Promise<{ success: boolean }> {
    const request: ForgetPasswordRequest = { email };
    await encoreClient.authentication.ForgetPassword(request);
    return { success: true };
  },

  /**
   * Reset password with token
   */
  async resetPassword(token: string, newPassword: string): Promise<void> {
    const request: ResetPasswordRequest = {
      token,
      password: newPassword,
    };
    await encoreClient.authentication.ResetPassword(request);
  },

  /**
   * Change password (authenticated)
   */
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const request: ChangePasswordRequest = {
      current_password: currentPassword,
      password: newPassword,
    };
    await encoreClient.authentication.ChangePassword(request);
  },

  /**
   * Enable two-factor authentication
   */
  async enableTwoFactor(): Promise<{
    qrCodeUrl: string;
    secret: string;
    backupCodes: string[];
  }> {
    const request: EnableTwoFactorRequest = {};
    const response = await encoreClient.authentication.EnableTwoFactor(request);
    
    return {
      qrCodeUrl: response.qr_code_url,
      secret: response.secret,
      backupCodes: response.backup_codes,
    };
  },

  /**
   * Verify two-factor code
   */
  async verifyTwoFactor(code: string): Promise<{ success: boolean }> {
    await encoreClient.authentication.VerifyTwoFactor({ code });
    return { success: true };
  },

  /**
   * Disable two-factor authentication
   */
  async disableTwoFactor(): Promise<void> {
    await encoreClient.authentication.DisableTwoFactor();
  },

  /**
   * Generate backup codes
   */
  async generateBackupCodes(): Promise<string[]> {
    const response = await encoreClient.authentication.GenerateBackupCodes();
    return response.backup_codes;
  },

  /**
   * Get current user
   */
  async getMe(): Promise<{
    id: string;
    email: string;
    name?: string;
    avatarUrl?: string;
    emailVerified: boolean;
    twoFactorEnabled: boolean;
    organizations: Array<{
      id: string;
      name: string;
      slug: string;
      role: string;
    }>;
  } | null> {
    try {
      const response = await encoreClient.authentication.Me();
      
      return {
        id: response.user.id,
        email: response.user.email,
        name: response.user.name,
        avatarUrl: response.user.avatar_url,
        emailVerified: response.user.email_verified,
        twoFactorEnabled: response.user.two_factor_enabled,
        organizations: response.organizations.map(org => ({
          id: org.id,
          name: org.name,
          slug: org.slug,
          role: org.role,
        })),
      };
    } catch (error) {
      console.error('GetMe failed:', error);
      return null;
    }
  },

  /**
   * Get organizations
   */
  async getOrganizations(): Promise<Array<{
    id: string;
    name: string;
    slug: string;
    role: string;
    avatarUrl?: string;
  }>> {
    const response = await encoreClient.authentication.GetOrganizations();
    
    return response.organizations.map(org => ({
      id: org.id,
      name: org.name,
      slug: org.slug,
      role: org.role,
      avatarUrl: org.avatar_url,
    }));
  },

  /**
   * Create organization
   */
  async createOrganization(name: string, slug?: string): Promise<{
    id: string;
    name: string;
    slug: string;
  }> {
    const response = await encoreClient.authentication.CreateOrganization({
      name,
      slug,
    });
    
    return {
      id: response.organization.id,
      name: response.organization.name,
      slug: response.organization.slug,
    };
  },

  /**
   * Switch organization
   */
  async switchOrganization(organizationId: string): Promise<void> {
    await encoreClient.authentication.SwitchOrganization(organizationId);
  },

  /**
   * Refresh auth token
   */
  async refreshToken(): Promise<{
    token: string;
    expiresAt: string;
  } | null> {
    try {
      const response = await encoreClient.authentication.RefreshToken();
      return {
        token: response.token,
        expiresAt: response.expires_at,
      };
    } catch (error) {
      console.error('RefreshToken failed:', error);
      return null;
    }
  },
};

export default authService;

/**
 * Authentication Service
 *
 * Real implementation using Encore-generated TypeScript client.
 * Replaces mock implementation from Phase 2.
 */

import Client, { Local, type dto } from "@/generated/client";
import { createServerApi } from "@/lib/encore-client";

// Initialize Encore client (public only - use createServerApi for private calls)
const encoreClient = new Client(Local, {});

/**
 * Authentication response type
 */
export interface AuthResult {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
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
    const request: dto.SignInRequest = {
      email: credentials.email,
      password: credentials.password,
      ...(credentials.twoFactorCode && {
        two_factor_code: credentials.twoFactorCode,
      }),
    };

    const response = await encoreClient.authentication.SignIn(request);

    return {
      accessToken: response.access_token,
      refreshToken: response.refresh_token,
      expiresAt: response.expires_at,
    };
  },

  /**
   * Sign up with email/password
   * Note: SignUp returns only code/message, user must sign in separately to get tokens
   */
  async signUp(data: SignUpData): Promise<{ code: number; message: string }> {
    const request: dto.SignUpRequest = {
      email: data.email,
      password: data.password,
      ...(data.name && { name: data.name }),
      ...(data.organizationName && {
        organization_name: data.organizationName,
      }),
    };

    const response = await encoreClient.authentication.SignUp(request);

    return {
      code: response.code,
      message: response.message,
    };
  },

  /**
   * Sign out (delete current session)
   */
  async signOut(): Promise<void> {
    try {
      const api = await createServerApi("private");
      await api.authentication.SignOut({});
    } catch (error) {
      console.error("SignOut failed:", error);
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
    const request: dto.MagicLinkVerifyRequest = { token };
    const response = await encoreClient.authentication.MagicLinkVerify(request);

    return {
      accessToken: response.access_token,
      refreshToken: response.refresh_token,
      expiresAt: response.expires_at,
    };
  },

  /**
   * Get OAuth URL for social sign-in
   */
  getSocialSignInUrl(
    provider: "google" | "microsoft" | "discord" | "apple",
  ): string {
    return `${Local}/auth/social/${provider}`;
  },

  /**
   * Request password reset
   */
  async forgotPassword(email: string): Promise<{ success: boolean }> {
    const request: dto.ForgetPasswordRequest = { email };
    await encoreClient.authentication.ForgetPassword(request);
    return { success: true };
  },

  /**
   * Reset password with token
   */
  async resetPassword(token: string, newPassword: string): Promise<void> {
    const request: dto.ResetPasswordRequest = {
      token,
      password: newPassword,
    };
    await encoreClient.authentication.ResetPassword(request);
  },

  /**
   * Change password (authenticated)
   */
  async changePassword(
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    try {
      const api = await createServerApi("private");
      const request: dto.ChangePasswordRequest = {
        current_password: currentPassword,
        password: newPassword,
      };
      await api.authentication.ChangePassword(request);
    } catch (error) {
      console.error("ChangePassword failed:", error);
      throw error;
    }
  },

  /**
   * Enable two-factor authentication
   */
  async enableTwoFactor(): Promise<{
    qrCodeUrl: string;
    secret: string;
    backupCodes: string[];
  }> {
    const request: dto.EnableTwoFactorRequest = {};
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
    const request: dto.VerifyTwoFactorCodeRequest = { code };
    await encoreClient.authentication.VerifyTwoFactorCode(request);
    return { success: true };
  },

  /**
   * Disable two-factor authentication
   */
  async disableTwoFactor(): Promise<void> {
    const request: dto.DisableTwoFactorRequest = {};
    await encoreClient.authentication.DisableTwoFactor(request);
  },

  /**
   * Generate backup codes
   */
  async generateBackupCodes(): Promise<string[]> {
    const request: dto.GenerateBackupCodesRequest = {};
    const response =
      await encoreClient.authentication.GenerateBackupCodes(request);
    return response.backup_codes;
  },

  /**
   * Get current user
   * Note: MeResponse only returns user object, no organizations
   */
  async getMe(): Promise<{
    id: string;
    email: string;
    name?: string;
    avatarUrl?: string;
    emailVerified: boolean;
    twoFactorEnabled: boolean;
  } | null> {
    try {
      const api = await createServerApi("private");
      const response = await api.authentication.Me();

      return {
        id: response.user.id,
        email: response.user.email,
        name: response.user.name,
        avatarUrl: response.user.avatar_url,
        emailVerified: response.user.email_verified,
        twoFactorEnabled: response.user.two_factor_enabled,
      };
    } catch (error) {
      console.error("GetMe failed:", error);
      return null;
    }
  },

  /**
   * Refresh auth token
   */
  async refreshToken(refreshToken: string): Promise<{
    accessToken: string;
    refreshToken: string;
    expiresAt: number;
  } | null> {
    try {
      const request: dto.RefreshTokenRequest = { refresh_token: refreshToken };
      const response = await encoreClient.authentication.RefreshToken(request);
      return {
        accessToken: response.access_token,
        refreshToken: response.refresh_token,
        expiresAt: response.expires_at,
      };
    } catch (error) {
      console.error("RefreshToken failed:", error);
      return null;
    }
  },
};

// Standalone function exports
export async function signIn(
  credentials: SignInCredentials,
): Promise<AuthResult> {
  return authService.signIn(credentials);
}

export async function signUp(
  data: SignUpData,
): Promise<{ code: number; message: string }> {
  return authService.signUp(data);
}

export async function signOut(): Promise<void> {
  return authService.signOut();
}

export async function getMe(): Promise<{
  id: string;
  email: string;
  name?: string;
  avatarUrl?: string;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
} | null> {
  return authService.getMe();
}

export default authService;

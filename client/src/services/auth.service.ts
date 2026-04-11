/**
 * Authentication Service
 *
 * Real implementation using Encore-generated TypeScript client.
 * Replaces mock implementation from Phase 2.
 */

import type { dto } from "@/generated/client";
import { createServerApi } from "@/lib/api";

/**
 * Auth service implementation using Encore-generated client
 */
export const authService = {
  /**
   * Sign in with email/password
   */
  async signIn(request: dto.SignInRequest): Promise<dto.SignInResponse> {
    const api = await createServerApi("public");
    const response = await api.authentication.SignIn(request);

    return {
      code: response.code,
      message: response.message,
      Session: response.Session,
    };
  },

  /**
   * Sign up with email/password
   * Note: SignUp returns only code/message, user must sign in separately to get tokens
   */
  async signUp(request: dto.SignUpRequest): Promise<dto.SignUpResponse> {
    const api = await createServerApi("public");
    const response = await api.authentication.SignUp(request);

    return {
      code: response.code,
      message: response.message,
    };
  },

  /**
   * Sign out (delete current session)
   */
  async signOut(): Promise<void> {
    const api = await createServerApi("private");
    await api.authentication.SignOut({});
  },

  /**
   * Send magic link
   */
  async signInMagicLink(
    request: dto.SignInMagicLinkRequest,
  ): Promise<dto.SignInMagicLinkResponse> {
    const api = await createServerApi("public");
    return await api.authentication.SignInMagicLink(request);
  },

  /**
   * Verify magic link
   */
  async verifyMagicLink(
    request: dto.MagicLinkVerifyRequest,
  ): Promise<dto.MagicLinkVerifyResponse> {
    const api = await createServerApi("public");
    return await api.authentication.MagicLinkVerify(request);
  },

  /**
   * Request password reset
   */
  async forgotPassword(
    request: dto.ForgetPasswordRequest,
  ): Promise<dto.ForgetPasswordResponse> {
    const api = await createServerApi("public");
    return await api.authentication.ForgetPassword(request);
  },

  /**
   * Reset password with token
   */
  async resetPassword(
    request: dto.ResetPasswordRequest,
  ): Promise<dto.ResetPasswordResponse> {
    const api = await createServerApi("public");
    return await api.authentication.ResetPassword(request);
  },

  /**
   * Change password (authenticated)
   */
  async changePassword(
    request: dto.ChangePasswordRequest,
  ): Promise<dto.ChangePasswordResponse> {
    const api = await createServerApi("private");
    return await api.authentication.ChangePassword(request);
  },

  /**
   * Enable two-factor authentication
   */
  async enableTwoFactor(
    request: dto.EnableTwoFactorRequest,
  ): Promise<dto.EnableTwoFactorResponse> {
    const api = await createServerApi("private");
    return await api.authentication.EnableTwoFactor(request);
  },

  /**
   * Verify two-factor code
   */
  async verifyTwoFactor(
    request: dto.VerifyTwoFactorCodeRequest,
  ): Promise<dto.VerifyTwoFactorCodeResponse> {
    const api = await createServerApi("private");
    return await api.authentication.VerifyTwoFactorCode(request);
  },

  /**
   * Disable two-factor authentication
   */
  async disableTwoFactor(
    request: dto.DisableTwoFactorRequest,
  ): Promise<dto.DisableTwoFactorResponse> {
    const api = await createServerApi("private");
    return await api.authentication.DisableTwoFactor(request);
  },

  /**
   * Generate backup codes
   */
  async generateBackupCodes(
    request: dto.GenerateBackupCodesRequest,
  ): Promise<dto.GenerateBackupCodesResponse> {
    const api = await createServerApi("private");
    return await api.authentication.GenerateBackupCodes(request);
  },

  /**
   * Get current user
   * Note: MeResponse only returns user object, no organizations
   */
  async getMe(): Promise<dto.MeResponse> {
    const api = await createServerApi("private");
    return await api.authentication.Me();
  },

  /**
   * Refresh auth token
   */
  async refreshToken(): Promise<dto.RefreshTokenResponse> {
    const api = await createServerApi("private");
    return await api.authentication.RefreshToken();
  },
};

export default authService;

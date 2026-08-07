/**
 * Authentication Service
 *
 * Real implementation using Encore-generated TypeScript client.
 */

import { createServerApi } from "@/lib/api";
import type { dto } from "@/generated/client";

export async function signIn(
  request: dto.SignInRequest,
): Promise<dto.SignInResponse> {
  const api = await createServerApi();
  return await api.authentication.SignIn(request);
}

export async function signUp(
  request: dto.SignUpRequest,
): Promise<dto.SignUpResponse> {
  const api = await createServerApi();
  return await api.authentication.SignUp(request);
}

export async function signOut(): Promise<dto.SignOutResponse> {
  const api = await createServerApi();
  return await api.authentication.SignOut();
}

export async function signInMagicLink(
  request: dto.SignInMagicLinkRequest,
): Promise<dto.SignInMagicLinkResponse> {
  const api = await createServerApi();
  return await api.authentication.SignInMagicLink(request);
}

export async function verifyMagicLink(
  request: dto.MagicLinkVerifyRequest,
): Promise<dto.MagicLinkVerifyResponse> {
  const api = await createServerApi();
  return await api.authentication.MagicLinkVerify(request);
}

export async function forgotPassword(
  request: dto.ForgetPasswordRequest,
): Promise<dto.ForgetPasswordResponse> {
  const api = await createServerApi();
  return await api.authentication.ForgetPassword(request);
}

export async function resetPassword(
  request: dto.ResetPasswordRequest,
): Promise<dto.ResetPasswordResponse> {
  const api = await createServerApi();
  return await api.authentication.ResetPassword(request);
}

export async function changePassword(
  request: dto.ChangePasswordRequest,
): Promise<dto.ChangePasswordResponse> {
  const api = await createServerApi();
  return await api.authentication.ChangePassword(request);
}

export async function enableTwoFactor(
  request: dto.EnableTwoFactorRequest,
): Promise<dto.EnableTwoFactorResponse> {
  const api = await createServerApi();
  return await api.authentication.EnableTwoFactor(request);
}

export async function verifyTwoFactor(
  request: dto.VerifyTwoFactorCodeRequest,
): Promise<dto.VerifyTwoFactorCodeResponse> {
  const api = await createServerApi();
  return await api.authentication.VerifyTwoFactorCode(request);
}

export async function disableTwoFactor(
  request: dto.DisableTwoFactorRequest,
): Promise<dto.DisableTwoFactorResponse> {
  const api = await createServerApi();
  return await api.authentication.DisableTwoFactor(request);
}

export async function generateBackupCodes(
  request: dto.GenerateBackupCodesRequest,
): Promise<dto.GenerateBackupCodesResponse> {
  const api = await createServerApi();
  return await api.authentication.GenerateBackupCodes(request);
}

export async function getMe(): Promise<dto.MeResponse> {
  const api = await createServerApi();
  return await api.authentication.Me();
}

export async function refreshToken(): Promise<dto.RefreshTokenResponse> {
  const api = await createServerApi();
  return await api.authentication.RefreshToken();
}

export async function sendEmailVerification(
  request: dto.SendEmailVerificationRequest,
): Promise<dto.SendEmailVerificationResponse> {
  const api = await createServerApi();
  return await api.authentication.SendEmailVerification(request);
}

export async function verifyEmail(
  request: dto.VerifyEmailRequest,
): Promise<dto.VerifyEmailResponse> {
  const api = await createServerApi();
  return await api.authentication.VerifyEmail(request);
}

export async function signInSocial(
  request: dto.SignInSocialRequest,
): Promise<dto.SignInSocialResponse> {
  const api = await createServerApi();
  return await api.authentication.SignInSocial(request);
}

export async function signInSocialCallback(
  provider: string,
  request: dto.SignInSocialCallbackRequest,
): Promise<dto.SignInSocialCallbackResponse> {
  const api = await createServerApi();
  return await api.authentication.SignInSocialCallback(provider, request);
}

"use server";

import { dto } from "@/generated/client";
import { redirect } from "next/navigation";
import { PUBLIC_ROUTES } from "@/constants/routes";
import {
  AuthClient,
  CookieManager,
  TokenRefresher,
  AuthResponseHandler,
} from "@/lib/token-manager";

/* ============================================================================
 * Public Authentication Actions
 * ========================================================================== */

export async function signInAction(params: dto.SignInRequest) {
  const auth = await AuthClient.getClient();
  const response = await auth.authentication.SignIn(params);
  return AuthResponseHandler.handleAuthResponse(response);
}

export async function signUpAction(params: dto.SignUpRequest) {
  const auth = await AuthClient.getClient();
  return await auth.authentication.SignUp(params);
}

export async function signOutAction(): Promise<void> {
  try {
    const accessToken = await CookieManager.getToken("ACCESS_TOKEN");
    const refreshToken = await CookieManager.getToken("REFRESH_TOKEN");

    if (accessToken && refreshToken) {
      await TokenRefresher.executeWithRefresh(async (auth) => {
        return await auth.authentication.SignOut({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
      });
    }
  } catch (error) {
    console.error("Error during sign out:", error);
  } finally {
    await CookieManager.clearTokens();
    redirect(PUBLIC_ROUTES.SIGN_IN);
  }
}

export async function magicLinkVerifyAction(
  params: dto.MagicLinkVerifyRequest,
) {
  const auth = await AuthClient.getClient();
  const response = await auth.authentication.MagicLinkVerify(params);
  return AuthResponseHandler.handleAuthResponse(response);
}

export async function signInSocialAction(params: dto.SignInSocialRequest) {
  const auth = await AuthClient.getClient();
  return await auth.authentication.SignInSocial(params);
}

export async function signInSocialCallbackAction(
  provider: string,
  request: dto.SignInSocialCallbackRequest,
) {
  const auth = await AuthClient.getClient();
  const response = await auth.authentication.SignInSocialCallback(
    provider,
    request,
  );
  return AuthResponseHandler.handleAuthResponse(response);
}

export async function signInMagicLinkAction(
  request: dto.SignInMagicLinkRequest,
) {
  const auth = await AuthClient.getClient();
  return await auth.authentication.SignInMagicLink(request);
}

export async function isAuthenticatedAction(): Promise<boolean> {
  const accessToken = await CookieManager.getToken("ACCESS_TOKEN");
  return !!accessToken;
}

export async function forgetPasswordAction(request: dto.ForgetPasswordRequest) {
  const auth = await AuthClient.getClient();
  return await auth.authentication.ForgetPassword(request);
}

export async function resetPasswordAction(request: dto.ResetPasswordRequest) {
  const auth = await AuthClient.getClient();
  return await auth.authentication.ResetPassword(request);
}

/* ============================================================================
 * Protected Actions - Password / Security
 * ========================================================================== */

export async function changePasswordAction(request: dto.ChangePasswordRequest) {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.ChangePassword(request),
  );
}

/* ============================================================================
 * Protected Actions - Email Verification
 * ========================================================================== */

export async function sendEmailVerificationAction(
  request: dto.SendEmailVerificationRequest,
) {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.SendEmailVerification(request),
  );
}

export async function verifyEmailAction(request: dto.VerifyEmailRequest) {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.VerifyEmail(request),
  );
}

/* ============================================================================
 * Protected Actions - Two-Factor Authentication
 * ========================================================================== */

export async function enableTwoFactorAction(
  request: dto.EnableTwoFactorRequest,
) {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.EnableTwoFactor(request),
  );
}

export async function disableTwoFactorAction() {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.DisableTwoFactor(),
  );
}

export async function verifyTwoFactorAction(
  request: dto.VerifyTwoFactorRequest,
) {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.VerifyTwoFactor(request),
  );
}

export async function generateBackupCodesAction() {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.GenerateBackupCodes(),
  );
}

/* ============================================================================
 * Protected Actions - Sessions
 * ========================================================================== */

export async function getSessionsAction() {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.GetSessions(),
  );
}

export async function deleteSessionAction(sessionId: string) {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.DeleteSession(sessionId),
  );
}

/* ============================================================================
 * Protected Actions - Organizations
 * ========================================================================== */

export async function createOrganizationAction(
  request: dto.CreateOrganizationRequest,
) {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.CreateOrganization(request),
  );
}

export async function getOrganizationsAction() {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.GetOrganizations(),
  );
}

export async function getOrganizationAction(organizationId: string) {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.GetOrganization(organizationId),
  );
}

export async function updateOrganizationAction(
  organizationId: string,
  request: dto.UpdateOrganizationRequest,
) {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.UpdateOrganization(organizationId, request),
  );
}

export async function deleteOrganizationAction(organizationId: string) {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.DeleteOrganization(organizationId),
  );
}

export async function switchOrganizationAction(
  request: dto.SwitchOrganizationRequest,
) {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.SwitchOrganization(request),
  );
}

/* ============================================================================
 * Protected Actions - Members
 * ========================================================================== */

export async function getMembersAction(organizationId: string) {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.GetMembers(organizationId),
  );
}

export async function updateMemberRoleAction(
  organizationId: string,
  memberId: string,
  request: dto.UpdateMemberRoleRequest,
) {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.UpdateMemberRole(organizationId, memberId, request),
  );
}

export async function deleteMemberAction(
  organizationId: string,
  memberId: string,
) {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.DeleteMember(organizationId, memberId),
  );
}

/* ============================================================================
 * Protected Actions - Invitations
 * ========================================================================== */

export async function createInvitationAction(
  organizationId: string,
  request: dto.CreateInvitationRequest,
) {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.CreateInvitation(organizationId, request),
  );
}

export async function getInvitationsAction(organizationId: string) {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.GetInvitations(organizationId),
  );
}

export async function acceptInvitationAction(
  organizationId: string,
  invitationId: string,
) {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.AcceptInvitation(organizationId, invitationId),
  );
}

export async function rejectInvitationAction(
  organizationId: string,
  invitationId: string,
) {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.RejectInvitation(organizationId, invitationId),
  );
}

export async function cancelInvitationAction(
  organizationId: string,
  invitationId: string,
) {
  return TokenRefresher.executeWithRefresh((auth) =>
    auth.authentication.CancelInvitation(organizationId, invitationId),
  );
}

/* ============================================================================
 * Protected Actions - User
 * ========================================================================== */

export async function getUserAction() {
  return TokenRefresher.executeWithRefresh((auth) => auth.authentication.Me());
}

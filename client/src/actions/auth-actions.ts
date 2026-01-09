"use server";

import { Auth } from "@/lib/client";
import { dto } from "@/generated/client";
import { redirect } from "next/navigation";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { cookies } from "next/headers";

/* ============================================================================
 * Create Auth Instance
 * ========================================================================== */

async function getAuth() {
  const cookieStore = await cookies();
  let accessToken = cookieStore.get("access_token")?.value;
  return Auth(accessToken || "");
}

/* ============================================================================
 * Authentication
 * ========================================================================== */

export async function signInAction(params: dto.SignInRequest) {
  const auth = await getAuth();
  const response = await auth.authentication.SignIn(params);

  if (response.code === 200) {
    const { access_token, refresh_token } = response;
    const cookieStore = await cookies();
    cookieStore.set("access_token", access_token);
    cookieStore.set("refresh_token", refresh_token);
  }

  return response;
}

export async function signUpAction(params: dto.SignUpRequest) {
  const auth = await getAuth();
  return await auth.authentication.SignUp(params);
}

export async function signOutAction(params: dto.SignOutRequest) {
  const auth = await getAuth();
  await auth.authentication.SignOut(params);
  redirect(PUBLIC_ROUTES.SIGN_IN);
}

export async function magicLinkVerifyAction(
  params: dto.MagicLinkVerifyRequest,
) {
  const auth = await getAuth();
  const response = await auth.authentication.MagicLinkVerify(params);

  if (response.code === 200) {
    const { access_token, refresh_token } = response;
    const cookieStore = await cookies();
    cookieStore.set("access_token", access_token);
    cookieStore.set("refresh_token", refresh_token);
  }

  return response;
}

export async function signInSocialAction(params: dto.SignInSocialRequest) {
  const auth = await getAuth();
  return await auth.authentication.SignInSocial(params);
}

export async function signInSocialCallbackAction(
  provider: string,
  request: dto.SignInSocialCallbackRequest,
) {
  const auth = await getAuth();
  const response = await auth.authentication.SignInSocialCallback(
    provider,
    request,
  );

  if (response.code === 200) {
    const { access_token, refresh_token } = response;
    const cookieStore = await cookies();
    cookieStore.set("access_token", access_token);
    cookieStore.set("refresh_token", refresh_token);
  }

  return response;
}

export async function signInMagicLinkAction(
  request: dto.SignInMagicLinkRequest,
) {
  const auth = await getAuth();
  return await auth.authentication.SignInMagicLink(request);
}

export async function isAuthenticatedAction() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("access_token");

  if (!accessToken) return false;

  try {
    const auth = await getAuth();
    await auth.authentication.Me();
    return true;
  } catch {
    return false;
  }
}

/* ============================================================================
 * Password / Security
 * ========================================================================== */

export async function changePasswordAction(request: dto.ChangePasswordRequest) {
  const auth = await getAuth();
  return await auth.authentication.ChangePassword(request);
}

export async function forgetPasswordAction(request: dto.ForgetPasswordRequest) {
  const auth = await getAuth();
  return await auth.authentication.ForgetPassword(request);
}

export async function resetPasswordAction(request: dto.ResetPasswordRequest) {
  const auth = await getAuth();
  return await auth.authentication.ResetPassword(request);
}

/* ============================================================================
 * Email Verification
 * ========================================================================== */

export async function sendEmailVerificationAction(
  request: dto.SendEmailVerificationRequest,
) {
  const auth = await getAuth();
  return await auth.authentication.SendEmailVerification(request);
}

export async function verifyEmailAction(request: dto.VerifyEmailRequest) {
  const auth = await getAuth();
  return await auth.authentication.VerifyEmail(request);
}

/* ============================================================================
 * Two-Factor Authentication
 * ========================================================================== */

export async function enableTwoFactorAction(
  request: dto.EnableTwoFactorRequest,
) {
  const auth = await getAuth();
  return await auth.authentication.EnableTwoFactor(request);
}

export async function disableTwoFactorAction() {
  const auth = await getAuth();
  return await auth.authentication.DisableTwoFactor();
}

export async function verifyTwoFactorAction(
  request: dto.VerifyTwoFactorRequest,
) {
  const auth = await getAuth();
  return await auth.authentication.VerifyTwoFactor(request);
}

export async function generateBackupCodesAction() {
  const auth = await getAuth();
  return await auth.authentication.GenerateBackupCodes();
}

/* ============================================================================
 * Sessions
 * ========================================================================== */

export async function getSessionsAction() {
  const auth = await getAuth();
  return await auth.authentication.GetSessions();
}

export async function deleteSessionAction(sessionId: string) {
  const auth = await getAuth();
  return await auth.authentication.DeleteSession(sessionId);
}

/* ============================================================================
 * Organizations
 * ========================================================================== */

export async function createOrganizationAction(
  request: dto.CreateOrganizationRequest,
) {
  const auth = await getAuth();
  return await auth.authentication.CreateOrganization(request);
}

export async function getOrganizationsAction() {
  const auth = await getAuth();
  return await auth.authentication.GetOrganizations();
}

export async function getOrganizationAction(organizationId: string) {
  const auth = await getAuth();
  return await auth.authentication.GetOrganization(organizationId);
}

export async function updateOrganizationAction(
  organizationId: string,
  request: dto.UpdateOrganizationRequest,
) {
  const auth = await getAuth();
  return await auth.authentication.UpdateOrganization(organizationId, request);
}

export async function deleteOrganizationAction(organizationId: string) {
  const auth = await getAuth();
  return await auth.authentication.DeleteOrganization(organizationId);
}

export async function switchOrganizationAction(
  request: dto.SwitchOrganizationRequest,
) {
  const auth = await getAuth();
  return await auth.authentication.SwitchOrganization(request);
}

/* ============================================================================
 * Members
 * ========================================================================== */

export async function getMembersAction(organizationId: string) {
  const auth = await getAuth();
  return await auth.authentication.GetMembers(organizationId);
}

export async function updateMemberRoleAction(
  organizationId: string,
  memberId: string,
  request: dto.UpdateMemberRoleRequest,
) {
  const auth = await getAuth();
  return await auth.authentication.UpdateMemberRole(
    organizationId,
    memberId,
    request,
  );
}

export async function deleteMemberAction(
  organizationId: string,
  memberId: string,
) {
  const auth = await getAuth();
  return await auth.authentication.DeleteMember(organizationId, memberId);
}

/* ============================================================================
 * Invitations
 * ========================================================================== */

export async function createInvitationAction(
  organizationId: string,
  request: dto.CreateInvitationRequest,
) {
  const auth = await getAuth();
  return await auth.authentication.CreateInvitation(organizationId, request);
}

export async function getInvitationsAction(organizationId: string) {
  const auth = await getAuth();
  return await auth.authentication.GetInvitations(organizationId);
}

export async function acceptInvitationAction(
  organizationId: string,
  invitationId: string,
) {
  const auth = await getAuth();
  return await auth.authentication.AcceptInvitation(
    organizationId,
    invitationId,
  );
}

export async function rejectInvitationAction(
  organizationId: string,
  invitationId: string,
) {
  const auth = await getAuth();
  return await auth.authentication.RejectInvitation(
    organizationId,
    invitationId,
  );
}

export async function cancelInvitationAction(
  organizationId: string,
  invitationId: string,
) {
  const auth = await getAuth();
  return await auth.authentication.CancelInvitation(
    organizationId,
    invitationId,
  );
}

/* ============================================================================
 * User
 * ========================================================================== */

export async function getUserAction() {
  const auth = await getAuth();
  return await auth.authentication.Me();
}

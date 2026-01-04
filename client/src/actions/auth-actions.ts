"use server";

import { Auth } from "@/lib/auth-small";
import { dto } from "@/generated/client";
import { redirect } from "next/navigation";
import { PUBLIC_ROUTES } from "@/constants/routes";

/* ============================================================================
 * Authentication
 * ========================================================================== */

const auth = await Auth.create();

export async function signInAction(params: dto.SignInRequest) {
  return await auth.signIn(params);
}

export async function signUpAction(params: dto.SignUpRequest) {
  return await auth.signUp(params);
}

export async function signOutAction() {
  await auth.signOut();
  redirect(PUBLIC_ROUTES.SIGN_IN);
}

export async function verifyMagicLinkAction(token: string) {
  return await auth.verifyMagicLink(token);
}

export async function signInSocialAction(params: dto.SignInSocialRequest) {
  return await auth.signInSocial(params);
}

export async function signInSocialCallbackAction(
  provider: string,
  request: dto.SignInSocialCallbackRequest,
) {
  return await auth.signInSocialCallback(provider, request);
}

export async function signInMagicLinkAction(
  request: dto.SignInMagicLinkRequest,
) {
  return await auth.signInMagicLink(request);
}

export async function isAuthenticatedAction() {
  return await auth.isAuthenticated();
}

/* ============================================================================
 * Password / Security
 * ========================================================================== */

export async function changePasswordAction(request: dto.ChangePasswordRequest) {
  return await auth.changePassword(request);
}

export async function forgetPasswordAction(request: dto.ForgetPasswordRequest) {
  return await auth.forgetPassword(request);
}

export async function resetPasswordAction(request: dto.ResetPasswordRequest) {
  return await auth.resetPassword(request);
}

/* ============================================================================
 * Email Verification
 * ========================================================================== */

export async function sendEmailVerificationAction(
  request: dto.SendEmailVerificationRequest,
) {
  return await auth.sendEmailVerification(request);
}

export async function verifyEmailAction(request: dto.VerifyEmailRequest) {
  return await auth.verifyEmail(request);
}

/* ============================================================================
 * Two-Factor Authentication
 * ========================================================================== */

export async function enableTwoFactorAction(
  request: dto.EnableTwoFactorRequest,
) {
  return await auth.enableTwoFactor(request);
}

export async function disableTwoFactorAction() {
  return await auth.disableTwoFactor();
}

export async function verifyTwoFactorAction(
  request: dto.VerifyTwoFactorRequest,
) {
  return await auth.verifyTwoFactor(request);
}

export async function generateBackupCodesAction() {
  return await auth.generateBackupCodes();
}

/* ============================================================================
 * Sessions
 * ========================================================================== */

export async function getSessionsAction() {
  return await auth.getSessions();
}

export async function deleteSessionAction(sessionId: string) {
  return await auth.deleteSession(sessionId);
}

/* ============================================================================
 * Organizations
 * ========================================================================== */

export async function createOrganizationAction(
  request: dto.CreateOrganizationRequest,
) {
  return await auth.createOrganization(request);
}

export async function getOrganizationsAction() {
  return await auth.getOrganizations();
}

export async function getOrganizationAction(organizationId: string) {
  return await auth.getOrganization(organizationId);
}

export async function updateOrganizationAction(
  organizationId: string,
  request: dto.UpdateOrganizationRequest,
) {
  return await auth.updateOrganization(organizationId, request);
}

export async function deleteOrganizationAction(organizationId: string) {
  return await auth.deleteOrganization(organizationId);
}

export async function switchOrganizationAction(
  request: dto.SwitchOrganizationRequest,
) {
  return await auth.switchOrganization(request);
}

/* ============================================================================
 * Members
 * ========================================================================== */

export async function getMembersAction(organizationId: string) {
  return await auth.getMembers(organizationId);
}

export async function updateMemberRoleAction(
  organizationId: string,
  memberId: string,
  request: dto.UpdateMemberRoleRequest,
) {
  return await auth.updateMemberRole(organizationId, memberId, request);
}

export async function deleteMemberAction(
  organizationId: string,
  memberId: string,
) {
  return await auth.deleteMember(organizationId, memberId);
}

/* ============================================================================
 * Invitations
 * ========================================================================== */

export async function createInvitationAction(
  organizationId: string,
  request: dto.CreateInvitationRequest,
) {
  return await auth.createInvitation(organizationId, request);
}

export async function getInvitationsAction(organizationId: string) {
  return await auth.getInvitations(organizationId);
}

export async function acceptInvitationAction(
  organizationId: string,
  invitationId: string,
) {
  return await auth.acceptInvitation(organizationId, invitationId);
}

export async function rejectInvitationAction(
  organizationId: string,
  invitationId: string,
) {
  return await auth.rejectInvitation(organizationId, invitationId);
}

export async function cancelInvitationAction(
  organizationId: string,
  invitationId: string,
) {
  return await auth.cancelInvitation(organizationId, invitationId);
}

/* ============================================================================
 * User
 * ========================================================================== */

export async function getUserAction() {
  return await auth.authentication.Me();
}

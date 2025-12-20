"use server";

import { Auth } from "@/lib/auth-small";
import { dto } from "@/generated/client";
import { redirect } from "next/navigation";

/* ============================================================================
 * Authentication
 * ========================================================================== */

export async function signInAction(params: dto.SignInRequest) {
  const auth = await Auth.create();
  return await auth.signIn(params);
}

export async function signUpAction(params: dto.SignUpRequest) {
  const auth = await Auth.create();
  return await auth.signUp(params);
}

export async function signOutAction() {
  const auth = await Auth.create();
  await auth.signOut();
  redirect("/sign-in");
}

export async function verifyMagicLinkAction(token: string) {
  const auth = await Auth.create();
  return await auth.verifyMagicLink(token);
}

export async function signInSocialAction(params: dto.SignInSocialRequest) {
  const auth = await Auth.create();
  return await auth.signInSocial(params);
}

export async function signInSocialCallbackAction(
  provider: string,
  request: dto.SignInSocialCallbackRequest,
) {
  const auth = await Auth.create();
  return await auth.signInSocialCallback(provider, request);
}

export async function signInMagicLinkAction(
  request: dto.SignInMagicLinkRequest,
) {
  const auth = await Auth.create();
  return await auth.signInMagicLink(request);
}

export async function isAuthenticatedAction() {
  const auth = await Auth.create();
  return await auth.isAuthenticated();
}

/* ============================================================================
 * Password / Security
 * ========================================================================== */

export async function changePasswordAction(request: dto.ChangePasswordRequest) {
  const auth = await Auth.create();
  await auth.ensureFreshSession();
  return await auth.changePassword(request);
}

export async function forgetPasswordAction(request: dto.ForgetPasswordRequest) {
  const auth = await Auth.create();
  return await auth.forgetPassword(request);
}

export async function resetPasswordAction(request: dto.ResetPasswordRequest) {
  const auth = await Auth.create();
  return await auth.resetPassword(request);
}

/* ============================================================================
 * Email Verification
 * ========================================================================== */

export async function sendEmailVerificationAction(
  request: dto.SendEmailVerificationRequest,
) {
  const auth = await Auth.create();
  return await auth.sendEmailVerification(request);
}

export async function verifyEmailAction(request: dto.VerifyEmailRequest) {
  const auth = await Auth.create();
  return await auth.verifyEmail(request);
}

/* ============================================================================
 * Two-Factor Authentication
 * ========================================================================== */

export async function enableTwoFactorAction(
  request: dto.EnableTwoFactorRequest,
) {
  const auth = await Auth.create();
  await auth.ensureFreshSession();
  return await auth.enableTwoFactor(request);
}

export async function disableTwoFactorAction() {
  const auth = await Auth.create();
  await auth.ensureFreshSession();
  return await auth.disableTwoFactor();
}

export async function verifyTwoFactorAction(
  request: dto.VerifyTwoFactorRequest,
) {
  const auth = await Auth.create();
  await auth.ensureFreshSession();
  return await auth.verifyTwoFactor(request);
}

export async function generateBackupCodesAction() {
  const auth = await Auth.create();
  await auth.ensureFreshSession();
  return await auth.generateBackupCodes();
}

/* ============================================================================
 * Sessions
 * ========================================================================== */

export async function getSessionsAction() {
  const auth = await Auth.create();
  return await auth.getSessions();
}

export async function deleteSessionAction(sessionId: string) {
  const auth = await Auth.create();
  await auth.ensureFreshSession();
  return await auth.deleteSession(sessionId);
}

/* ============================================================================
 * Organizations
 * ========================================================================== */

export async function createOrganizationAction(
  request: dto.CreateOrganizationRequest,
) {
  const auth = await Auth.create();
  await auth.ensureFreshSession();
  return await auth.createOrganization(request);
}

export async function getOrganizationsAction() {
  const auth = await Auth.create();
  return await auth.getOrganizations();
}

export async function getOrganizationAction(organizationId: string) {
  const auth = await Auth.create();
  return await auth.getOrganization(organizationId);
}

export async function updateOrganizationAction(
  organizationId: string,
  request: dto.UpdateOrganizationRequest,
) {
  const auth = await Auth.create();
  await auth.ensureFreshSession();
  return await auth.updateOrganization(organizationId, request);
}

export async function deleteOrganizationAction(organizationId: string) {
  const auth = await Auth.create();
  await auth.ensureFreshSession();
  return await auth.deleteOrganization(organizationId);
}

export async function switchOrganizationAction(
  request: dto.SwitchOrganizationRequest,
) {
  const auth = await Auth.create();
  await auth.ensureFreshSession();
  return await auth.switchOrganization(request);
}

/* ============================================================================
 * Members
 * ========================================================================== */

export async function getMembersAction(organizationId: string) {
  const auth = await Auth.create();
  return await auth.getMembers(organizationId);
}

export async function updateMemberRoleAction(
  organizationId: string,
  memberId: string,
  request: dto.UpdateMemberRoleRequest,
) {
  const auth = await Auth.create();
  await auth.ensureFreshSession();
  return await auth.updateMemberRole(organizationId, memberId, request);
}

export async function deleteMemberAction(
  organizationId: string,
  memberId: string,
) {
  const auth = await Auth.create();
  await auth.ensureFreshSession();
  return await auth.deleteMember(organizationId, memberId);
}

/* ============================================================================
 * Invitations
 * ========================================================================== */

export async function createInvitationAction(
  organizationId: string,
  request: dto.CreateInvitationRequest,
) {
  const auth = await Auth.create();
  await auth.ensureFreshSession();
  return await auth.createInvitation(organizationId, request);
}

export async function getInvitationsAction(organizationId: string) {
  const auth = await Auth.create();
  return await auth.getInvitations(organizationId);
}

export async function acceptInvitationAction(
  organizationId: string,
  invitationId: string,
) {
  const auth = await Auth.create();
  await auth.ensureFreshSession();
  return await auth.acceptInvitation(organizationId, invitationId);
}

export async function rejectInvitationAction(
  organizationId: string,
  invitationId: string,
) {
  const auth = await Auth.create();
  await auth.ensureFreshSession();
  return await auth.rejectInvitation(organizationId, invitationId);
}

export async function cancelInvitationAction(
  organizationId: string,
  invitationId: string,
) {
  const auth = await Auth.create();
  await auth.ensureFreshSession();
  return await auth.cancelInvitation(organizationId, invitationId);
}

/* ============================================================================
 * User
 * ========================================================================== */

export async function getUserAction() {
  const auth = await Auth.create();
  return await auth.getUser();
}

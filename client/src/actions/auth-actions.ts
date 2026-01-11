"use server";

import { api } from "@/lib/client";
import { dto } from "@/generated/client";
import { redirect } from "next/navigation";
import { PUBLIC_ROUTES } from "@/constants/routes";

/* ============================================================================
 * Authentication Actions
 * ========================================================================== */

export async function signInAction(params: dto.SignInRequest) {
  try {
    const response = await api.signIn(params);
  } catch (error) {
    console.error("[signIn] API call failed:", error);
  }
}

export async function signUpAction(params: dto.SignUpRequest) {
  try {
    return await api.authentication.SignUp(params);
  } catch (error) {
    console.error("[signUp] API call failed:", error);
  }
}

export async function signOutAction() {
  try {
    await api.signOut();
  } catch (error) {
    console.error("[signOut] Error:", error);
  } finally {
    redirect(PUBLIC_ROUTES.SIGN_IN);
  }
}

export async function magicLinkVerifyAction(
  params: dto.MagicLinkVerifyRequest,
) {
  try {
    await api.magicLinkVerify(params);
  } catch (error) {
    console.error("[magicLinkVerify] Error:", error);
  }
}

export async function signInSocialAction(params: dto.SignInSocialRequest) {
  try {
    await api.authentication.SignInSocial(params);
  } catch (error) {
    console.error("[signInSocial] Error:", error);
  }
}

export async function signInSocialCallbackAction(
  provider: string,
  request: dto.SignInSocialCallbackRequest,
) {
  try {
    await api.signInSocialCallback(provider, request);
  } catch (error) {
    console.error("[signInSocialCallback] Error:", error);
  }
}

export async function signInMagicLinkAction(
  request: dto.SignInMagicLinkRequest,
) {
  try {
    return await api.authentication.SignInMagicLink(request);
  } catch (error) {
    console.error("[signInMagicLink] Error:", error);
  }
}

export async function isAuthenticatedAction(): Promise<boolean> {
  try {
    return await api.isAuthenticated();
  } catch (error) {
    console.error("[isAuthenticated] Error:", error);
    return false;
  }
}

/* ============================================================================
 * Password & Security Actions
 * ========================================================================== */

export async function changePasswordAction(request: dto.ChangePasswordRequest) {
  return await api.authentication.ChangePassword(request);
}

export async function forgetPasswordAction(request: dto.ForgetPasswordRequest) {
  try {
    return await api.authentication.ForgetPassword(request);
  } catch (error) {
    console.error("[forgetPassword] Error:", error);
  }
}

export async function resetPasswordAction(request: dto.ResetPasswordRequest) {
  try {
    return await api.authentication.ResetPassword(request);
  } catch (error) {
    console.error("[resetPassword] Error:", error);
  }
}
/* ============================================================================
 * Email Verification Actions
 * ========================================================================== */

export async function sendEmailVerificationAction(
  request: dto.SendEmailVerificationRequest,
) {
  try {
    return await api.authentication.SendEmailVerification(request);
  } catch (error) {
    console.error("[sendEmailVerification] Error:", error);
    throw error;
  }
}

export async function verifyEmailAction(request: dto.VerifyEmailRequest) {
  try {
    return await api.authentication.VerifyEmail(request);
  } catch (error) {
    console.error("[verifyEmail] Error:", error);
    throw error;
  }
}

/* ============================================================================
 * Two-Factor Authentication Actions
 * ========================================================================== */

export async function enableTwoFactorAction(
  request: dto.EnableTwoFactorRequest,
) {
  try {
    return await api.authentication.EnableTwoFactor(request);
  } catch (error) {
    console.error("[enableTwoFactor] Error:", error);
    throw error;
  }
}

export async function disableTwoFactorAction() {
  try {
    return await api.authentication.DisableTwoFactor();
  } catch (error) {
    console.error("[disableTwoFactor] Error:", error);
    throw error;
  }
}

export async function verifyTwoFactorAction(
  request: dto.VerifyTwoFactorRequest,
) {
  try {
    return await api.authentication.VerifyTwoFactor(request);
  } catch (error) {
    console.error("[verifyTwoFactor] Error:", error);
    throw error;
  }
}

export async function generateBackupCodesAction() {
  try {
    return await api.authentication.GenerateBackupCodes();
  } catch (error) {
    console.error("[generateBackupCodes] Error:", error);
    throw error;
  }
}

/* ============================================================================
 * Session Management Actions
 * ========================================================================== */

export async function getSessionsAction() {
  try {
    return await api.authentication.GetSessions();
  } catch (error) {
    console.error("[getSessions] Error:", error);
    throw error;
  }
}

export async function deleteSessionAction(sessionId: string) {
  try {
    return await api.authentication.DeleteSession(sessionId);
  } catch (error) {
    console.error("[deleteSession] Error:", error);
    throw error;
  }
}

/* ============================================================================
 * Organization Management Actions
 * ========================================================================== */

export async function createOrganizationAction(
  request: dto.CreateOrganizationRequest,
) {
  try {
    return await api.authentication.CreateOrganization(request);
  } catch (error) {
    console.error("[createOrganization] Error:", error);
    throw error;
  }
}

export async function getOrganizationsAction() {
  try {
    return await api.authentication.GetOrganizations();
  } catch (error) {
    console.error("[getOrganizations] Error:", error);
    throw error;
  }
}

export async function getOrganizationAction(organizationId: string) {
  try {
    return await api.authentication.GetOrganization(organizationId);
  } catch (error) {
    console.error("[getOrganization] Error:", error);
    throw error;
  }
}

export async function updateOrganizationAction(
  organizationId: string,
  request: dto.UpdateOrganizationRequest,
) {
  try {
    return await api.authentication.UpdateOrganization(organizationId, request);
  } catch (error) {
    console.error("[updateOrganization] Error:", error);
    throw error;
  }
}

export async function deleteOrganizationAction(organizationId: string) {
  try {
    return await api.authentication.DeleteOrganization(organizationId);
  } catch (error) {
    console.error("[deleteOrganization] Error:", error);
    throw error;
  }
}

export async function switchOrganizationAction(
  request: dto.SwitchOrganizationRequest,
) {
  try {
    return await api.authentication.SwitchOrganization(request);
  } catch (error) {
    console.error("[switchOrganization] Error:", error);
    throw error;
  }
}

/* ============================================================================
 * Member Management Actions
 * ========================================================================== */

export async function getMembersAction(organizationId: string) {
  try {
    return await api.authentication.GetMembers(organizationId);
  } catch (error) {
    console.error("[getMembers] Error:", error);
    throw error;
  }
}

export async function updateMemberRoleAction(
  organizationId: string,
  memberId: string,
  request: dto.UpdateMemberRoleRequest,
) {
  try {
    return await api.authentication.UpdateMemberRole(
      organizationId,
      memberId,
      request,
    );
  } catch (error) {
    console.error("[updateMemberRole] Error:", error);
    throw error;
  }
}

export async function deleteMemberAction(
  organizationId: string,
  memberId: string,
) {
  try {
    return await api.authentication.DeleteMember(organizationId, memberId);
  } catch (error) {
    console.error("[deleteMember] Error:", error);
    throw error;
  }
}

/* ============================================================================
 * Invitation Management Actions
 * ========================================================================== */

export async function createInvitationAction(
  organizationId: string,
  request: dto.CreateInvitationRequest,
) {
  try {
    return await api.authentication.CreateInvitation(organizationId, request);
  } catch (error) {
    console.error("[createInvitation] Error:", error);
    throw error;
  }
}

export async function getInvitationsAction(organizationId: string) {
  try {
    return await api.authentication.GetInvitations(organizationId);
  } catch (error) {
    console.error("[getInvitations] Error:", error);
    throw error;
  }
}

export async function acceptInvitationAction(
  organizationId: string,
  invitationId: string,
) {
  try {
    return await api.authentication.AcceptInvitation(
      organizationId,
      invitationId,
    );
  } catch (error) {
    console.error("[acceptInvitation] Error:", error);
    throw error;
  }
}

export async function rejectInvitationAction(
  organizationId: string,
  invitationId: string,
) {
  try {
    return await api.authentication.RejectInvitation(
      organizationId,
      invitationId,
    );
  } catch (error) {
    console.error("[rejectInvitation] Error:", error);
    throw error;
  }
}

export async function cancelInvitationAction(
  organizationId: string,
  invitationId: string,
) {
  try {
    return await api.authentication.CancelInvitation(
      organizationId,
      invitationId,
    );
  } catch (error) {
    console.error("[cancelInvitation] Error:", error);
    throw error;
  }
}

/* ============================================================================
 * User Profile Actions
 * ========================================================================== */

export async function getUserAction() {
  try {
    return await api.authentication.Me();
  } catch (error) {
    console.error("[getUser] Error:", error);
    throw error;
  }
}

"use server";

import { Auth } from "@/lib/client";
import { dto } from "@/generated/client";
import { redirect } from "next/navigation";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { cookies } from "next/headers";

const getAuth = (accessToken = "") => {
  return Auth(accessToken);
};

/* ============================================================================
 * Token Helpers
 * ========================================================================== */

/* ============================================================================
 * Token Refresh Helper
 * ========================================================================== */

async function withTokenRefresh<T>(
  callback: (auth: ReturnType<typeof Auth>) => Promise<T>,
): Promise<T> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("access_token")?.value;

  if (!accessToken) {
    throw new Error("No access token found");
  }

  const auth = getAuth(accessToken);

  try {
    // Try the request with current token
    return await callback(auth);
  } catch (error: any) {
    // If 401, try to refresh token and retry once
    if (error?.response?.status === 401 || error?.code === 401) {
      const refreshToken = cookieStore.get("refresh_token")?.value;

      if (!refreshToken) {
        throw new Error("No refresh token available for renewal");
      }

      // Refresh the token
      const refreshAuth = getAuth();
      const response = await refreshAuth.authentication.RefreshToken({
        refresh_token: refreshToken,
      });

      if (response.code === 200) {
        const { access_token, refresh_token } = response;
        const newCookieStore = await cookies();
        newCookieStore.set("access_token", access_token);
        newCookieStore.set("refresh_token", refresh_token);

        // Retry with new token
        const newAuth = getAuth(access_token);
        return await callback(newAuth);
      }
    }

    // If refresh failed or other error, throw original error
    throw error;
  }
}

/* ============================================================================
 * Authentication
 * ========================================================================== */

export async function signInAction(params: dto.SignInRequest) {
  const auth = getAuth();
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
  const auth = getAuth();
  return await auth.authentication.SignUp(params);
}

export async function signOutAction() {
  try {
    const cookieStore = await cookies();
    const accessToken = cookieStore.get("access_token")?.value;
    const refreshToken = cookieStore.get("refresh_token")?.value;

    if (accessToken && refreshToken) {
      try {
        const auth = getAuth(accessToken);
        await auth.authentication.SignOut({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
      } catch (error) {
        console.error("Error revoking token on backend:", error);
        // Continue with local logout even if revoke fails
      }
    }
  } catch (error) {
    console.error("Error during sign out:", error);
  } finally {
    const cookieStore = await cookies();
    cookieStore.delete("access_token");
    cookieStore.delete("refresh_token");
    redirect(PUBLIC_ROUTES.SIGN_IN);
  }
}

export async function magicLinkVerifyAction(
  params: dto.MagicLinkVerifyRequest,
) {
  const auth = getAuth();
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
  const auth = getAuth();
  return await auth.authentication.SignInSocial(params);
}

export async function signInSocialCallbackAction(
  provider: string,
  request: dto.SignInSocialCallbackRequest,
) {
  const auth = getAuth();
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
  const auth = getAuth();
  return await auth.authentication.SignInMagicLink(request);
}

export async function isAuthenticatedAction(): Promise<boolean> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("access_token")?.value;
  return !!accessToken;
}

/* ============================================================================
 * Password / Security (with auto-refresh)
 * ========================================================================== */

export async function changePasswordAction(request: dto.ChangePasswordRequest) {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.ChangePassword(request);
  });
}

export async function forgetPasswordAction(request: dto.ForgetPasswordRequest) {
  const auth = getAuth();
  return await auth.authentication.ForgetPassword(request);
}

export async function resetPasswordAction(request: dto.ResetPasswordRequest) {
  const auth = getAuth();
  return await auth.authentication.ResetPassword(request);
}

/* ============================================================================
 * Email Verification
 * ========================================================================== */

export async function sendEmailVerificationAction(
  request: dto.SendEmailVerificationRequest,
) {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.SendEmailVerification(request);
  });
}

export async function verifyEmailAction(request: dto.VerifyEmailRequest) {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.VerifyEmail(request);
  });
}

/* ============================================================================
 * Two-Factor Authentication
 * ========================================================================== */

export async function enableTwoFactorAction(
  request: dto.EnableTwoFactorRequest,
) {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.EnableTwoFactor(request);
  });
}

export async function disableTwoFactorAction() {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.DisableTwoFactor();
  });
}

export async function verifyTwoFactorAction(
  request: dto.VerifyTwoFactorRequest,
) {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.VerifyTwoFactor(request);
  });
}

export async function generateBackupCodesAction() {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.GenerateBackupCodes();
  });
}

/* ============================================================================
 * Sessions
 * ========================================================================== */

export async function getSessionsAction() {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.GetSessions();
  });
}

export async function deleteSessionAction(sessionId: string) {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.DeleteSession(sessionId);
  });
}

/* ============================================================================
 * Organizations
 * ========================================================================== */

export async function createOrganizationAction(
  request: dto.CreateOrganizationRequest,
) {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.CreateOrganization(request);
  });
}

export async function getOrganizationsAction() {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.GetOrganizations();
  });
}

export async function getOrganizationAction(organizationId: string) {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.GetOrganization(organizationId);
  });
}

export async function updateOrganizationAction(
  organizationId: string,
  request: dto.UpdateOrganizationRequest,
) {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.UpdateOrganization(
      organizationId,
      request,
    );
  });
}

export async function deleteOrganizationAction(organizationId: string) {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.DeleteOrganization(organizationId);
  });
}

export async function switchOrganizationAction(
  request: dto.SwitchOrganizationRequest,
) {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.SwitchOrganization(request);
  });
}

/* ============================================================================
 * Members
 * ========================================================================== */

export async function getMembersAction(organizationId: string) {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.GetMembers(organizationId);
  });
}

export async function updateMemberRoleAction(
  organizationId: string,
  memberId: string,
  request: dto.UpdateMemberRoleRequest,
) {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.UpdateMemberRole(
      organizationId,
      memberId,
      request,
    );
  });
}

export async function deleteMemberAction(
  organizationId: string,
  memberId: string,
) {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.DeleteMember(organizationId, memberId);
  });
}

/* ============================================================================
 * Invitations
 * ========================================================================== */

export async function createInvitationAction(
  organizationId: string,
  request: dto.CreateInvitationRequest,
) {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.CreateInvitation(organizationId, request);
  });
}

export async function getInvitationsAction(organizationId: string) {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.GetInvitations(organizationId);
  });
}

export async function acceptInvitationAction(
  organizationId: string,
  invitationId: string,
) {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.AcceptInvitation(
      organizationId,
      invitationId,
    );
  });
}

export async function rejectInvitationAction(
  organizationId: string,
  invitationId: string,
) {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.RejectInvitation(
      organizationId,
      invitationId,
    );
  });
}

export async function cancelInvitationAction(
  organizationId: string,
  invitationId: string,
) {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.CancelInvitation(
      organizationId,
      invitationId,
    );
  });
}

/* ============================================================================
 * User
 * ========================================================================== */

export async function getUserAction() {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.Me();
  });
}

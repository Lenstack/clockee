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

async function saveTokens(access_token: string, refresh_token: string) {
  const cookieStore = await cookies();

  cookieStore.set("access_token", access_token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });

  cookieStore.set("refresh_token", refresh_token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days – adjust to match your backend
  });
}

async function clearTokens() {
  const cookieStore = await cookies();
  cookieStore.delete("access_token");
  cookieStore.delete("refresh_token");
}

/* ============================================================================
 * Auto Refresh Tokens
 * ========================================================================== */

export async function withTokenRefresh<T>(
  callback: (auth: ReturnType<typeof getAuth>) => Promise<T>,
): Promise<T> {
  const cookieStore = await cookies();
  let accessToken = cookieStore.get("access_token")?.value ?? "";
  const refreshToken = cookieStore.get("refresh_token")?.value;

  // If no refresh token, user is not logged in → redirect to sign in
  if (!refreshToken) {
    redirect(PUBLIC_ROUTES.SIGN_IN);
  }

  const execute = async (token: string) => {
    const auth = getAuth(token);
    return callback(auth);
  };

  // Initial attempt with current access token
  let result = await execute(accessToken);

  // Detect 401 (adjust if your API uses a different code/field)
  const isUnauthorized = (res: any): boolean =>
    res && typeof res === "object" && "code" in res && res.code === 401;

  if (isUnauthorized(result)) {
    try {
      // Refresh token request (no access token in header)
      const refreshAuth = getAuth();
      const refreshResponse = await refreshAuth.authentication.RefreshToken({
        refresh_token: refreshToken,
      });

      if (refreshResponse.code === 200) {
        const { access_token, refresh_token } = refreshResponse;
        const newRefreshToken = refresh_token ?? refreshToken; // use new one if rotated

        await saveTokens(access_token, newRefreshToken);

        // Retry original request
        result = await execute(access_token);
      } else {
        // Refresh failed → logout
        await clearTokens();
        redirect(PUBLIC_ROUTES.SIGN_IN);
      }
    } catch (error) {
      console.error("Token refresh failed:", error);
      await clearTokens();
      redirect(PUBLIC_ROUTES.SIGN_IN);
    }

    // If still unauthorized after refresh → logout
    if (isUnauthorized(result)) {
      await clearTokens();
      redirect(PUBLIC_ROUTES.SIGN_IN);
    }
  }

  return result;
}

/* ============================================================================
 * Authentication
 * ========================================================================== */

export async function signInAction(params: dto.SignInRequest) {
  const auth = getAuth();
  const response = await auth.authentication.SignIn(params);
  if (response.code === 200) {
    const { access_token, refresh_token } = response;
    await saveTokens(access_token, refresh_token);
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
      // Optional: revoke refresh token server-side if your API supports it
      // Example endpoint (adjust name if different – e.g. RevokeToken, Logout)
      // If no such endpoint exists, just comment this block out
      try {
        const auth = getAuth(accessToken);
        // await auth.authentication.Logout({ refresh_token: refreshToken });
        // or await auth.authentication.RevokeToken({ refresh_token: refreshToken });
      } catch (error) {
        console.error("Error revoking token on backend:", error);
        // Continue with local logout even if revoke fails
      }
    }
  } catch (error) {
    console.error("Error during sign out:", error);
  } finally {
    await clearTokens();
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
    await saveTokens(access_token, refresh_token);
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
    await saveTokens(access_token, refresh_token);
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
 * Members (with auto-refresh)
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
 * Invitations (with auto-refresh)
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
 * User (with auto-refresh)
 * ========================================================================== */

export async function getUserAction() {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.Me();
  });
}

"use server";

import { Auth } from "@/lib/client";
import { dto } from "@/generated/client";
import { redirect } from "next/navigation";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { cookies } from "next/headers";

/* ============================================================================
 * Types & Constants
 * ========================================================================== */

interface TokenPair {
  accessToken: string | undefined;
  refreshToken: string | undefined;
}

interface AuthResponse<T = unknown> {
  code: number;
  access_token?: string;
  refresh_token?: string;
  data?: T;
}

const TOKEN_CONFIG = {
  ACCESS_TOKEN: {
    name: "access_token",
    maxAge: 60 * 10, // 10 minutes
  },
  REFRESH_TOKEN: {
    name: "refresh_token",
    maxAge: 60 * 60 * 24 * 14, // 14 days
  },
} as const;

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

/* ============================================================================
 * Error Handling
 * ========================================================================== */

class AuthError extends Error {
  constructor(
    message: string,
    public code?: number,
    public originalError?: unknown,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

function handleAuthError(error: unknown, context: string): never {
  console.error(`[Auth Error - ${context}]:`, error);

  if (error instanceof AuthError) {
    throw error;
  }

  throw new AuthError(`Authentication failed in ${context}`, 500, error);
}

/* ============================================================================
 * Token Management
 * ========================================================================== */

async function getTokens(): Promise<TokenPair> {
  try {
    const cookieStore = await cookies();
    const accessToken = cookieStore.get(TOKEN_CONFIG.ACCESS_TOKEN.name)?.value;
    const refreshToken = cookieStore.get(
      TOKEN_CONFIG.REFRESH_TOKEN.name,
    )?.value;

    return { accessToken, refreshToken };
  } catch (error) {
    handleAuthError(error, "getTokens");
  }
}

async function saveTokens(
  accessToken: string,
  refreshToken: string,
): Promise<void> {
  try {
    const cookieStore = await cookies();

    cookieStore.set(TOKEN_CONFIG.ACCESS_TOKEN.name, accessToken, {
      ...COOKIE_OPTIONS,
      maxAge: TOKEN_CONFIG.ACCESS_TOKEN.maxAge,
    });

    cookieStore.set(TOKEN_CONFIG.REFRESH_TOKEN.name, refreshToken, {
      ...COOKIE_OPTIONS,
      maxAge: TOKEN_CONFIG.REFRESH_TOKEN.maxAge,
    });
  } catch (error) {
    handleAuthError(error, "saveTokens");
  }
}

async function clearTokens(): Promise<void> {
  try {
    const cookieStore = await cookies();
    cookieStore.delete(TOKEN_CONFIG.ACCESS_TOKEN.name);
    cookieStore.delete(TOKEN_CONFIG.REFRESH_TOKEN.name);
  } catch (error) {
    console.error("[clearTokens] Error:", error);
    // Don't throw - clearing tokens should be resilient
  }
}

/* ============================================================================
 * Auth Client Factory
 * ========================================================================== */

async function createAuthClient(
  token?: string,
): Promise<ReturnType<typeof Auth>> {
  try {
    const { accessToken } = await getTokens();
    return Auth(token ?? accessToken ?? "");
  } catch (error) {
    handleAuthError(error, "createAuthClient");
  }
}

/* ============================================================================
 * Token Refresh Logic
 * ========================================================================== */

async function refreshTokens(): Promise<TokenPair> {
  try {
    const { refreshToken } = await getTokens();

    if (!refreshToken) {
      throw new AuthError("No refresh token available", 401);
    }

    const auth = await createAuthClient();
    const response = await auth.authentication.RefreshToken({
      refresh_token: refreshToken,
    });

    if (
      response.code === 200 &&
      response.access_token &&
      response.refresh_token
    ) {
      await saveTokens(response.access_token, response.refresh_token);
      return {
        accessToken: response.access_token,
        refreshToken: response.refresh_token,
      };
    }

    throw new AuthError("Token refresh failed", response.code);
  } catch (error) {
    await clearTokens();
    handleAuthError(error, "refreshTokens");
  }
}

async function withAutoRefreshToken<T>(
  callback: (auth: ReturnType<typeof Auth>) => Promise<T>,
): Promise<T> {
  try {
    const auth = await createAuthClient();
    return await callback(auth);
  } catch (error: any) {
    // Retry once with refreshed token if unauthorized
    if (error?.code === 401 || error?.response?.status === 401) {
      try {
        const { accessToken } = await refreshTokens();
        const newAuth = await createAuthClient(accessToken);
        return await callback(newAuth);
      } catch (refreshError) {
        await clearTokens();
        throw new AuthError(
          "Session expired. Please sign in again.",
          401,
          refreshError,
        );
      }
    }

    throw error;
  }
}

/* ============================================================================
 * Authentication Actions
 * ========================================================================== */

export async function signInAction(
  params: dto.SignInRequest,
): Promise<AuthResponse> {
  try {
    const auth = await createAuthClient();
    const response = await auth.authentication.SignIn(params);

    if (
      response.code === 200 &&
      response.access_token &&
      response.refresh_token
    ) {
      await saveTokens(response.access_token, response.refresh_token);
    }

    return response;
  } catch (error) {
    handleAuthError(error, "signIn");
  }
}

export async function signUpAction(
  params: dto.SignUpRequest,
): Promise<AuthResponse> {
  try {
    const auth = await createAuthClient();
    return await auth.authentication.SignUp(params);
  } catch (error) {
    handleAuthError(error, "signUp");
  }
}

export async function signOutAction(): Promise<never> {
  try {
    const { accessToken, refreshToken } = await getTokens();

    if (accessToken && refreshToken) {
      try {
        const auth = await createAuthClient(accessToken);
        await auth.authentication.SignOut({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
      } catch (error) {
        console.error("[signOut] API call failed:", error);
        // Continue with local cleanup even if API fails
      }
    }
  } catch (error) {
    console.error("[signOut] Error:", error);
  } finally {
    await clearTokens();
    redirect(PUBLIC_ROUTES.SIGN_IN);
  }
}

export async function magicLinkVerifyAction(
  params: dto.MagicLinkVerifyRequest,
): Promise<AuthResponse> {
  try {
    const auth = await createAuthClient();
    const response = await auth.authentication.MagicLinkVerify(params);

    if (
      response.code === 200 &&
      response.access_token &&
      response.refresh_token
    ) {
      await saveTokens(response.access_token, response.refresh_token);
    }

    return response;
  } catch (error) {
    handleAuthError(error, "magicLinkVerify");
  }
}

export async function signInSocialAction(
  params: dto.SignInSocialRequest,
): Promise<AuthResponse> {
  try {
    const auth = await createAuthClient();
    return await auth.authentication.SignInSocial(params);
  } catch (error) {
    handleAuthError(error, "signInSocial");
  }
}

export async function signInSocialCallbackAction(
  provider: string,
  request: dto.SignInSocialCallbackRequest,
): Promise<AuthResponse> {
  try {
    const auth = await createAuthClient();
    const response = await auth.authentication.SignInSocialCallback(
      provider,
      request,
    );

    if (
      response.code === 200 &&
      response.access_token &&
      response.refresh_token
    ) {
      await saveTokens(response.access_token, response.refresh_token);
    }

    return response;
  } catch (error) {
    handleAuthError(error, "signInSocialCallback");
  }
}

export async function signInMagicLinkAction(
  request: dto.SignInMagicLinkRequest,
): Promise<AuthResponse> {
  try {
    const auth = await createAuthClient();
    return await auth.authentication.SignInMagicLink(request);
  } catch (error) {
    handleAuthError(error, "signInMagicLink");
  }
}

export async function isAuthenticatedAction(): Promise<boolean> {
  try {
    const { refreshToken } = await getTokens();
    return !!refreshToken;
  } catch (error) {
    console.error("[isAuthenticated] Error:", error);
    return false;
  }
}

/* ============================================================================
 * Password & Security Actions
 * ========================================================================== */

export async function changePasswordAction(
  request: dto.ChangePasswordRequest,
): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) =>
    auth.authentication.ChangePassword(request),
  );
}

export async function forgetPasswordAction(
  request: dto.ForgetPasswordRequest,
): Promise<AuthResponse> {
  try {
    const auth = await createAuthClient();
    return await auth.authentication.ForgetPassword(request);
  } catch (error) {
    handleAuthError(error, "forgetPassword");
  }
}

export async function resetPasswordAction(
  request: dto.ResetPasswordRequest,
): Promise<AuthResponse> {
  try {
    const auth = await createAuthClient();
    return await auth.authentication.ResetPassword(request);
  } catch (error) {
    handleAuthError(error, "resetPassword");
  }
}

/* ============================================================================
 * Email Verification Actions
 * ========================================================================== */

export async function sendEmailVerificationAction(
  request: dto.SendEmailVerificationRequest,
): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) =>
    auth.authentication.SendEmailVerification(request),
  );
}

export async function verifyEmailAction(
  request: dto.VerifyEmailRequest,
): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) =>
    auth.authentication.VerifyEmail(request),
  );
}

/* ============================================================================
 * Two-Factor Authentication Actions
 * ========================================================================== */

export async function enableTwoFactorAction(
  request: dto.EnableTwoFactorRequest,
): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) =>
    auth.authentication.EnableTwoFactor(request),
  );
}

export async function disableTwoFactorAction(): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) => auth.authentication.DisableTwoFactor());
}

export async function verifyTwoFactorAction(
  request: dto.VerifyTwoFactorRequest,
): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) =>
    auth.authentication.VerifyTwoFactor(request),
  );
}

export async function generateBackupCodesAction(): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) =>
    auth.authentication.GenerateBackupCodes(),
  );
}

/* ============================================================================
 * Session Management Actions
 * ========================================================================== */

export async function getSessionsAction(): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) => auth.authentication.GetSessions());
}

export async function deleteSessionAction(
  sessionId: string,
): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) =>
    auth.authentication.DeleteSession(sessionId),
  );
}

/* ============================================================================
 * Organization Management Actions
 * ========================================================================== */

export async function createOrganizationAction(
  request: dto.CreateOrganizationRequest,
): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) =>
    auth.authentication.CreateOrganization(request),
  );
}

export async function getOrganizationsAction(): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) => auth.authentication.GetOrganizations());
}

export async function getOrganizationAction(
  organizationId: string,
): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) =>
    auth.authentication.GetOrganization(organizationId),
  );
}

export async function updateOrganizationAction(
  organizationId: string,
  request: dto.UpdateOrganizationRequest,
): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) =>
    auth.authentication.UpdateOrganization(organizationId, request),
  );
}

export async function deleteOrganizationAction(
  organizationId: string,
): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) =>
    auth.authentication.DeleteOrganization(organizationId),
  );
}

export async function switchOrganizationAction(
  request: dto.SwitchOrganizationRequest,
): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) =>
    auth.authentication.SwitchOrganization(request),
  );
}

/* ============================================================================
 * Member Management Actions
 * ========================================================================== */

export async function getMembersAction(
  organizationId: string,
): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) =>
    auth.authentication.GetMembers(organizationId),
  );
}

export async function updateMemberRoleAction(
  organizationId: string,
  memberId: string,
  request: dto.UpdateMemberRoleRequest,
): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) =>
    auth.authentication.UpdateMemberRole(organizationId, memberId, request),
  );
}

export async function deleteMemberAction(
  organizationId: string,
  memberId: string,
): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) =>
    auth.authentication.DeleteMember(organizationId, memberId),
  );
}

/* ============================================================================
 * Invitation Management Actions
 * ========================================================================== */

export async function createInvitationAction(
  organizationId: string,
  request: dto.CreateInvitationRequest,
): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) =>
    auth.authentication.CreateInvitation(organizationId, request),
  );
}

export async function getInvitationsAction(
  organizationId: string,
): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) =>
    auth.authentication.GetInvitations(organizationId),
  );
}

export async function acceptInvitationAction(
  organizationId: string,
  invitationId: string,
): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) =>
    auth.authentication.AcceptInvitation(organizationId, invitationId),
  );
}

export async function rejectInvitationAction(
  organizationId: string,
  invitationId: string,
): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) =>
    auth.authentication.RejectInvitation(organizationId, invitationId),
  );
}

export async function cancelInvitationAction(
  organizationId: string,
  invitationId: string,
): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) =>
    auth.authentication.CancelInvitation(organizationId, invitationId),
  );
}

/* ============================================================================
 * User Profile Actions
 * ========================================================================== */

export async function getUserAction(): Promise<AuthResponse> {
  return withAutoRefreshToken((auth) => auth.authentication.Me());
}

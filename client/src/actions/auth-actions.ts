"use server";

import { Auth } from "@/lib/client";
import { dto } from "@/generated/client";
import { redirect } from "next/navigation";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { cookies } from "next/headers";
import { cache } from "react";

/* ============================================================================
 * Types & Constants
 * ========================================================================== */

interface TokenPair {
  accessToken: string | undefined;
  refreshToken: string | undefined;
}

type AuthResponse<T = any> = T & {
  code: number;
  access_token?: string;
  refresh_token?: string;
};

const TOKEN_CONFIG = {
  ACCESS_TOKEN: {
    name: "access_token",
    maxAge: 60 * 10, // 10 minutes
    refreshThreshold: 60 * 2, // Refresh 5 minutes before expiry
  },
  REFRESH_TOKEN: {
    name: "refresh_token",
    maxAge: 60 * 60 * 24 * 14, // 14 days
  },
  EXPIRY_SUFFIX: "_expiry",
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
 * Token Reading (Cached for Server Components)
 * ========================================================================== */

export const getTokens = cache(async (): Promise<TokenPair> => {
  try {
    const cookieStore = await cookies();
    const accessToken = cookieStore.get(TOKEN_CONFIG.ACCESS_TOKEN.name)?.value;
    const refreshToken = cookieStore.get(
      TOKEN_CONFIG.REFRESH_TOKEN.name,
    )?.value;

    return { accessToken, refreshToken };
  } catch (error) {
    console.error("[getTokens] Error:", error);
    return { accessToken: undefined, refreshToken: undefined };
  }
});

export const getTokenExpiry = cache(async (): Promise<number | null> => {
  try {
    const cookieStore = await cookies();
    const expiryStr = cookieStore.get(
      `${TOKEN_CONFIG.ACCESS_TOKEN.name}${TOKEN_CONFIG.EXPIRY_SUFFIX}`,
    )?.value;

    return expiryStr ? parseInt(expiryStr, 10) : null;
  } catch (error) {
    console.error("[getTokenExpiry] Error:", error);
    return null;
  }
});

export const shouldRefreshToken = cache(async (): Promise<boolean> => {
  try {
    const expiry = await getTokenExpiry();

    if (!expiry) return true;

    const now = Date.now();
    const timeUntilExpiry = expiry - now;

    // Refresh if token expires in less than threshold
    return timeUntilExpiry < TOKEN_CONFIG.ACCESS_TOKEN.refreshThreshold * 1000;
  } catch (error) {
    console.error("[shouldRefreshToken] Error:", error);
    return true;
  }
});

export const isAuthenticated = cache(async (): Promise<boolean> => {
  try {
    const { refreshToken } = await getTokens();
    return !!refreshToken;
  } catch (error) {
    console.error("[isAuthenticated] Error:", error);
    return false;
  }
});

/* ============================================================================
 * Token Writing (Only in Server Actions)
 * ========================================================================== */

async function saveTokens(
  accessToken: string,
  refreshToken: string,
): Promise<void> {
  const cookieStore = await cookies();
  const now = Date.now();

  cookieStore.set(TOKEN_CONFIG.ACCESS_TOKEN.name, accessToken, {
    ...COOKIE_OPTIONS,
    maxAge: TOKEN_CONFIG.ACCESS_TOKEN.maxAge,
  });

  cookieStore.set(
    `${TOKEN_CONFIG.ACCESS_TOKEN.name}${TOKEN_CONFIG.EXPIRY_SUFFIX}`,
    (now + TOKEN_CONFIG.ACCESS_TOKEN.maxAge * 1000).toString(),
    {
      ...COOKIE_OPTIONS,
      maxAge: TOKEN_CONFIG.ACCESS_TOKEN.maxAge,
    },
  );

  cookieStore.set(TOKEN_CONFIG.REFRESH_TOKEN.name, refreshToken, {
    ...COOKIE_OPTIONS,
    maxAge: TOKEN_CONFIG.REFRESH_TOKEN.maxAge,
  });
}

async function clearTokens(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(TOKEN_CONFIG.ACCESS_TOKEN.name);
  cookieStore.delete(
    `${TOKEN_CONFIG.ACCESS_TOKEN.name}${TOKEN_CONFIG.EXPIRY_SUFFIX}`,
  );
  cookieStore.delete(TOKEN_CONFIG.REFRESH_TOKEN.name);
}

/* ============================================================================
 * Token Refresh (Server Action Only)
 * ========================================================================== */

export async function refreshTokensAction(): Promise<TokenPair> {
  try {
    const { refreshToken } = await getTokens();

    if (!refreshToken) {
      throw new AuthError("No refresh token available", 401);
    }

    const auth = Auth("");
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

/* ============================================================================
 * Auth Client Factory
 * ========================================================================== */

async function getAuthClient(): Promise<ReturnType<typeof Auth>> {
  const { accessToken } = await getTokens();

  if (!accessToken) {
    throw new AuthError("No access token available", 401);
  }

  return Auth(accessToken);
}

function createUnauthenticatedClient(): ReturnType<typeof Auth> {
  return Auth("");
}

/* ============================================================================
 * Wrapper for Authenticated Actions
 * ========================================================================== */

async function executeWithAuth<T>(
  callback: (auth: ReturnType<typeof Auth>) => Promise<T>,
): Promise<T> {
  try {
    const auth = await getAuthClient();
    return await callback(auth);
  } catch (error: any) {
    // On 401, try to refresh and retry once
    if (error?.code === 401 || error?.response?.status === 401) {
      try {
        await refreshTokensAction();
        const auth = await getAuthClient();
        return await callback(auth);
      } catch (retryError) {
        await clearTokens();
        throw new AuthError(
          "Session expired. Please sign in again.",
          401,
          retryError,
        );
      }
    }

    if (error instanceof AuthError) {
      throw error;
    }

    // Log the error but return the original API response instead of throwing
    console.error("[executeWithAuth] Request failed:", error);

    // Return the error response as-is so the UI can handle it gracefully
    return error as T;
  }
}

// Simple wrapper for authenticated actions - refresh is handled by middleware/isAuthenticatedAction
async function withAuth<T>(
  callback: (auth: ReturnType<typeof Auth>) => Promise<T>,
): Promise<T> {
  return executeWithAuth(callback);
}

/* ============================================================================
 * Authentication Actions
 * ========================================================================== */

export async function signInAction(
  params: dto.SignInRequest,
): Promise<AuthResponse<dto.SignInResponse>> {
  try {
    const auth = createUnauthenticatedClient();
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
): Promise<AuthResponse<dto.SignUpResponse>> {
  try {
    const auth = createUnauthenticatedClient();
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
        const auth = Auth(accessToken);
        await auth.authentication.SignOut({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
      } catch (error) {
        console.error("[signOut] API call failed:", error);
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
): Promise<AuthResponse<dto.MagicLinkVerifyResponse>> {
  try {
    const auth = createUnauthenticatedClient();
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
): Promise<AuthResponse<dto.SignInSocialResponse>> {
  try {
    const auth = createUnauthenticatedClient();
    return await auth.authentication.SignInSocial(params);
  } catch (error) {
    handleAuthError(error, "signInSocial");
  }
}

export async function signInSocialCallbackAction(
  provider: string,
  request: dto.SignInSocialCallbackRequest,
): Promise<AuthResponse<dto.SignInSocialCallbackResponse>> {
  try {
    const auth = createUnauthenticatedClient();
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
): Promise<AuthResponse<dto.SignInMagicLinkResponse>> {
  try {
    const auth = createUnauthenticatedClient();
    return await auth.authentication.SignInMagicLink(request);
  } catch (error) {
    handleAuthError(error, "signInMagicLink");
  }
}

export async function isAuthenticatedAction(): Promise<boolean> {
  try {
    const { refreshToken } = await getTokens();

    if (!refreshToken) {
      return false;
    }

    const needsRefresh = await shouldRefreshToken();

    if (needsRefresh) {
      try {
        await refreshTokensAction();
      } catch (error) {
        console.error("[isAuthenticatedAction] Refresh failed:", error);
        // Token refresh failed, user needs to re-authenticate
        await clearTokens();
        return false;
      }
    }

    return true;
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
): Promise<AuthResponse<dto.ChangePasswordResponse>> {
  return withAuth((auth) => auth.authentication.ChangePassword(request));
}

export async function forgetPasswordAction(
  request: dto.ForgetPasswordRequest,
): Promise<AuthResponse<dto.ForgetPasswordResponse>> {
  try {
    const auth = createUnauthenticatedClient();
    return await auth.authentication.ForgetPassword(request);
  } catch (error) {
    handleAuthError(error, "forgetPassword");
  }
}

export async function resetPasswordAction(
  request: dto.ResetPasswordRequest,
): Promise<AuthResponse<dto.ResetPasswordResponse>> {
  try {
    const auth = createUnauthenticatedClient();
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
): Promise<AuthResponse<dto.SendEmailVerificationResponse>> {
  return withAuth((auth) => auth.authentication.SendEmailVerification(request));
}

export async function verifyEmailAction(
  request: dto.VerifyEmailRequest,
): Promise<AuthResponse<dto.VerifyEmailResponse>> {
  return withAuth((auth) => auth.authentication.VerifyEmail(request));
}

/* ============================================================================
 * Two-Factor Authentication Actions
 * ========================================================================== */

export async function enableTwoFactorAction(
  request: dto.EnableTwoFactorRequest,
): Promise<AuthResponse<dto.EnableTwoFactorResponse>> {
  return withAuth((auth) => auth.authentication.EnableTwoFactor(request));
}

export async function disableTwoFactorAction(): Promise<
  AuthResponse<dto.DisableTwoFactorResponse>
> {
  return withAuth((auth) => auth.authentication.DisableTwoFactor());
}

export async function verifyTwoFactorAction(
  request: dto.VerifyTwoFactorRequest,
): Promise<AuthResponse<dto.VerifyTwoFactorResponse>> {
  return withAuth((auth) => auth.authentication.VerifyTwoFactor(request));
}

export async function generateBackupCodesAction(): Promise<
  AuthResponse<dto.GenerateBackupCodesResponse>
> {
  return withAuth((auth) => auth.authentication.GenerateBackupCodes());
}

/* ============================================================================
 * Session Management Actions
 * ========================================================================== */

export async function getSessionsAction(): Promise<
  AuthResponse<dto.GetSessionsResponse>
> {
  return withAuth((auth) => auth.authentication.GetSessions());
}

export async function deleteSessionAction(
  sessionId: string,
): Promise<AuthResponse<dto.DeleteSessionResponse>> {
  return withAuth((auth) => auth.authentication.DeleteSession(sessionId));
}

/* ============================================================================
 * Organization Management Actions
 * ========================================================================== */

export async function createOrganizationAction(
  request: dto.CreateOrganizationRequest,
): Promise<AuthResponse<dto.CreateOrganizationResponse>> {
  return withAuth((auth) => auth.authentication.CreateOrganization(request));
}

export async function getOrganizationsAction(): Promise<
  AuthResponse<dto.GetOrganizationsResponse>
> {
  return withAuth((auth) => auth.authentication.GetOrganizations());
}

export async function getOrganizationAction(
  organizationId: string,
): Promise<AuthResponse<dto.GetOrganizationResponse>> {
  return withAuth((auth) =>
    auth.authentication.GetOrganization(organizationId),
  );
}

export async function updateOrganizationAction(
  organizationId: string,
  request: dto.UpdateOrganizationRequest,
): Promise<AuthResponse<dto.UpdateOrganizationResponse>> {
  return withAuth((auth) =>
    auth.authentication.UpdateOrganization(organizationId, request),
  );
}

export async function deleteOrganizationAction(
  organizationId: string,
): Promise<AuthResponse<dto.DeleteOrganizationResponse>> {
  return withAuth((auth) =>
    auth.authentication.DeleteOrganization(organizationId),
  );
}

export async function switchOrganizationAction(
  request: dto.SwitchOrganizationRequest,
): Promise<AuthResponse<dto.SwitchOrganizationResponse>> {
  return withAuth((auth) => auth.authentication.SwitchOrganization(request));
}

/* ============================================================================
 * Member Management Actions
 * ========================================================================== */

export async function getMembersAction(
  organizationId: string,
): Promise<AuthResponse<dto.GetMembersResponse>> {
  return withAuth((auth) => auth.authentication.GetMembers(organizationId));
}

export async function updateMemberRoleAction(
  organizationId: string,
  memberId: string,
  request: dto.UpdateMemberRoleRequest,
): Promise<AuthResponse<dto.UpdateMemberRoleResponse>> {
  return withAuth((auth) =>
    auth.authentication.UpdateMemberRole(organizationId, memberId, request),
  );
}

export async function deleteMemberAction(
  organizationId: string,
  memberId: string,
): Promise<AuthResponse<dto.DeleteMemberResponse>> {
  return withAuth((auth) =>
    auth.authentication.DeleteMember(organizationId, memberId),
  );
}

/* ============================================================================
 * Invitation Management Actions
 * ========================================================================== */

export async function createInvitationAction(
  organizationId: string,
  request: dto.CreateInvitationRequest,
): Promise<AuthResponse<dto.CreateInvitationResponse>> {
  return withAuth((auth) =>
    auth.authentication.CreateInvitation(organizationId, request),
  );
}

export async function getInvitationsAction(
  organizationId: string,
): Promise<AuthResponse<dto.GetInvitationsResponse>> {
  return withAuth((auth) => auth.authentication.GetInvitations(organizationId));
}

export async function acceptInvitationAction(
  organizationId: string,
  invitationId: string,
): Promise<AuthResponse<dto.AcceptInvitationResponse>> {
  return withAuth((auth) =>
    auth.authentication.AcceptInvitation(organizationId, invitationId),
  );
}

export async function rejectInvitationAction(
  organizationId: string,
  invitationId: string,
): Promise<AuthResponse<dto.RejectInvitationResponse>> {
  return withAuth((auth) =>
    auth.authentication.RejectInvitation(organizationId, invitationId),
  );
}

export async function cancelInvitationAction(
  organizationId: string,
  invitationId: string,
): Promise<AuthResponse<dto.CancelInvitationResponse>> {
  return withAuth((auth) =>
    auth.authentication.CancelInvitation(organizationId, invitationId),
  );
}

/* ============================================================================
 * User Profile Actions
 * ========================================================================== */

export async function getUserAction(): Promise<AuthResponse<dto.MeResponse>> {
  return withAuth((auth) => auth.authentication.Me());
}

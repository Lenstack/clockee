"use server";

import {
  createServerApi,
  storeAuthTokens,
  clearAuthTokens,
  isAuthenticated,
  getAuthTokens,
} from "@/lib/api";
import { dto } from "@/generated/client";
import { redirect } from "next/navigation";
import { PUBLIC_ROUTES } from "@/constants/routes";

/* ============================================================================
   Authentication Actions
   ========================================================================== */

export async function signInAction(params: dto.SignInRequest) {
  const api = await createServerApi("public");
  try {
    const response = await api.authentication.SignIn(params);
    if (response.code === 200) {
      await storeAuthTokens(
        response.access_token,
        response.refresh_token,
        response.expires_at,
      );
    }
    return response;
  } catch (error) {
    console.error("[signIn] API call failed:", error);
    throw error;
  }
}

export async function signUpAction(params: dto.SignUpRequest) {
  const api = await createServerApi("public");
  try {
    return await api.authentication.SignUp(params);
  } catch (error) {
    console.error("[signUp] API call failed:", error);
    throw error;
  }
}

export async function signOutAction() {
  try {
    const api = await createServerApi("private");
    const tokens = await getAuthTokens();

    if (tokens) {
      await api.authentication.SignOut({
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
      });
    }
  } catch (error) {
    console.warn("[signOut] Warning during API call:", error);
  } finally {
    await clearAuthTokens();
    redirect(PUBLIC_ROUTES.SIGN_IN);
  }
}

export async function magicLinkVerifyAction(
  params: dto.MagicLinkVerifyRequest,
) {
  const api = await createServerApi("public");
  try {
    const response = await api.authentication.MagicLinkVerify(params);
    if (response.code === 200) {
      await storeAuthTokens(
        response.access_token,
        response.refresh_token,
        response.expires_at,
      );
    }
    return response;
  } catch (error) {
    console.error("[magicLinkVerify] Error:", error);
    throw error;
  }
}

export async function signInSocialAction(params: dto.SignInSocialRequest) {
  const api = await createServerApi("public");
  try {
    return await api.authentication.SignInSocial(params);
  } catch (error) {
    console.error("[signInSocial] Error:", error);
    throw error;
  }
}

export async function signInSocialCallbackAction(
  provider: string,
  request: dto.SignInSocialCallbackRequest,
) {
  const api = await createServerApi("public");
  try {
    const response = await api.authentication.SignInSocialCallback(
      provider,
      request,
    );
    if (response.code === 200) {
      await storeAuthTokens(
        response.access_token,
        response.refresh_token,
        response.expires_at,
      );
    }
    return response;
  } catch (error) {
    console.error("[signInSocialCallback] Error:", error);
    throw error;
  }
}

export async function signInMagicLinkAction(
  request: dto.SignInMagicLinkRequest,
) {
  const api = await createServerApi("private");
  try {
    return await api.authentication.SignInMagicLink(request);
  } catch (error) {
    console.error("[signInMagicLink] Error:", error);
    throw error;
  }
}

export async function isAuthenticatedAction(): Promise<boolean> {
  try {
    return await isAuthenticated();
  } catch (error) {
    console.error("[isAuthenticated] Error:", error);
    return false;
  }
}

/* ============================================================================
   Password & Security Actions
   ========================================================================== */

export async function changePasswordAction(request: dto.ChangePasswordRequest) {
  const api = await createServerApi("private");
  return await api.authentication.ChangePassword(request);
}

export async function forgetPasswordAction(request: dto.ForgetPasswordRequest) {
  const api = await createServerApi("private");
  try {
    return await api.authentication.ForgetPassword(request);
  } catch (error) {
    console.error("[forgetPassword] Error:", error);
    throw error;
  }
}

export async function resetPasswordAction(request: dto.ResetPasswordRequest) {
  const api = await createServerApi("private");
  try {
    return await api.authentication.ResetPassword(request);
  } catch (error) {
    console.error("[resetPassword] Error:", error);
    throw error;
  }
}

/* ============================================================================
   Email Verification Actions
   ========================================================================== */

export async function sendEmailVerificationAction(
  request: dto.SendEmailVerificationRequest,
) {
  const api = await createServerApi("private");
  try {
    return await api.authentication.SendEmailVerification(request);
  } catch (error) {
    console.error("[sendEmailVerification] Error:", error);
    throw error;
  }
}

export async function verifyEmailAction(request: dto.VerifyEmailRequest) {
  const api = await createServerApi("private");
  try {
    return await api.authentication.VerifyEmail(request);
  } catch (error) {
    console.error("[verifyEmail] Error:", error);
    throw error;
  }
}

/* ============================================================================
   Two-Factor Authentication Actions (Usually Private)
   ========================================================================== */

export async function enableTwoFactorAction(
  request: dto.EnableTwoFactorRequest,
) {
  const api = await createServerApi("private");
  try {
    return await api.authentication.EnableTwoFactor(request);
  } catch (error) {
    console.error("[enableTwoFactor] Error:", error);
    throw error;
  }
}

export async function disableTwoFactorAction() {
  const api = await createServerApi("private");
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
  // NOTA: Depende del flujo. Si es durante el login (MFA challenge),
  // puede que necesites un endpoint "public" que acepte un token temporal
  // o usar "private" si el login inicial ya te dio un token de acceso parcial.
  // Asumiré "private" bajo la premisa de que ya tienes una sesión parcial o completa.
  const api = await createServerApi("private");
  try {
    return await api.authentication.VerifyTwoFactor(request);
  } catch (error) {
    console.error("[verifyTwoFactor] Error:", error);
    throw error;
  }
}

export async function generateBackupCodesAction() {
  const api = await createServerApi("private");
  try {
    return await api.authentication.GenerateBackupCodes();
  } catch (error) {
    console.error("[generateBackupCodes] Error:", error);
    throw error;
  }
}

/* ============================================================================
   Session Management Actions
   ========================================================================== */

export async function getSessionsAction() {
  const api = await createServerApi("private");
  try {
    return await api.authentication.GetSessions();
  } catch (error) {
    console.error("[getSessions] Error:", error);
    throw error;
  }
}

export async function deleteSessionAction(sessionId: string) {
  const api = await createServerApi("private");
  try {
    return await api.authentication.DeleteSession(sessionId);
  } catch (error) {
    console.error("[deleteSession] Error:", error);
    throw error;
  }
}

/* ============================================================================
   Organization / Members / Invitations / Profile etc...
   ========================================================================== */

export async function createOrganizationAction(
  request: dto.CreateOrganizationRequest,
) {
  const api = await createServerApi("private");
  try {
    return await api.authentication.CreateOrganization(request);
  } catch (error) {
    console.error("[createOrganization] Error:", error);
    throw error;
  }
}

export async function getOrganizationsAction(): Promise<dto.GetOrganizationsResponse> {
  const api = await createServerApi("private");
  try {
    return await api.authentication.GetOrganizations();
  } catch (error) {
    console.error("[getOrganizations] Error:", error);
    throw error;
  }
}

export async function getOrganizationAction(
  organizationId: string,
): Promise<dto.GetOrganizationResponse> {
  const api = await createServerApi("private");
  try {
    return await api.authentication.GetOrganization(organizationId);
  } catch (error) {
    console.error("[getOrganization] Error:", error);
    throw error;
  }
}

export async function getUserAction() {
  const api = await createServerApi("private");
  try {
    return await api.authentication.Me();
  } catch (error) {
    console.error("[getUser] Error:", error);
    throw error;
  }
}

export async function switchOrganizationAction(
  request: dto.SwitchOrganizationRequest,
) {
  const api = await createServerApi("private");
  try {
    return await api.authentication.SwitchOrganization(request);
  } catch (error) {
    console.error("[switchOrganization] Error:", error);
    throw error;
  }
}

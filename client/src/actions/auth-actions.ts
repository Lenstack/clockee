"use server";

import { createApi } from "@/lib/client";
import { dto } from "@/generated/client";
import { redirect } from "next/navigation";
import { PRIVATE_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";

export async function signInAction(params: dto.SignInRequest) {
  const api = createApi("server");
  try {
    const response = await api.signIn(params);
    if (response.code === 200) {
      redirect(PRIVATE_ROUTES.ORGS);
    }
  } catch (error) {
    console.error("[signIn] API call failed:", error);
    throw error;
  }
}

export async function signUpAction(params: dto.SignUpRequest) {
  const api = createApi("server");
  try {
    return await api.authentication.SignUp(params);
  } catch (error) {
    console.error("[signUp] API call failed:", error);
    throw error;
  }
}

export async function signOutAction() {
  const api = createApi("server");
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
  const api = createApi("server");
  try {
    await api.magicLinkVerify(params);
  } catch (error) {
    console.error("[magicLinkVerify] Error:", error);
    throw error;
  }
}

export async function signInSocialAction(params: dto.SignInSocialRequest) {
  const api = createApi("server");
  try {
    const { data } = await api.signInSocial(params);
    return data;
  } catch (error) {
    console.error("[signInSocial] Error:", error);
    throw error;
  }
}

export async function signInSocialCallbackAction(
  provider: string,
  request: dto.SignInSocialCallbackRequest,
) {
  const api = createApi("server");
  try {
    const { data } = await api.signInSocialCallback(provider, request);
    return data;
  } catch (error) {
    console.error("[signInSocialCallback] Error:", error);
    throw error;
  }
}

export async function signInMagicLinkAction(
  request: dto.SignInMagicLinkRequest,
) {
  const api = createApi("server");
  try {
    return await api.authentication.SignInMagicLink(request);
  } catch (error) {
    console.error("[signInMagicLink] Error:", error);
    throw error;
  }
}

export async function isAuthenticatedAction(): Promise<boolean> {
  const api = createApi("server");
  try {
    return await api.isAuthenticated();
  } catch (error) {
    console.error("[isAuthenticated] Error:", error);
    return false;
  }
}

/* ============================================================================
   Password & Security Actions
   ========================================================================== */

export async function changePasswordAction(request: dto.ChangePasswordRequest) {
  const api = createApi("server");
  return await api.authentication.ChangePassword(request);
}

export async function forgetPasswordAction(request: dto.ForgetPasswordRequest) {
  const api = createApi("server");
  try {
    return await api.authentication.ForgetPassword(request);
  } catch (error) {
    console.error("[forgetPassword] Error:", error);
    throw error;
  }
}

export async function resetPasswordAction(request: dto.ResetPasswordRequest) {
  const api = createApi("server");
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
  const api = createApi("server");
  try {
    return await api.authentication.SendEmailVerification(request);
  } catch (error) {
    console.error("[sendEmailVerification] Error:", error);
    throw error;
  }
}

export async function verifyEmailAction(request: dto.VerifyEmailRequest) {
  const api = createApi("server");
  try {
    return await api.authentication.VerifyEmail(request);
  } catch (error) {
    console.error("[verifyEmail] Error:", error);
    throw error;
  }
}

/* ============================================================================
   Two-Factor Authentication Actions
   ========================================================================== */

export async function enableTwoFactorAction(
  request: dto.EnableTwoFactorRequest,
) {
  const api = createApi("server");
  try {
    return await api.authentication.EnableTwoFactor(request);
  } catch (error) {
    console.error("[enableTwoFactor] Error:", error);
    throw error;
  }
}

export async function disableTwoFactorAction() {
  const api = createApi("server");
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
  const api = createApi("server");
  try {
    return await api.authentication.VerifyTwoFactor(request);
  } catch (error) {
    console.error("[verifyTwoFactor] Error:", error);
    throw error;
  }
}

export async function generateBackupCodesAction() {
  const api = createApi("server");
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
  const api = createApi("server");
  try {
    return await api.authentication.GetSessions();
  } catch (error) {
    console.error("[getSessions] Error:", error);
    throw error;
  }
}

export async function deleteSessionAction(sessionId: string) {
  const api = createApi("server");
  try {
    return await api.authentication.DeleteSession(sessionId);
  } catch (error) {
    console.error("[deleteSession] Error:", error);
    throw error;
  }
}

/* ============================================================================
   Organization / Members / Invitations / Profile etc...
   (pattern: createApi() and call api.* as above)
   ========================================================================== */

export async function createOrganizationAction(
  request: dto.CreateOrganizationRequest,
) {
  const api = createApi("server");
  try {
    return await api.authentication.CreateOrganization(request);
  } catch (error) {
    console.error("[createOrganization] Error:", error);
    throw error;
  }
}

export async function getOrganizationsAction() {
  const api = createApi("server");
  try {
    return await api.authentication.GetOrganizations();
  } catch (error) {
    console.error("[getOrganizations] Error:", error);
    throw error;
  }
}

export async function getOrganizationAction(organizationId: string) {
  const api = createApi("server");
  try {
    return await api.authentication.GetOrganization(organizationId);
  } catch (error) {
    console.error("[getOrganization] Error:", error);
    throw error;
  }
}

export async function getUserAction() {
  const api = createApi("server");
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
  const api = createApi("server");
  try {
    return await api.authentication.SwitchOrganization(request);
  } catch (error) {
    console.error("[switchOrganization] Error:", error);
    throw error;
  }
}

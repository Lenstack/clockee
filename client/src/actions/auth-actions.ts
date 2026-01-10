"use server";

import { Auth } from "@/lib/client";
import { dto } from "@/generated/client";
import { redirect } from "next/navigation";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { cookies } from "next/headers";

/* ============================================================================
 * Token Refresh Logic
 * ========================================================================== */

async function refreshAccessToken(): Promise<{
  access_token: string;
  refresh_token?: string;
} | null> {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get("refresh_token")?.value;

  if (!refreshToken) {
    console.log("No refresh token found");
    return null;
  }

  try {
    // Llama a tu endpoint de refresh (ajusta según tu API)
    const auth = Auth("");
    const response = await auth.authentication.RefreshToken({
      refresh_token: refreshToken,
    });

    if (response.code === 200 && response.access_token) {
      // Actualiza las cookies AQUÍ en refreshAccessToken
      cookieStore.set("access_token", response.access_token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 10, // 10 minutos
      });

      cookieStore.set("refresh_token", response.refresh_token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 14, // 14 dias
      });

      return {
        access_token: response.access_token,
        refresh_token: response.refresh_token,
      };
    }

    return null;
  } catch (error) {
    console.error("Error refreshing token:", error);
    return null;
  }
}

async function getAuth() {
  const cookieStore = await cookies();
  let accessToken = cookieStore.get("access_token")?.value;
  return Auth(accessToken || "");
}

/**
 * Ejecuta una acción con auto-refresh si el token expiró
 */
async function withTokenRefresh<T>(
  action: (auth: ReturnType<typeof Auth>) => Promise<T>,
  isRetry: boolean = false,
): Promise<T> {
  try {
    const auth = await getAuth();
    return await action(auth);
  } catch (error: any) {
    // Si es error 401 (token expirado), intenta refresh
    const isUnauthorized =
      error?.status === 401 ||
      error?.code === 401 ||
      error?.response?.status === 401;

    // Evita loop infinito: solo intenta refresh una vez
    if (isUnauthorized && !isRetry) {
      console.log("Token expired, attempting refresh...");

      try {
        const tokens = await refreshAccessToken();

        if (tokens) {
          console.log("Token refreshed successfully, retrying action...");

          // Las cookies ya fueron actualizadas en refreshAccessToken()
          // Reintenta la acción con el nuevo token
          const auth = Auth(tokens.access_token);
          return await action(auth);
        }
      } catch (refreshError) {
        console.error("Error during token refresh:", refreshError);
      }

      // Si llegamos aquí, el refresh falló
      console.log("Refresh failed, clearing session and redirecting...");
      await clearTokens();
      redirect(PUBLIC_ROUTES.SIGN_IN);
    }

    // Si no es 401, o ya es un retry, lanza el error original
    throw error;
  }
}

/* ============================================================================
 * Helper para guardar tokens
 * ========================================================================== */

async function saveTokens(access_token: string, refresh_token: string) {
  const cookieStore = await cookies();

  cookieStore.set("access_token", access_token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7, // 7 días
  });

  cookieStore.set("refresh_token", refresh_token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30, // 30 días
  });
}

async function clearTokens() {
  const cookieStore = await cookies();
  cookieStore.delete("access_token");
  cookieStore.delete("refresh_token");
}

/* ============================================================================
 * Authentication (NO requieren auto-refresh)
 * ========================================================================== */

export async function signInAction(params: dto.SignInRequest) {
  const auth = await getAuth();
  const response = await auth.authentication.SignIn(params);

  if (response.code === 200) {
    const { access_token, refresh_token } = response;
    await saveTokens(access_token, refresh_token);
  }

  return response;
}

export async function signUpAction(params: dto.SignUpRequest) {
  const auth = await getAuth();
  return await auth.authentication.SignUp(params);
}

export async function signOutAction() {
  try {
    const cookieStore = await cookies();
    const accessToken = cookieStore.get("access_token")?.value;
    const refreshToken = cookieStore.get("refresh_token")?.value;

    if (accessToken && refreshToken) {
      // Intenta cerrar sesión en el servidor con auto-refresh
      await withTokenRefresh(async (auth) => {
        return await auth.authentication.SignOut({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
      });
    }
  } catch (error) {
    console.error("Error during sign out:", error);
  } finally {
    // Siempre limpia las cookies y redirige
    await clearTokens();
    redirect(PUBLIC_ROUTES.SIGN_IN);
  }
}

export async function magicLinkVerifyAction(
  params: dto.MagicLinkVerifyRequest,
) {
  const auth = await getAuth();
  const response = await auth.authentication.MagicLinkVerify(params);

  if (response.code === 200) {
    const { access_token, refresh_token } = response;
    await saveTokens(access_token, refresh_token);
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
    await saveTokens(access_token, refresh_token);
  }

  return response;
}

export async function signInMagicLinkAction(
  request: dto.SignInMagicLinkRequest,
) {
  const auth = await getAuth();
  return await auth.authentication.SignInMagicLink(request);
}

export async function isAuthenticatedAction(): Promise<boolean> {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get("refresh_token")?.value;
  return !!refreshToken;
}

/* ============================================================================
 * Password / Security (CON auto-refresh)
 * ========================================================================== */

export async function changePasswordAction(request: dto.ChangePasswordRequest) {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.ChangePassword(request);
  });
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
 * Email Verification (CON auto-refresh)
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
 * Two-Factor Authentication (CON auto-refresh)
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
 * Sessions (CON auto-refresh)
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
 * Organizations (CON auto-refresh)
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
 * Members (CON auto-refresh)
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
 * Invitations (CON auto-refresh)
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
 * User (CON auto-refresh)
 * ========================================================================== */

export async function getUserAction() {
  return withTokenRefresh(async (auth) => {
    return await auth.authentication.Me();
  });
}

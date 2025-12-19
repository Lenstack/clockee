"use server";

import { Auth } from "@/lib/auth-small";
import { dto } from "@/generated/client";
import { redirect } from "next/navigation";

export async function signInAction(params: dto.SignInRequest) {
  try {
    const auth = await Auth.create();
    const result = await auth.signIn(params);
    return { success: true, data: result };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Sign in failed",
    };
  }
}

export async function signInMagicLinkAction(
  params: dto.SignInMagicLinkRequest,
) {
  try {
    const auth = await Auth.create();
    const result = await auth.signInMagicLink(params);
    return { success: true, data: result };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Sign in failed",
    };
  }
}

export async function signInSocialAction(params: dto.SignInSocialRequest) {
  try {
    const auth = await Auth.create();
    const result = await auth.signInSocial(params);
    return { success: true, data: result };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Sign in failed",
    };
  }
}

export async function signInSocialCallbackAction(
  provider: string,
  params: dto.SignInSocialCallbackRequest,
) {
  try {
    const auth = await Auth.create();
    const result = await auth.signInSocialCallback(provider, params);
    return { success: true, data: result };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Sign in failed",
    };
  }
}

export async function verifyMagicLinkAction(token: string) {
  try {
    const auth = await Auth.create();
    const result = await auth.verifyMagicLink(token);
    return { success: true, data: result };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Verification failed",
    };
  }
}

export async function signOutAction() {
  try {
    const auth = await Auth.create();
    await auth.signOut();
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Sign out failed",
    };
  }
}

export async function getUserAction() {
  try {
    const auth = await Auth.create();
    const user = await auth.getUser();
    return { success: true, data: user };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to get user",
    };
  }
}

export async function checkAuthAction() {
  try {
    const auth = await Auth.create();
    const isAuthenticated = await auth.isAuthenticated();
    return { success: true, isAuthenticated };
  } catch (error) {
    return { success: false, isAuthenticated: false };
  }
}

export async function requireAuthAction(redirectTo = "/sign-in") {
  const auth = await Auth.create();
  if (!(await auth.isAuthenticated())) {
    redirect(redirectTo);
  }
}

export async function isAuthenticatedAction() {
  try {
    const auth = await Auth.create();
    return await auth.isAuthenticated();
  } catch (error) {
    return false;
  }
}

export async function createOrganizationAction(
  params: dto.CreateOrganizationRequest,
) {
  try {
    const auth = await Auth.create();
    const result = await auth.createOrganization(params);

    return {
      success: true,
      data: result,
      error: null,
    };
  } catch (error) {
    return {
      success: false,
      data: null,
      error:
        error instanceof Error
          ? error.message
          : "Failed to create organization",
    };
  }
}

export async function switchOrganizationAction(
  params: dto.SwitchOrganizationRequest,
) {
  try {
    const auth = await Auth.create();
    await auth.switchOrganization({
      organization_id: params.organization_id,
    });
    return { success: true, error: null };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to switch organization",
    };
  }
}

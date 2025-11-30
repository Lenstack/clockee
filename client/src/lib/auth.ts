// auth.ts
import { getIronSession, IronSession, SessionOptions } from "iron-session";
import Client, { BaseURL, Environment, Local } from "@/generated/client";
import { dto } from "@/generated/client";

// ============================================================================
// TYPES
// ============================================================================

interface SessionData {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  user?: dto.MeResponse["user"];
}

type AuthSession = IronSession<SessionData>;

// ============================================================================
// CONFIGURATION
// ============================================================================

const SESSION_OPTIONS: SessionOptions = {
  password: process.env.SESSION_SECRET!,
  cookieName: "auth_session",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30, // 30 days
    path: "/",
  },
};

const getBaseURL = (): BaseURL => {
  if (process.env.ENCORE_ENV) {
    return Environment(process.env.ENCORE_ENV);
  }
  return process.env.NODE_ENV === "production" ? Environment("prod") : Local;
};

// ============================================================================
// SESSION HELPERS
// ============================================================================

async function getSession(): Promise<AuthSession> {
  const { cookies } = await import("next/headers");
  return getIronSession<SessionData>(await cookies(), SESSION_OPTIONS);
}

async function getAuthenticatedClient(): Promise<Client> {
  const session = await getSession();

  // Auto-refresh if token is expired or about to expire (within 5 minutes)
  if (session.accessToken && session.expiresAt) {
    const now = Math.floor(Date.now() / 1000);
    const shouldRefresh = session.expiresAt - now < 300; // 5 minutes buffer

    if (shouldRefresh && session.refreshToken) {
      try {
        const client = new Client(getBaseURL());
        const refreshed = await client.authentication.RefreshToken({
          refresh_token: session.refreshToken,
        });

        session.accessToken = refreshed.access_token;
        session.refreshToken = refreshed.refresh_token;
        session.expiresAt = refreshed.expires_at;
        await session.save();
      } catch (error) {
        // If refresh fails, clear session
        session.destroy();
        throw new Error("Session expired");
      }
    }
  }

  return new Client(getBaseURL(), {
    auth: session.accessToken,
  });
}

// ============================================================================
// AUTH OBJECT - Single source of truth
// ============================================================================

const auth = {
  /**
   * Sign in with email and password
   */
  async signIn(email: string, password: string, twoFactorCode?: string) {
    const client = new Client(getBaseURL());
    const response = await client.authentication.SignIn({
      email,
      password,
      two_factor_code: twoFactorCode || "",
    });

    const session = await getSession();
    session.accessToken = response.access_token;
    session.refreshToken = response.refresh_token;
    session.expiresAt = response.expires_at;
    await session.save();

    // Fetch user data immediately after sign in
    const meResponse = await auth.me();
    return meResponse;
  },

  /**
   * Sign up with name, email, and password
   */
  async signUp(name: string, email: string, password: string) {
    const client = new Client(getBaseURL());
    return await client.authentication.SignUp({
      name,
      email,
      password,
    });
  },

  /**
   * Sign out and destroy session
   */
  async signOut() {
    const session = await getSession();

    if (session.accessToken && session.refreshToken) {
      try {
        const client = new Client(getBaseURL(), {
          auth: session.accessToken,
        });
        await client.authentication.SignOut({
          access_token: session.accessToken,
          refresh_token: session.refreshToken,
        });
      } catch (error) {
        // Ignore errors during sign out
      }
    }

    session.destroy();
  },

  /**
   * Get current user information
   */
  async me(): Promise<dto.MeResponse | null> {
    try {
      const client = await getAuthenticatedClient();
      const response = await client.authentication.Me();

      // Update session with user data
      const session = await getSession();
      session.user = response.user;
      await session.save();

      return response;
    } catch (error) {
      return null;
    }
  },

  /**
   * Get current user from session (no API call)
   */
  async getUser() {
    const session = await getSession();
    return session.user || null;
  },

  /**
   * Check if user is authenticated
   */
  async isAuthenticated(): Promise<boolean> {
    const session = await getSession();
    return !!session.accessToken;
  },

  /**
   * Refresh token manually
   */
  async refresh() {
    const session = await getSession();

    if (!session.refreshToken) {
      throw new Error("No refresh token available");
    }

    const client = new Client(getBaseURL());
    const response = await client.authentication.RefreshToken({
      refresh_token: session.refreshToken,
    });

    session.accessToken = response.access_token;
    session.refreshToken = response.refresh_token;
    session.expiresAt = response.expires_at;
    await session.save();

    return response;
  },

  /**
   * Get authenticated Encore client
   */
  async getClient(): Promise<Client> {
    return getAuthenticatedClient();
  },

  /**
   * Magic link sign in
   */
  async signInMagicLink(email: string) {
    const client = new Client(getBaseURL());
    return await client.authentication.SignInMagicLink({ email });
  },

  /**
   * Verify magic link
   */
  async verifyMagicLink(token: string) {
    const client = new Client(getBaseURL());
    const response = await client.authentication.MagicLinkVerify({ token });

    const session = await getSession();
    session.accessToken = response.access_token;
    session.refreshToken = response.refresh_token;
    session.expiresAt = response.expires_at;
    await session.save();

    return response;
  },

  /**
   * Social sign in
   */
  async signInSocial(provider: string) {
    const client = new Client(getBaseURL());
    return await client.authentication.SignInSocial({ provider });
  },

  /**
   * Forgot password
   */
  async forgotPassword(email: string) {
    const client = new Client(getBaseURL());
    return await client.authentication.ForgetPassword({ email });
  },

  /**
   * Reset password
   */
  async resetPassword(token: string, password: string) {
    const client = new Client(getBaseURL());
    return await client.authentication.ResetPassword({ token, password });
  },

  /**
   * Change password
   */
  async changePassword(currentPassword: string, newPassword: string) {
    const client = await getAuthenticatedClient();
    return await client.authentication.ChangePassword({
      current_password: currentPassword,
      new_password: newPassword,
    });
  },

  /**
   * Switch organization
   */
  async switchOrganization(organizationId: string) {
    const client = await getAuthenticatedClient();
    return await client.authentication.SwitchOrganization({
      organization_id: organizationId,
    });
  },
};

// ============================================================================
// ROUTE HANDLER GENERATOR
// ============================================================================

type AuthHandler = {
  GET?: (req: Request) => Promise<Response>;
  POST?: (req: Request) => Promise<Response>;
  DELETE?: (req: Request) => Promise<Response>;
};

/**
 * Convert auth object to Next.js route handlers
 */
function toAuthHandler(authOj: typeof auth): AuthHandler {
  return {
    async GET(req: Request) {
      const url = new URL(req.url);
      const action = url.searchParams.get("action");

      try {
        switch (action) {
          case "me":
            const meData = await authOj.me();
            return Response.json(meData);

          case "user":
            const userData = await authOj.getUser();
            return Response.json(userData);

          case "check":
            const isAuth = await authOj.isAuthenticated();
            return Response.json({ authenticated: isAuth });

          default:
            return Response.json({ error: "Unknown action" }, { status: 400 });
        }
      } catch (error: any) {
        return Response.json(
          { error: error.message || "Internal server error" },
          { status: 500 },
        );
      }
    },

    async POST(req: Request) {
      const url = new URL(req.url);
      const action = url.searchParams.get("action");

      try {
        const body = await req.json();

        switch (action) {
          case "signin":
            const signInResult = await authOj.signIn(
              body.email,
              body.password,
              body.twoFactorCode,
            );
            return Response.json(signInResult);

          case "signup":
            const signUpResult = await authOj.signUp(
              body.name,
              body.email,
              body.password,
            );
            return Response.json(signUpResult);

          case "signout":
            await authOj.signOut();
            return Response.json({ success: true });

          case "refresh":
            const refreshResult = await authOj.refresh();
            return Response.json(refreshResult);

          case "magic-link":
            const magicResult = await authOj.signInMagicLink(body.email);
            return Response.json(magicResult);

          case "verify-magic-link":
            const verifyResult = await authOj.verifyMagicLink(body.token);
            return Response.json(verifyResult);

          case "social":
            const socialResult = await authOj.signInSocial(body.provider);
            return Response.json(socialResult);

          case "forgot-password":
            const forgotResult = await authOj.forgotPassword(body.email);
            return Response.json(forgotResult);

          case "reset-password":
            const resetResult = await authOj.resetPassword(
              body.token,
              body.password,
            );
            return Response.json(resetResult);

          case "change-password":
            const changeResult = await authOj.changePassword(
              body.currentPassword,
              body.newPassword,
            );
            return Response.json(changeResult);

          case "switch-organization":
            const switchResult = await authOj.switchOrganization(
              body.organizationId,
            );
            return Response.json(switchResult);

          default:
            return Response.json({ error: "Unknown action" }, { status: 400 });
        }
      } catch (error: any) {
        return Response.json(
          { error: error.message || "Internal server error" },
          { status: 500 },
        );
      }
    },
  };
}

// ============================================================================
// CLIENT-SIDE HOOK (for use in components)
// ============================================================================

function useAuth() {
  const apiCall = async (action: string, data?: any, method = "POST") => {
    const url = `/api/auth?action=${action}`;
    const response = await fetch(url, {
      method,
      headers: data ? { "Content-Type": "application/json" } : undefined,
      body: data ? JSON.stringify(data) : undefined,
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || "Request failed");
    }

    return response.json();
  };

  return {
    signIn: (email: string, password: string, twoFactorCode?: string) =>
      apiCall("signin", { email, password, twoFactorCode }),

    signUp: (name: string, email: string, password: string) =>
      apiCall("signup", { name, email, password }),

    signOut: () => apiCall("signout", {}),

    me: () => apiCall("me", undefined, "GET"),

    getUser: () => apiCall("user", undefined, "GET"),

    isAuthenticated: () => apiCall("check", undefined, "GET"),

    refresh: () => apiCall("refresh", {}),

    signInMagicLink: (email: string) => apiCall("magic-link", { email }),

    verifyMagicLink: (token: string) => apiCall("verify-magic-link", { token }),

    signInSocial: (provider: string) => apiCall("social", { provider }),

    forgotPassword: (email: string) => apiCall("forgot-password", { email }),

    resetPassword: (token: string, password: string) =>
      apiCall("reset-password", { token, password }),

    changePassword: (currentPassword: string, newPassword: string) =>
      apiCall("change-password", { currentPassword, newPassword }),

    switchOrganization: (organizationId: string) =>
      apiCall("switch-organization", { organizationId }),
  };
}

// ============================================================================
// EXPORTS
// ============================================================================

export { auth, toAuthHandler, useAuth };
export type { SessionData, AuthSession };

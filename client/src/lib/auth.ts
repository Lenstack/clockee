import { getIronSession, IronSession } from "iron-session";
import { NextRequest, NextResponse } from "next/server";
import Client, { dto } from "@/generated/client";
// ============================================================================
// Configuration
// ============================================================================
const SESSION_CONFIG = {
  password:
    process.env.SESSION_SECRET ||
    "complex_password_at_least_32_characters_long",
  cookieName: "auth_session",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax" as const,
    maxAge: 60 * 60 * 24 * 7, // 7 days
    path: "/",
  },
};
// ============================================================================
// Types
// ============================================================================
interface SessionData {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  userId?: string;
  organizationId?: string;
}
type AuthContext = "server" | "client" | "action" | "middleware";
// ============================================================================
// Core Authentication Class (Server-side)
// ============================================================================
class Auth {
  private client: Client;
  private context: AuthContext;
  private session?: IronSession<SessionData>;
  constructor(context: AuthContext, session?: IronSession<SessionData>) {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
    this.context = context;
    this.session = session;
    // Initialize client with auth token getter
    this.client = new Client(baseUrl, {
      auth: async () => {
        if (this.session) {
          return this.session.accessToken;
        }
        return undefined;
      },
    });
  }
  // ==========================================================================
  // Session Management
  // ==========================================================================
  /**
   * Get current session (server/action contexts only)
   */
  async getCurrentSession(): Promise<SessionData | null> {
    if (!this.session) {
      throw new Error("Session not available in this context");
    }
    if (!this.session.accessToken) {
      return null;
    }
    return {
      accessToken: this.session.accessToken,
      refreshToken: this.session.refreshToken,
      expiresAt: this.session.expiresAt,
      userId: this.session.userId,
      organizationId: this.session.organizationId,
    };
  }
  /**
   * Check if user is authenticated
   */
  async isAuthenticated(): Promise<boolean> {
    if (!this.session) {
      return false;
    }
    return !!this.session.accessToken;
  }
  /**
   * Save session data
   */
  private async saveSession(data: {
    access_token: string;
    refresh_token: string;
    expires_at: number;
  }) {
    if (!this.session) {
      throw new Error("Session not available");
    }
    this.session.accessToken = data.access_token;
    this.session.refreshToken = data.refresh_token;
    // Use JWT's exp claim instead of expires_at from response
    const tokenExpiry = this.extractTokenExpiry(data.access_token);
    if (tokenExpiry && Math.abs(tokenExpiry - data.expires_at) > 10) {
      console.warn("JWT exp and expires_at mismatch!", {
        jwtExp: tokenExpiry,
        bodyExp: data.expires_at,
        diff: tokenExpiry - data.expires_at,
      });
    }
    this.session.expiresAt = tokenExpiry ?? data.expires_at;
    await this.session.save();
  }
  /**
   * Extract expiry timestamp from JWT token
   */
  private extractTokenExpiry(token: string): number | null {
    try {
      const payload = token.split(".")[1];
      if (!payload) return null;
      // Proper base64url → base64 conversion
      const base64 = payload
        .replace(/-/g, "+")
        .replace(/_/g, "/")
        .padEnd(payload.length + ((4 - (payload.length % 4)) % 4), "=");
      const json = Buffer.from(base64, "base64").toString("utf-8");
      const parsed = JSON.parse(json);
      const exp = parsed.exp;
      return typeof exp === "number" && exp > 0 ? exp : null;
    } catch (err) {
      console.error("Failed to parse JWT exp claim", err);
      return null;
    }
  }
  /**
   * Clear session data
   */
  private async clearSession() {
    if (!this.session) {
      throw new Error("Session not available");
    }
    this.session.destroy();
  }
  // ==========================================================================
  // Authentication Methods
  // ==========================================================================
  /**
   * Sign up a new user
   */
  async signUp(params: dto.SignUpRequest): Promise<dto.SignUpResponse> {
    const response = await this.client.authentication.SignUp(params);
    return response;
  }
  /**
   * Sign in with email and password
   */
  async signIn(params: dto.SignInRequest): Promise<dto.SignInResponse> {
    const response = await this.client.authentication.SignIn(params);
    if (this.session && response.access_token) {
      await this.saveSession({
        access_token: response.access_token,
        refresh_token: response.refresh_token,
        expires_at: response.expires_at,
      });
    }
    return response;
  }
  /**
   * Sign in with magic link
   */
  async signInMagicLink(
    params: dto.SignInMagicLinkRequest,
  ): Promise<dto.SignInMagicLinkResponse> {
    return await this.client.authentication.SignInMagicLink(params);
  }
  /**
   * Verify magic link token
   */
  async verifyMagicLink(
    params: dto.MagicLinkVerifyRequest,
  ): Promise<dto.MagicLinkVerifyResponse> {
    const response = await this.client.authentication.MagicLinkVerify(params);
    if (this.session && response.access_token) {
      await this.saveSession({
        access_token: response.access_token,
        refresh_token: response.refresh_token,
        expires_at: response.expires_at,
      });
    }
    return response;
  }
  /**
   * Sign in with social provider
   */
  async signInSocial(
    params: dto.SignInSocialRequest,
  ): Promise<dto.SignInSocialResponse> {
    return await this.client.authentication.SignInSocial(params);
  }
  /**
   * Sign out current user
   */
  async signOut(): Promise<void> {
    if (this.session?.accessToken && this.session?.refreshToken) {
      try {
        await this.client.authentication.SignOut({
          access_token: this.session.accessToken,
          refresh_token: this.session.refreshToken,
        });
      } catch (error) {
        console.error("Error signing out from backend:", error);
      }
    }
    if (this.session) {
      await this.clearSession();
    }
  }
  /**
   * Refresh access token
   */
  async refreshToken(): Promise<dto.RefreshTokenResponse | null> {
    if (!this.session?.refreshToken) {
      return null;
    }
    try {
      const response = await this.client.authentication.RefreshToken({
        refresh_token: this.session.refreshToken,
      });
      await this.saveSession({
        access_token: response.access_token,
        refresh_token: response.refresh_token,
        expires_at: response.expires_at,
      });
      return response;
    } catch (error) {
      console.error("Token refresh failed:", error);
      await this.clearSession();
      return null;
    }
  }
  // ==========================================================================
  // User Methods
  // ==========================================================================
  /**
   * Check if token is expired or about to expire (within 5 minutes)
   */
  private isTokenExpiringSoon(): boolean {
    if (!this.session?.expiresAt) {
      return false;
    }
    // expiresAt is already in seconds (Unix timestamp)
    const now = Math.floor(Date.now() / 1000);
    const expiresIn = this.session.expiresAt - now;
    const REFRESH_THRESHOLD = 5 * 60; // 5 minutes in seconds
    if (process.env.NODE_ENV === "development") {
      console.log("Token expiry check:", {
        expiresAt: this.session.expiresAt,
        now,
        expiresIn,
        willRefresh: expiresIn < REFRESH_THRESHOLD,
      });
    }
    // If token expires in less than 5 minutes or is already expired
    return expiresIn < REFRESH_THRESHOLD;
  }
  /**
   * Automatically refresh token if needed
   */
  private async autoRefreshToken(): Promise<boolean> {
    if (!this.isTokenExpiringSoon()) {
      return true; // Token is still valid
    }
    if (!this.session?.refreshToken) {
      console.warn("No refresh token available for auto-refresh");
      return false; // No refresh token available
    }
    try {
      console.log("Auto-refreshing token...");
      await this.refreshToken();
      console.log("Token refreshed successfully");
      return true;
    } catch (error) {
      console.error("Auto-refresh failed:", error);
      return false;
    }
  }
  /**
   * Get current user information
   */
  async me(): Promise<dto.MeResponse | null> {
    if (!this.session?.accessToken) {
      return null;
    }
    // Auto-refresh token if needed
    await this.autoRefreshToken();
    try {
      const response = await this.client.authentication.Me();
      // Update session with user info
      if (this.session) {
        this.session.userId = response.user.Id;
        this.session.organizationId = response.session.ActiveOrganizationId;
        await this.session.save();
      }
      return response;
    } catch (error) {
      console.error("Failed to get user info:", error);
      // If unauthorized, try to refresh once more
      if (
        error instanceof Error &&
        (error.message.includes("401") ||
          error.message.includes('"exp" not satisfied'))
      ) {
        const refreshed = await this.autoRefreshToken();
        if (refreshed) {
          // Retry the request
          try {
            const response = await this.client.authentication.Me();
            if (this.session) {
              this.session.userId = response.user.Id;
              this.session.organizationId =
                response.session.ActiveOrganizationId;
              await this.session.save();
            }
            return response;
          } catch (retryError) {
            console.error("Retry after refresh failed:", retryError);
          }
        }
      }
      return null;
    }
  }
  /**
   * Change password
   */
  async changePassword(
    params: dto.ChangePasswordRequest,
  ): Promise<dto.ChangePasswordResponse> {
    return await this.client.authentication.ChangePassword(params);
  }
  /**
   * Forget password (request reset)
   */
  async forgetPassword(
    params: dto.ForgetPasswordRequest,
  ): Promise<dto.ForgetPasswordResponse> {
    return await this.client.authentication.ForgetPassword(params);
  }
  /**
   * Reset password with token
   */
  async resetPassword(
    params: dto.ResetPasswordRequest,
  ): Promise<dto.ResetPasswordResponse> {
    return await this.client.authentication.ResetPassword(params);
  }
  /**
   * Send email verification
   */
  async sendEmailVerification(
    params: dto.SendEmailVerificationRequest,
  ): Promise<dto.SendEmailVerificationResponse> {
    return await this.client.authentication.SendEmailVerification(params);
  }
  /**
   * Verify email with token
   */
  async verifyEmail(
    params: dto.VerifyEmailRequest,
  ): Promise<dto.VerifyEmailResponse> {
    return await this.client.authentication.VerifyEmail(params);
  }
  // ==========================================================================
  // Two-Factor Authentication
  // ==========================================================================
  /**
   * Enable two-factor authentication
   */
  async enableTwoFactor(
    params: dto.EnableTwoFactorRequest,
  ): Promise<dto.EnableTwoFactorResponse> {
    return await this.client.authentication.EnableTwoFactor(params);
  }
  /**
   * Disable two-factor authentication
   */
  async disableTwoFactor(): Promise<dto.DisableTwoFactorResponse> {
    return await this.client.authentication.DisableTwoFactor();
  }
  /**
   * Verify two-factor code
   */
  async verifyTwoFactor(
    params: dto.VerifyTwoFactorRequest,
  ): Promise<dto.VerifyTwoFactorResponse> {
    return await this.client.authentication.VerifyTwoFactor(params);
  }
  /**
   * Generate backup codes
   */
  async generateBackupCodes(): Promise<dto.GenerateBackupCodesResponse> {
    return await this.client.authentication.GenerateBackupCodes();
  }
  // ==========================================================================
  // Organization Management
  // ==========================================================================
  /**
   * Get organizations
   */
  async getOrganizations(): Promise<dto.GetOrganizationsResponse> {
    return await this.client.authentication.GetOrganizations();
  }
  /**
   * Switch active organization
   */
  async switchOrganization(
    params: dto.SwitchOrganizationRequest,
  ): Promise<dto.SwitchOrganizationResponse> {
    const response =
      await this.client.authentication.SwitchOrganization(params);
    if (this.session) {
      this.session.organizationId = params.organization_id;
      await this.session.save();
    }
    return response;
  }
  // ==========================================================================
  // Access to underlying client
  // ==========================================================================
  /**
   * Get the underlying Encore client for direct API calls
   */
  get apiClient(): Client {
    return this.client;
  }
}
// ============================================================================
// Client-side Auth Class (SINGLETON + sin interval duplicado)
// ============================================================================

let globalClientAuth: ClientAuth | null = null;

class ClientAuth {
  private baseUrl = "/api/auth";
  private refreshPromise: Promise<any> | null = null;

  constructor() {
    this.baseUrl = "/api/auth";
    // NO iniciamos interval aquí → lo hacemos solo una vez en el singleton
  }

  private async fetchAPI(endpoint: string, options?: RequestInit) {
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options?.headers,
      },
      credentials: "include",
    });

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ message: "Request failed" }));
      throw new Error(error.message || "Request failed");
    }
    return response.json();
  }

  /**
   * Sign in with email and password
   */
  async signIn(params: dto.SignInRequest): Promise<dto.SignInResponse> {
    return this.fetchAPI("/signin", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }
  /**
   * Sign up a new user
   */
  async signUp(params: dto.SignUpRequest): Promise<dto.SignUpResponse> {
    return this.fetchAPI("/signup", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }
  /**
   * Sign out current user
   */
  async signOut(): Promise<void> {
    await this.fetchAPI("/signout", {
      method: "POST",
    });
  }

  async me(): Promise<dto.MeResponse | null> {
    try {
      return await this.fetchAPI("/me", { method: "GET" });
    } catch (error: any) {
      if (error.message.includes("401")) {
        try {
          await this.refreshToken();
          return await this.fetchAPI("/me", { method: "GET" });
        } catch {
          return null;
        }
      }
      throw error;
    }
  }

  async refreshToken(): Promise<dto.RefreshTokenResponse | null> {
    if (this.refreshPromise) return this.refreshPromise;

    this.refreshPromise = this.fetchAPI("/refresh", { method: "POST" }).finally(
      () => {
        this.refreshPromise = null;
      },
    );

    return this.refreshPromise;
  }

  /**
   * Sign in with magic link
   */
  async signInMagicLink(
    params: dto.SignInMagicLinkRequest,
  ): Promise<dto.SignInMagicLinkResponse> {
    return this.fetchAPI("/magic-link", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }
  /**
   * Change password
   */
  async changePassword(
    params: dto.ChangePasswordRequest,
  ): Promise<dto.ChangePasswordResponse> {
    return this.fetchAPI("/change-password", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }
  /**
   * Forget password
   */
  async forgetPassword(
    params: dto.ForgetPasswordRequest,
  ): Promise<dto.ForgetPasswordResponse> {
    return this.fetchAPI("/forget-password", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }
  /**
   * Reset password
   */
  async resetPassword(
    params: dto.ResetPasswordRequest,
  ): Promise<dto.ResetPasswordResponse> {
    return this.fetchAPI("/reset-password", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }
}
// ============================================================================
// Public API Functions
// ============================================================================
/**
 * Use auth in SERVER components, server actions, or API routes ONLY
 * DO NOT use in client components - use useAuthClient() instead
 */
export async function useAuth(): Promise<Auth> {
  const { cookies } = await import("next/headers");
  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(
    cookieStore,
    SESSION_CONFIG,
  );
  return new Auth("server", session);
}
/**
 * Use auth in CLIENT components
 * This makes API calls to /api/auth endpoints
 */
// useAuthClient → Singleton + refresh inteligente + SIN llamadas al cambiar pestaña

let refreshTimeoutId: NodeJS.Timeout | null = null;

function scheduleNextRefresh() {
  if (refreshTimeoutId) clearTimeout(refreshTimeoutId);

  const calculateNextCheck = () => {
    const tokenCookie = document.cookie
      .split("; ")
      .find((row) => row.startsWith("auth_session="))
      ?.split("=")[1];

    if (!tokenCookie) return 5 * 60 * 1000; // 5 min fallback

    try {
      const payload = JSON.parse(atob(tokenCookie.split(".")[1]));
      const exp = payload.exp;
      if (!exp) return 5 * 60 * 1000;

      const now = Math.floor(Date.now() / 1000);
      const secondsUntilExpiry = exp - now;

      // Si ya expiró o expira en < 2 min → chequeamos cada 30 segundos
      if (secondsUntilExpiry <= 120) return 30 * 1000;

      // Chequeamos ~75 segundos antes de que expire
      return Math.max(30 * 1000, secondsUntilExpiry * 1000 - 75 * 1000);
    } catch {
      return 5 * 60 * 1000;
    }
  };

  const performCheck = async () => {
    try {
      const res = await fetch("/api/auth/me", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });

      if (res.status === 401) {
        await fetch("/api/auth/refresh", {
          method: "POST",
          credentials: "include",
        });
      }
    } catch {
      // Silencioso
    } finally {
      // Re-programamos el próximo chequeo
      scheduleNextRefresh();
    }
  };

  const delay = calculateNextCheck();
  refreshTimeoutId = setTimeout(performCheck, delay);
}

export function useAuthClient(): ClientAuth {
  if (typeof window === "undefined") {
    return new ClientAuth();
  }

  if (!globalClientAuth) {
    globalClientAuth = new ClientAuth();

    // Primera programación
    scheduleNextRefresh();

    // Primera lectura de token
    let lastToken =
      document.cookie
        .split("; ")
        .find((row) => row.startsWith("auth_session="))
        ?.split("=")[1] || "";

    const checkCookieChange = () => {
      const currentToken =
        document.cookie
          .split("; ")
          .find((row) => row.startsWith("auth_session="))
          ?.split("=")[1] || "";

      if (currentToken !== lastToken) {
        lastToken = currentToken;
        scheduleNextRefresh(); // Solo si cambió el token
      }
    };

    // Detectamos cambios de cookie cada 3 segundos
    setInterval(checkCookieChange, 3000);

    // También cuando la pestaña se hace visible
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        checkCookieChange();
      }
    });
  }

  return globalClientAuth;
}
/**
 * Use auth in middleware
 */
export async function useAuthMiddleware(request: NextRequest): Promise<{
  auth: Auth;
  session: IronSession<SessionData>;
  response: NextResponse;
}> {
  const response = NextResponse.next();
  const session = await getIronSession<SessionData>(
    request,
    response,
    SESSION_CONFIG,
  );
  const auth = new Auth("middleware", session);
  return { auth, session, response };
}
/**
 * Auth handler for API routes
 * Usage in app/api/auth/[...all]/route.ts:
 *
 * import { useAuthHandler } from "@/lib/auth";
 * export const { POST, GET } = useAuthHandler();
 */
export function useAuthHandler() {
  const handler = async (request: NextRequest) => {
    try {
      const url = new URL(request.url);
      const pathSegments = url.pathname.split("/").filter(Boolean);
      const action = pathSegments[pathSegments.length - 1];
      // Handle different auth actions
      switch (action) {
        case "signin":
          if (request.method === "POST") {
            const body = await request.json();
            const tempResponse = NextResponse.json({ success: true });
            const session = await getIronSession<SessionData>(
              request,
              tempResponse,
              SESSION_CONFIG,
            );
            const auth = new Auth("server", session);
            const result = await auth.signIn(body);
            // Create final response and copy session cookies
            const finalResponse = NextResponse.json(result);
            const cookies = tempResponse.headers.get("set-cookie");
            if (cookies) {
              finalResponse.headers.set("set-cookie", cookies);
            }
            return finalResponse;
          }
          break;
        case "signup":
          if (request.method === "POST") {
            const body = await request.json();
            const tempResponse = NextResponse.json({ success: true });
            const session = await getIronSession<SessionData>(
              request,
              tempResponse,
              SESSION_CONFIG,
            );
            const auth = new Auth("server", session);
            const result = await auth.signUp(body);
            const finalResponse = NextResponse.json(result);
            const cookies = tempResponse.headers.get("set-cookie");
            if (cookies) {
              finalResponse.headers.set("set-cookie", cookies);
            }
            return finalResponse;
          }
          break;
        case "signout":
          if (request.method === "POST") {
            const tempResponse = NextResponse.json({ success: true });
            const session = await getIronSession<SessionData>(
              request,
              tempResponse,
              SESSION_CONFIG,
            );
            const auth = new Auth("server", session);
            await auth.signOut();
            const finalResponse = NextResponse.json({ success: true });
            const cookies = tempResponse.headers.get("set-cookie");
            if (cookies) {
              finalResponse.headers.set("set-cookie", cookies);
            }
            return finalResponse;
          }
          break;
        case "me":
          if (request.method === "GET") {
            const tempResponse = NextResponse.json({ success: true });
            const session = await getIronSession<SessionData>(
              request,
              tempResponse,
              SESSION_CONFIG,
            );
            const auth = new Auth("server", session);
            const result = await auth.me();
            const finalResponse = NextResponse.json(result);
            const cookies = tempResponse.headers.get("set-cookie");
            if (cookies) {
              finalResponse.headers.set("set-cookie", cookies);
            }
            return finalResponse;
          }
          break;
        case "refresh":
          if (request.method === "POST") {
            const tempResponse = NextResponse.json({ success: true });
            const session = await getIronSession<SessionData>(
              request,
              tempResponse,
              SESSION_CONFIG,
            );
            const auth = new Auth("server", session);
            const result = await auth.refreshToken();
            const finalResponse = NextResponse.json(result);
            const cookies = tempResponse.headers.get("set-cookie");
            if (cookies) {
              finalResponse.headers.set("set-cookie", cookies);
            }
            return finalResponse;
          }
          break;
        case "magic-link":
          if (request.method === "POST") {
            const body = await request.json();
            const tempResponse = NextResponse.json({ success: true });
            const session = await getIronSession<SessionData>(
              request,
              tempResponse,
              SESSION_CONFIG,
            );
            const auth = new Auth("server", session);
            const result = await auth.signInMagicLink(body);
            const finalResponse = NextResponse.json(result);
            const cookies = tempResponse.headers.get("set-cookie");
            if (cookies) {
              finalResponse.headers.set("set-cookie", cookies);
            }
            return finalResponse;
          }
          break;
        case "change-password":
          if (request.method === "POST") {
            const body = await request.json();
            const tempResponse = NextResponse.json({ success: true });
            const session = await getIronSession<SessionData>(
              request,
              tempResponse,
              SESSION_CONFIG,
            );
            const auth = new Auth("server", session);
            const result = await auth.changePassword(body);
            const finalResponse = NextResponse.json(result);
            const cookies = tempResponse.headers.get("set-cookie");
            if (cookies) {
              finalResponse.headers.set("set-cookie", cookies);
            }
            return finalResponse;
          }
          break;
        case "forget-password":
          if (request.method === "POST") {
            const body = await request.json();
            const tempResponse = NextResponse.json({ success: true });
            const session = await getIronSession<SessionData>(
              request,
              tempResponse,
              SESSION_CONFIG,
            );
            const auth = new Auth("server", session);
            const result = await auth.forgetPassword(body);
            const finalResponse = NextResponse.json(result);
            const cookies = tempResponse.headers.get("set-cookie");
            if (cookies) {
              finalResponse.headers.set("set-cookie", cookies);
            }
            return finalResponse;
          }
          break;
        case "reset-password":
          if (request.method === "POST") {
            const body = await request.json();
            const tempResponse = NextResponse.json({ success: true });
            const session = await getIronSession<SessionData>(
              request,
              tempResponse,
              SESSION_CONFIG,
            );
            const auth = new Auth("server", session);
            const result = await auth.resetPassword(body);
            const finalResponse = NextResponse.json(result);
            const cookies = tempResponse.headers.get("set-cookie");
            if (cookies) {
              finalResponse.headers.set("set-cookie", cookies);
            }
            return finalResponse;
          }
          break;
        default:
          return NextResponse.json(
            { error: "Invalid action" },
            { status: 400 },
          );
      }
      return NextResponse.json(
        { error: "Method not allowed" },
        { status: 405 },
      );
    } catch (error) {
      console.error("Auth handler error:", error);
      return NextResponse.json(
        {
          error:
            error instanceof Error ? error.message : "Internal server error",
        },
        { status: 500 },
      );
    }
  };
  return {
    GET: handler,
    POST: handler,
  };
}
// Export types for use in application
export type { SessionData, AuthContext };
export { Auth, ClientAuth };

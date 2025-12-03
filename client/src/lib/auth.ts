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
  // Cache de /me para evitar llamadas duplicadas
  meCache?: {
    data: dto.MeResponse;
    timestamp: number;
  };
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

  async isAuthenticated(): Promise<boolean> {
    if (!this.session) {
      return false;
    }
    return !!this.session.accessToken;
  }

  private async saveSession(data: {
    access_token: string;
    refresh_token: string;
    expires_at: number;
  }) {
    if (!this.session) {
      throw new Error("Session not available");
    }

    console.log("💾 Saving session with new tokens", {
      oldExpiry: this.session.expiresAt,
      newExpiry: data.expires_at,
    });

    this.session.accessToken = data.access_token;
    this.session.refreshToken = data.refresh_token;

    const tokenExpiry = this.extractTokenExpiry(data.access_token);
    if (tokenExpiry && Math.abs(tokenExpiry - data.expires_at) > 10) {
      console.warn("⚠️ JWT exp and expires_at mismatch!", {
        jwtExp: tokenExpiry,
        bodyExp: data.expires_at,
        diff: tokenExpiry - data.expires_at,
      });
    }
    this.session.expiresAt = tokenExpiry ?? data.expires_at;

    // Limpiar cache de /me al renovar tokens
    this.session.meCache = undefined;

    await this.session.save();

    console.log("✅ Session saved successfully", {
      expiresAt: this.session.expiresAt,
      expiresIn:
        Math.floor((this.session.expiresAt - Date.now() / 1000) / 60) +
        " minutes",
    });
  }

  private extractTokenExpiry(token: string): number | null {
    try {
      const payload = token.split(".")[1];
      if (!payload) return null;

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

  private async clearSession() {
    if (!this.session) {
      throw new Error("Session not available");
    }
    this.session.destroy();
  }

  // ==========================================================================
  // Authentication Methods
  // ==========================================================================
  async signUp(params: dto.SignUpRequest): Promise<dto.SignUpResponse> {
    const response = await this.client.authentication.SignUp(params);
    return response;
  }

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

  async signInMagicLink(
    params: dto.SignInMagicLinkRequest,
  ): Promise<dto.SignInMagicLinkResponse> {
    return await this.client.authentication.SignInMagicLink(params);
  }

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

  async signInSocial(
    params: dto.SignInSocialRequest,
  ): Promise<dto.SignInSocialResponse> {
    return await this.client.authentication.SignInSocial(params);
  }

  async signOut(): Promise<void> {
    // CRÍTICO: Primero notificar al backend ANTES de destruir la sesión
    // para que el cliente tenga acceso a los tokens
    if (this.session?.accessToken && this.session?.refreshToken) {
      try {
        console.log("🔌 Calling backend SignOut with tokens");
        await this.client.authentication.SignOut({
          access_token: this.session.accessToken,
          refresh_token: this.session.refreshToken,
        });
        console.log("✅ Backend SignOut successful");
      } catch (error) {
        console.error("❌ Error signing out from backend:", error);
        // Continuar con la limpieza local incluso si el backend falla
      }
    } else {
      console.warn("⚠️ No tokens available for backend SignOut");
    }

    // Ahora sí, limpiar la sesión local
    if (this.session) {
      console.log("🧹 Destroying local session");
      await this.clearSession();
    }
  }

  async refreshToken(): Promise<dto.RefreshTokenResponse | null> {
    if (!this.session?.refreshToken) {
      return null;
    }
    try {
      const response = await this.client.authentication.RefreshToken({
        refresh_token: this.session.refreshToken,
      });

      // CRÍTICO: Guardar los nuevos tokens en la sesión
      await this.saveSession({
        access_token: response.access_token,
        refresh_token: response.refresh_token,
        expires_at: response.expires_at,
      });

      console.log("✅ Tokens refreshed and saved to session");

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
  private isTokenExpiringSoon(): boolean {
    if (!this.session?.expiresAt) {
      return false;
    }
    const now = Math.floor(Date.now() / 1000);
    const expiresIn = this.session.expiresAt - now;
    const REFRESH_THRESHOLD = 5 * 60; // 5 minutes

    if (process.env.NODE_ENV === "development") {
      console.log("Token expiry check:", {
        expiresAt: this.session.expiresAt,
        now,
        expiresIn,
        willRefresh: expiresIn < REFRESH_THRESHOLD,
      });
    }

    return expiresIn < REFRESH_THRESHOLD;
  }

  private async autoRefreshToken(): Promise<boolean> {
    if (!this.isTokenExpiringSoon()) {
      return true;
    }

    if (!this.session?.refreshToken) {
      console.warn("No refresh token available for auto-refresh");
      return false;
    }

    try {
      console.log("🔄 Auto-refreshing token...");
      const result = await this.refreshToken();

      if (result) {
        console.log("✅ Token auto-refreshed successfully", {
          newExpiresAt: this.session?.expiresAt,
        });
        return true;
      }

      console.error("❌ Auto-refresh returned null");
      return false;
    } catch (error) {
      console.error("❌ Auto-refresh failed:", error);
      return false;
    }
  }

  /**
   * Get current user information with intelligent caching
   * Cache válido por 30 segundos
   */
  async me(): Promise<dto.MeResponse | null> {
    if (!this.session?.accessToken) {
      return null;
    }

    // Verificar cache primero (30 segundos de validez)
    const CACHE_DURATION = 30 * 1000; // 30 segundos
    const now = Date.now();

    if (
      this.session.meCache &&
      now - this.session.meCache.timestamp < CACHE_DURATION
    ) {
      console.log("Returning cached /me response");
      return this.session.meCache.data;
    }

    // Auto-refresh token si es necesario
    await this.autoRefreshToken();

    try {
      const response = await this.client.authentication.Me();

      // Actualizar sesión con user info
      if (this.session) {
        this.session.userId = response.user.Id;
        this.session.organizationId = response.session.ActiveOrganizationId;

        // Guardar en cache
        this.session.meCache = {
          data: response,
          timestamp: now,
        };

        await this.session.save();
      }

      return response;
    } catch (error) {
      console.error("Failed to get user info:", error);

      // Si no está autorizado, intentar refresh
      if (
        error instanceof Error &&
        (error.message.includes("401") ||
          error.message.includes('"exp" not satisfied'))
      ) {
        const refreshed = await this.autoRefreshToken();
        if (refreshed) {
          try {
            const response = await this.client.authentication.Me();
            if (this.session) {
              this.session.userId = response.user.Id;
              this.session.organizationId =
                response.session.ActiveOrganizationId;
              this.session.meCache = {
                data: response,
                timestamp: Date.now(),
              };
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

  async changePassword(
    params: dto.ChangePasswordRequest,
  ): Promise<dto.ChangePasswordResponse> {
    return await this.client.authentication.ChangePassword(params);
  }

  async forgetPassword(
    params: dto.ForgetPasswordRequest,
  ): Promise<dto.ForgetPasswordResponse> {
    return await this.client.authentication.ForgetPassword(params);
  }

  async resetPassword(
    params: dto.ResetPasswordRequest,
  ): Promise<dto.ResetPasswordResponse> {
    return await this.client.authentication.ResetPassword(params);
  }

  async sendEmailVerification(
    params: dto.SendEmailVerificationRequest,
  ): Promise<dto.SendEmailVerificationResponse> {
    return await this.client.authentication.SendEmailVerification(params);
  }

  async verifyEmail(
    params: dto.VerifyEmailRequest,
  ): Promise<dto.VerifyEmailResponse> {
    return await this.client.authentication.VerifyEmail(params);
  }

  // ==========================================================================
  // Two-Factor Authentication
  // ==========================================================================
  async enableTwoFactor(
    params: dto.EnableTwoFactorRequest,
  ): Promise<dto.EnableTwoFactorResponse> {
    return await this.client.authentication.EnableTwoFactor(params);
  }

  async disableTwoFactor(): Promise<dto.DisableTwoFactorResponse> {
    return await this.client.authentication.DisableTwoFactor();
  }

  async verifyTwoFactor(
    params: dto.VerifyTwoFactorRequest,
  ): Promise<dto.VerifyTwoFactorResponse> {
    return await this.client.authentication.VerifyTwoFactor(params);
  }

  async generateBackupCodes(): Promise<dto.GenerateBackupCodesResponse> {
    return await this.client.authentication.GenerateBackupCodes();
  }

  // ==========================================================================
  // Organization Management
  // ==========================================================================
  async getOrganizations(): Promise<dto.GetOrganizationsResponse> {
    return await this.client.authentication.GetOrganizations();
  }

  async switchOrganization(
    params: dto.SwitchOrganizationRequest,
  ): Promise<dto.SwitchOrganizationResponse> {
    const response =
      await this.client.authentication.SwitchOrganization(params);
    if (this.session) {
      this.session.organizationId = params.organization_id;
      // Limpiar cache al cambiar organización
      this.session.meCache = undefined;
      await this.session.save();
    }
    return response;
  }

  // ==========================================================================
  // Access to underlying client
  // ==========================================================================
  get apiClient(): Client {
    return this.client;
  }
}

// ============================================================================
// Client-side Auth Class con deduplicación de peticiones
// ============================================================================
let globalClientAuth: ClientAuth | null = null;

class ClientAuth {
  private baseUrl = "/api/auth";
  private refreshPromise: Promise<any> | null = null;
  private mePromise: Promise<dto.MeResponse | null> | null = null;
  private meCache: { data: dto.MeResponse; timestamp: number } | null = null;

  constructor() {
    this.baseUrl = "/api/auth";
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

  async signIn(params: dto.SignInRequest): Promise<dto.SignInResponse> {
    // Limpiar cache al hacer login
    this.meCache = null;
    this.mePromise = null;
    return this.fetchAPI("/signin", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }

  async signUp(params: dto.SignUpRequest): Promise<dto.SignUpResponse> {
    return this.fetchAPI("/signup", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }

  async signOut(): Promise<void> {
    // Limpiar cache al hacer logout
    this.meCache = null;
    this.mePromise = null;
    await this.fetchAPI("/signout", {
      method: "POST",
    });
  }

  /**
   * Get user info con deduplicación y caching
   * - Si hay una petición en curso, reutilizarla
   * - Si hay cache válido (30s), devolverlo
   * - Solo hacer petición real si es necesario
   */
  async me(): Promise<dto.MeResponse | null> {
    // Verificar cache (30 segundos)
    const CACHE_DURATION = 30 * 1000;
    const now = Date.now();

    if (this.meCache && now - this.meCache.timestamp < CACHE_DURATION) {
      console.log("✅ Returning cached /me");
      return this.meCache.data;
    }

    // Si ya hay una petición en curso, reutilizarla
    if (this.mePromise) {
      console.log("⏳ Reusing in-flight /me request");
      return this.mePromise;
    }

    console.log("🔄 Making new /me request");

    // Crear nueva petición
    this.mePromise = (async () => {
      try {
        const data = await this.fetchAPI("/me", { method: "GET" });

        // Guardar en cache
        this.meCache = {
          data,
          timestamp: Date.now(),
        };

        return data;
      } catch (error: any) {
        if (error.message.includes("401")) {
          try {
            await this.refreshToken();
            const data = await this.fetchAPI("/me", { method: "GET" });

            this.meCache = {
              data,
              timestamp: Date.now(),
            };

            return data;
          } catch {
            return null;
          }
        }
        throw error;
      } finally {
        // Limpiar promise al terminar
        this.mePromise = null;
      }
    })();

    return this.mePromise;
  }

  async refreshToken(): Promise<dto.RefreshTokenResponse | null> {
    if (this.refreshPromise) {
      console.log("⏳ Reusing in-flight refresh request");
      return this.refreshPromise;
    }

    console.log("🔄 Making new refresh request");

    this.refreshPromise = this.fetchAPI("/refresh", { method: "POST" })
      .then((result) => {
        console.log("✅ Client refresh successful");
        // Limpiar cache de /me al renovar token
        this.meCache = null;
        return result;
      })
      .catch((error) => {
        console.error("❌ Client refresh failed:", error);
        // Limpiar cache en caso de error
        this.meCache = null;
        throw error;
      })
      .finally(() => {
        this.refreshPromise = null;
      });

    return this.refreshPromise;
  }

  async signInMagicLink(
    params: dto.SignInMagicLinkRequest,
  ): Promise<dto.SignInMagicLinkResponse> {
    return this.fetchAPI("/magic-link", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }

  async changePassword(
    params: dto.ChangePasswordRequest,
  ): Promise<dto.ChangePasswordResponse> {
    return this.fetchAPI("/change-password", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }

  async forgetPassword(
    params: dto.ForgetPasswordRequest,
  ): Promise<dto.ForgetPasswordResponse> {
    return this.fetchAPI("/forget-password", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }

  async resetPassword(
    params: dto.ResetPasswordRequest,
  ): Promise<dto.ResetPasswordResponse> {
    return this.fetchAPI("/reset-password", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }

  /**
   * Invalidar cache manualmente (útil después de actualizar perfil)
   */
  invalidateCache(): void {
    this.meCache = null;
    this.mePromise = null;
  }
}

// ============================================================================
// Public API Functions
// ============================================================================
export async function useAuth(): Promise<Auth> {
  const { cookies } = await import("next/headers");
  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(
    cookieStore,
    SESSION_CONFIG,
  );
  return new Auth("server", session);
}

// Singleton con refresh inteligente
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

      // Si ya expiró o expira en < 2 min → cada 30 segundos
      if (secondsUntilExpiry <= 120) return 30 * 1000;

      // Chequear ~75 segundos antes de expirar
      return Math.max(30 * 1000, secondsUntilExpiry * 1000 - 75 * 1000);
    } catch {
      return 5 * 60 * 1000;
    }
  };

  const performCheck = async () => {
    try {
      // Primero verificar si el token sigue válido
      const res = await fetch("/api/auth/me", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });

      if (res.status === 401) {
        console.log("🔄 Token expired in background check, refreshing...");
        const refreshRes = await fetch("/api/auth/refresh", {
          method: "POST",
          credentials: "include",
        });

        if (refreshRes.ok) {
          console.log("✅ Background refresh successful");
          // Invalidar cache para forzar nueva lectura
          globalClientAuth?.invalidateCache();
        } else {
          console.error("❌ Background refresh failed:", refreshRes.status);
          // Si el refresh falla, limpiar todo
          globalClientAuth?.invalidateCache();
        }
      } else if (res.ok) {
        console.log("✅ Token still valid");
      }
    } catch (err) {
      console.error("❌ Background refresh check failed:", err);
    } finally {
      scheduleNextRefresh();
    }
  };

  const delay = calculateNextCheck();
  console.log(`⏰ Next refresh check in ${Math.round(delay / 1000)}s`);
  refreshTimeoutId = setTimeout(performCheck, delay);
}

export function useAuthClient(): ClientAuth {
  if (typeof window === "undefined") {
    return new ClientAuth();
  }

  if (!globalClientAuth) {
    globalClientAuth = new ClientAuth();

    // Iniciar programación de refresh
    scheduleNextRefresh();

    // Monitoreo de cambios de cookie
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
        console.log("🔄 Session cookie changed, rescheduling refresh");
        lastToken = currentToken;

        // Invalidar cache al cambiar sesión
        globalClientAuth?.invalidateCache();

        scheduleNextRefresh();
      }
    };

    // Verificar cambios cada 3 segundos
    setInterval(checkCookieChange, 3000);

    // Verificar al volver a la pestaña
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        console.log("👁️ Tab visible, checking session");
        checkCookieChange();
      }
    });
  }

  return globalClientAuth;
}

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

export function useAuthHandler() {
  const handler = async (request: NextRequest) => {
    try {
      const url = new URL(request.url);
      const pathSegments = url.pathname.split("/").filter(Boolean);
      const action = pathSegments[pathSegments.length - 1];

      // Helper para manejar sesión
      const handleWithSession = async (
        callback: (auth: Auth) => Promise<any>,
      ) => {
        const tempResponse = NextResponse.json({ success: true });
        const session = await getIronSession<SessionData>(
          request,
          tempResponse,
          SESSION_CONFIG,
        );
        const auth = new Auth("server", session);
        const result = await callback(auth);

        const finalResponse = NextResponse.json(result);
        const cookies = tempResponse.headers.get("set-cookie");
        if (cookies) {
          finalResponse.headers.set("set-cookie", cookies);
        }
        return finalResponse;
      };

      switch (action) {
        case "signin":
          if (request.method === "POST") {
            const body = await request.json();
            return handleWithSession((auth) => auth.signIn(body));
          }
          break;

        case "signup":
          if (request.method === "POST") {
            const body = await request.json();
            return handleWithSession((auth) => auth.signUp(body));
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

            console.log("👋 Signout called", {
              hasAccessToken: !!session.accessToken,
              hasRefreshToken: !!session.refreshToken,
            });

            const auth = new Auth("server", session);
            await auth.signOut();

            console.log("✅ Signout completed, session destroyed");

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
            return handleWithSession((auth) => auth.me());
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

            console.log("🔄 Refresh endpoint called", {
              hasRefreshToken: !!session.refreshToken,
              currentExpiry: session.expiresAt,
            });

            const result = await auth.refreshToken();

            if (result) {
              console.log(
                "✅ Refresh successful, new expiry:",
                session.expiresAt,
              );
            } else {
              console.error("❌ Refresh failed - clearing session");
            }

            const finalResponse = NextResponse.json(result);
            const cookies = tempResponse.headers.get("set-cookie");

            if (cookies) {
              console.log("🍪 Setting new session cookie");
              finalResponse.headers.set("set-cookie", cookies);
            } else {
              console.warn("⚠️ No session cookie to set!");
            }

            return finalResponse;
          }
          break;

        case "magic-link":
          if (request.method === "POST") {
            const body = await request.json();
            return handleWithSession((auth) => auth.signInMagicLink(body));
          }
          break;

        case "change-password":
          if (request.method === "POST") {
            const body = await request.json();
            return handleWithSession((auth) => auth.changePassword(body));
          }
          break;

        case "forget-password":
          if (request.method === "POST") {
            const body = await request.json();
            return handleWithSession((auth) => auth.forgetPassword(body));
          }
          break;

        case "reset-password":
          if (request.method === "POST") {
            const body = await request.json();
            return handleWithSession((auth) => auth.resetPassword(body));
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

// Export types
export type { SessionData, AuthContext };
export { Auth, ClientAuth };

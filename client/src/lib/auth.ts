import { getIronSession, IronSession } from "iron-session";
import { NextRequest, NextResponse } from "next/server";
import Client, { dto } from "@/generated/client";

// ============================================================================
// Configuration
// ============================================================================

// 1. FORZAR SESSION_SECRET - NO FALLBACK
if (!process.env.SESSION_SECRET) {
  throw new Error(
    "SESSION_SECRET environment variable is required. Generate one with: openssl rand -base64 32",
  );
}

if (process.env.SESSION_SECRET.length < 32) {
  throw new Error("SESSION_SECRET must be at least 32 characters long");
}

const SESSION_CONFIG = {
  password: process.env.SESSION_SECRET,
  cookieName: "auth_session",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "strict" as const, // 2. sameSite strict
    maxAge: 60 * 60 * 24, // 12. Reducido a 1 día
    path: "/",
  },
};

// Configuración adicional
const ME_CACHE_TTL = 10 * 1000; // 9. Reducido a 10 segundos
const TOKEN_EXPIRY_TOLERANCE = 5 * 1000; // 7. Tolerancia de 5 segundos para mismatch

// ============================================================================
// Types
// ============================================================================
interface SessionData {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  userId?: string;
  organizationId?: string;
  meCache?: {
    data: dto.MeResponse;
    timestamp: number;
  };
  // Para regeneración de sesión
  sessionVersion?: number;
}

type AuthContext = "server" | "client" | "action" | "middleware";

// ============================================================================
// Validation Helpers
// ============================================================================

// 10. Validar tipos antes de guardar en sesión
function isValidUserId(userId: unknown): userId is string {
  return typeof userId === "string" && userId.length > 0 && userId.length < 256;
}

function isValidOrganizationId(orgId: unknown): orgId is string {
  return typeof orgId === "string" && orgId.length > 0 && orgId.length < 256;
}

// 14. Verificar origen para protección CSRF
function verifyOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");

  if (!origin) {
    // Peticiones same-origin pueden no tener Origin header
    return true;
  }

  try {
    const originUrl = new URL(origin);
    return originUrl.host === host;
  } catch {
    return false;
  }
}

// 13. Verificar tamaño del cookie
function validateCookieSize(session: IronSession<SessionData>): void {
  const sessionStr = JSON.stringify({
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    expiresAt: session.expiresAt,
    userId: session.userId,
    organizationId: session.organizationId,
    sessionVersion: session.sessionVersion,
  });

  const sizeInBytes = new Blob([sessionStr]).size;
  const MAX_COOKIE_SIZE = 2048; // 2KB

  if (sizeInBytes > MAX_COOKIE_SIZE) {
    console.error("Cookie size exceeds 2KB limit:", {
      size: sizeInBytes,
      limit: MAX_COOKIE_SIZE,
    });
    throw new Error("Session data exceeds maximum cookie size");
  }
}

// ============================================================================
// Core Authentication Class (Server-side ONLY)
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

  // 7. Validar expiraciones con tolerancia mínima
  private validateTokenExpiry(jwtExp: number, backendExp: number): void {
    const diff = Math.abs(jwtExp - backendExp);
    if (diff > TOKEN_EXPIRY_TOLERANCE) {
      throw new Error(
        `Token expiry mismatch exceeds tolerance: JWT=${jwtExp}, Backend=${backendExp}, Diff=${diff}s`,
      );
    }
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

  // 6. Regenerar sesión al guardar nuevos tokens
  private async saveSession(data: {
    access_token: string;
    refresh_token: string;
    expires_at: number;
  }) {
    if (!this.session) {
      throw new Error("Session not available");
    }

    console.log("💾 Regenerating session with new tokens");

    // Extraer y validar expiración del JWT
    const tokenExpiry = this.extractTokenExpiry(data.access_token);
    if (!tokenExpiry) {
      throw new Error("Cannot extract expiry from access token");
    }

    // 7. Validar que las expiraciones coincidan
    this.validateTokenExpiry(tokenExpiry, data.expires_at);

    // 6. REGENERAR sesión (destruir y crear nueva)
    await this.session.destroy();

    // Guardar nuevos datos
    this.session.accessToken = data.access_token;
    this.session.refreshToken = data.refresh_token;
    this.session.expiresAt = tokenExpiry;
    this.session.sessionVersion = (this.session.sessionVersion || 0) + 1;

    // Limpiar cache
    this.session.meCache = undefined;

    // 13. Validar tamaño antes de guardar
    validateCookieSize(this.session);

    await this.session.save();

    console.log("✅ Session regenerated successfully", {
      expiresAt: this.session.expiresAt,
      version: this.session.sessionVersion,
      expiresIn:
        Math.floor((this.session.expiresAt - Date.now() / 1000) / 60) +
        " minutes",
    });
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

  // Enviar ambos tokens según la interfaz del backend
  async signOut(): Promise<void> {
    if (this.session?.accessToken && this.session?.refreshToken) {
      try {
        console.log("🔌 Calling backend SignOut with both tokens");
        await this.client.authentication.SignOut({
          access_token: this.session.accessToken,
          refresh_token: this.session.refreshToken,
        });
        console.log("✅ Backend SignOut successful");
      } catch (error) {
        console.error("❌ Error signing out from backend:", error);
      }
    } else {
      console.warn("⚠️ No tokens available for backend SignOut");
    }

    if (this.session) {
      console.log("🧹 Destroying local session");
      await this.clearSession();
    }
  }

  // 5. Refresh solo en servidor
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

      console.log("✅ Tokens refreshed and session regenerated");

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
        console.log("✅ Token auto-refreshed successfully");
        return true;
      }

      console.error("❌ Auto-refresh returned null");
      return false;
    } catch (error) {
      console.error("❌ Auto-refresh failed:", error);
      return false;
    }
  }

  // 9. Cache reducido a 10 segundos
  async me(): Promise<dto.MeResponse | null> {
    if (!this.session?.accessToken) {
      return null;
    }

    const now = Date.now();

    if (
      this.session.meCache &&
      now - this.session.meCache.timestamp < ME_CACHE_TTL
    ) {
      console.log("Returning cached /me response");
      return this.session.meCache.data;
    }

    await this.autoRefreshToken();

    try {
      const response = await this.client.authentication.Me();

      if (this.session) {
        // 10. Validar antes de guardar
        if (!isValidUserId(response.user.Id)) {
          throw new Error("Invalid user ID format");
        }
        if (!isValidOrganizationId(response.session.ActiveOrganizationId)) {
          throw new Error("Invalid organization ID format");
        }

        this.session.userId = response.user.Id;
        this.session.organizationId = response.session.ActiveOrganizationId;
        this.session.meCache = {
          data: response,
          timestamp: now,
        };

        await this.session.save();
      }

      return response;
    } catch (error) {
      console.error("Failed to get user info:", error);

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
              if (!isValidUserId(response.user.Id)) {
                throw new Error("Invalid user ID format");
              }
              if (
                !isValidOrganizationId(response.session.ActiveOrganizationId)
              ) {
                throw new Error("Invalid organization ID format");
              }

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
      // 10. Validar antes de guardar
      if (!isValidOrganizationId(params.organization_id)) {
        throw new Error("Invalid organization ID format");
      }

      this.session.organizationId = params.organization_id;
      this.session.meCache = undefined;
      await this.session.save();
    }
    return response;
  }

  get apiClient(): Client {
    return this.client;
  }
}

// ============================================================================
// Client-side Auth Class - SIN acceso a cookies ni scheduling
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
    this.meCache = null;
    this.mePromise = null;
    await this.fetchAPI("/signout", {
      method: "POST",
    });
  }

  // 9. Cache reducido a 10 segundos
  async me(): Promise<dto.MeResponse | null> {
    const now = Date.now();

    if (this.meCache && now - this.meCache.timestamp < ME_CACHE_TTL) {
      console.log("✅ Returning cached /me");
      return this.meCache.data;
    }

    if (this.mePromise) {
      console.log("⏳ Reusing in-flight /me request");
      return this.mePromise;
    }

    console.log("🔄 Making new /me request");

    this.mePromise = (async () => {
      try {
        const data = await this.fetchAPI("/me", { method: "GET" });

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
        this.meCache = null;
        return result;
      })
      .catch((error) => {
        console.error("❌ Client refresh failed:", error);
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

// 3, 4, 5. Cliente SIN acceso a cookies ni scheduling
export function useAuthClient(): ClientAuth {
  if (typeof window === "undefined") {
    return new ClientAuth();
  }

  if (!globalClientAuth) {
    globalClientAuth = new ClientAuth();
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
      // 14. Verificar origen en peticiones no-GET
      if (request.method !== "GET" && !verifyOrigin(request)) {
        console.error("❌ Origin verification failed");
        return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
      }

      const url = new URL(request.url);
      const pathSegments = url.pathname.split("/").filter(Boolean);
      const action = pathSegments[pathSegments.length - 1];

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

            console.log("👋 Signout called");

            const auth = new Auth("server", session);
            await auth.signOut();

            console.log("✅ Signout completed");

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

            console.log("🔄 Refresh endpoint called");

            const result = await auth.refreshToken();

            if (result) {
              console.log("✅ Refresh successful");
            } else {
              console.error("❌ Refresh failed");
            }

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

export type { SessionData, AuthContext };
export { Auth, ClientAuth };

import { getIronSession, IronSession, SessionOptions } from "iron-session";
import { NextRequest, NextResponse } from "next/server";
import Client, { dto } from "@/generated/client";

const validateEnvironment = () => {
  const secret = process.env.SESSION_SECRET;

  if (!secret) {
    throw new Error(
      "SESSION_SECRET environment variable is required. Generate one with: openssl rand -base64 32",
    );
  }

  if (secret.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters long");
  }

  if (!process.env.API_URL) {
    throw new Error("API_URL environment variable is required");
  }
};

validateEnvironment();

const REFRESH_THRESHOLD_MS = 5 * 60 * 1000;
const ME_CACHE_TTL_MS = 5 * 60 * 1000;
const SESSION_MAX_AGE = 24 * 60 * 60;
const API_TIMEOUT_MS = 10_000;

export const SESSION_CONFIG: SessionOptions = {
  password: process.env.SESSION_SECRET!,
  cookieName: process.env.APP_NAME || "app_session",
  cookieOptions: {
    secure: process.env.ENVIRONMENT === "production",
    httpOnly: true,
    sameSite: "strict" as const,
    maxAge: SESSION_MAX_AGE,
    path: "/",
  },
};

export type SessionData = {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  sessionVersion?: number;
  meCache?: {
    data: dto.MeResponse;
    timestamp: number;
  };
  userId?: string;
  lastActivity?: number;
};

type AuthContext = "server" | "client" | "action" | "middleware";

interface IAuthServer {
  signUp(request: dto.SignUpRequest): Promise<dto.SignUpResponse>;
  signIn(request: dto.SignInRequest): Promise<dto.SignInResponse>;
  signOut(request?: dto.SignOutRequest): Promise<dto.SignOutResponse>;
  refreshToken(
    request: dto.RefreshTokenRequest,
  ): Promise<dto.RefreshTokenResponse>;
  isAuthenticated(): Promise<boolean>;
  getClient(): Client;
  getMe(forceRefresh?: boolean): Promise<dto.MeResponse | null>;
}

interface IAuthClient {
  signUp(request: dto.SignUpRequest): Promise<dto.SignUpResponse>;
  signIn(request: dto.SignInRequest): Promise<dto.SignInResponse>;
  signOut(): Promise<dto.SignOutResponse>;
  me(): Promise<dto.MeResponse>;
  refreshToken(
    request: dto.RefreshTokenRequest,
  ): Promise<dto.RefreshTokenResponse>;
  isAuthenticated(): Promise<boolean>;
  getClient(): Client;
}

class AuthError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode: number = 500,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

class TokenExpiredError extends AuthError {
  constructor() {
    super("Token has expired", "TOKEN_EXPIRED", 401);
  }
}

class InvalidTokenError extends AuthError {
  constructor() {
    super("Invalid token", "INVALID_TOKEN", 401);
  }
}

class RefreshFailedError extends AuthError {
  constructor(originalError?: Error) {
    super(
      `Token refresh failed: ${originalError?.message || "Unknown error"}`,
      "REFRESH_FAILED",
      401,
    );
  }
}

const sanitizeError = (error: unknown): { message: string; code: string } => {
  if (error instanceof AuthError) {
    return { message: error.message, code: error.code };
  }

  if (error instanceof Error) {
    if (process.env.ENVIRONMENT === "production") {
      return { message: "An error occurred", code: "INTERNAL_ERROR" };
    }
    return { message: error.message, code: "UNKNOWN_ERROR" };
  }

  return { message: "An unexpected error occurred", code: "UNKNOWN_ERROR" };
};

const logger = {
  info: (message: string, meta?: Record<string, unknown>) => {
    console.log(`ℹ️ [AUTH] ${message}`, meta ? JSON.stringify(meta) : "");
  },
  warn: (message: string, meta?: Record<string, unknown>) => {
    console.warn(`⚠️ [AUTH] ${message}`, meta ? JSON.stringify(meta) : "");
  },
  error: (message: string, error?: unknown) => {
    console.error(
      `❌ [AUTH] ${message}`,
      error instanceof Error ? error.message : error,
    );
  },
  debug: (message: string, meta?: Record<string, unknown>) => {
    if (process.env.NODE_ENV === "development") {
      console.debug(`🐛 [AUTH] ${message}`, meta ? JSON.stringify(meta) : "");
    }
  },
};

let globalRefreshPromise: Promise<dto.RefreshTokenResponse> | null = null;

class AuthServer implements IAuthServer {
  private client: Client;
  private context: AuthContext;
  private session?: IronSession<SessionData>;

  constructor(context: AuthContext, session?: IronSession<SessionData>) {
    this.context = context;
    this.session = session;

    this.client = new Client(process.env.API_URL!, {
      auth: async () => this.ensureValidToken(),
    });
  }

  private async ensureValidToken(): Promise<string> {
    try {
      if (!this.session) {
        logger.debug("No session available");
        return "";
      }

      const { accessToken, refreshToken, expiresAt } = this.session;

      if (!accessToken || !refreshToken || !expiresAt) {
        logger.debug("Missing required session data", {
          hasAccessToken: !!accessToken,
          hasRefreshToken: !!refreshToken,
          hasExpiresAt: !!expiresAt,
        });
        return "";
      }

      const now = Date.now();
      const expiresIn = expiresAt - now;

      if (expiresIn <= 0) {
        logger.warn("Token already expired", {
          expiredAgo: Math.abs(expiresIn),
        });

        if (refreshToken) {
          return await this.performTokenRefresh();
        }

        return "";
      }

      this.session.lastActivity = now;

      if (expiresIn > REFRESH_THRESHOLD_MS) {
        logger.debug("Token still valid", {
          expiresIn: Math.floor(expiresIn / 1000),
        });
        return accessToken;
      }

      logger.info("Token needs refresh", {
        expiresIn: Math.floor(expiresIn / 1000),
        threshold: Math.floor(REFRESH_THRESHOLD_MS / 1000),
      });

      if (globalRefreshPromise) {
        logger.debug("Reusing existing global refresh promise");
        const result = await globalRefreshPromise;
        return result.access_token;
      }

      return await this.performTokenRefresh();
    } catch (error) {
      logger.error("Error ensuring valid token", error);
      return "";
    }
  }

  private async performTokenRefresh(): Promise<string> {
    if (!this.session?.refreshToken) {
      logger.warn("Cannot refresh token: no refresh token available");
      throw new InvalidTokenError();
    }

    globalRefreshPromise = (async () => {
      try {
        logger.info("Starting global token refresh");

        const directClient = new Client(process.env.API_URL!, {});

        const response = await directClient.authentication.RefreshToken({
          refresh_token: this.session!.refreshToken!,
        });

        logger.info("Token refresh successful");

        this.session!.accessToken = response.access_token;
        this.session!.refreshToken = response.refresh_token;
        this.session!.expiresAt = response.expires_at * 1000;
        this.session!.lastActivity = Date.now();
        this.session!.sessionVersion = (this.session!.sessionVersion || 0) + 1;

        await this.session!.save();

        return response;
      } catch (error) {
        logger.error("Global token refresh failed", error);

        if (this.session) {
          this.session.destroy();
        }

        throw new RefreshFailedError(
          error instanceof Error ? error : undefined,
        );
      } finally {
        globalRefreshPromise = null;
      }
    })();

    const result = await globalRefreshPromise;
    return result.access_token;
  }

  async signUp(request: dto.SignUpRequest): Promise<dto.SignUpResponse> {
    try {
      logger.info("Sign up attempt");

      const directClient = new Client(process.env.API_URL!, {});
      const response = await directClient.authentication.SignUp(request);

      logger.info("Sign up successful");
      return response;
    } catch (error) {
      logger.error("Sign up failed", error);
      throw error;
    }
  }

  async signIn(request: dto.SignInRequest): Promise<dto.SignInResponse> {
    try {
      logger.info("Sign in attempt");

      const directClient = new Client(process.env.API_URL!, {});
      const response = await directClient.authentication.SignIn(request);

      if (this.session) {
        this.session.accessToken = response.access_token;
        this.session.refreshToken = response.refresh_token;
        this.session.expiresAt = response.expires_at * 1000;
        this.session.lastActivity = Date.now();
        this.session.sessionVersion = 1;

        await this.session.save();

        logger.info("Sign in successful, session created");
      }

      return response;
    } catch (error) {
      logger.error("Sign in failed", error);
      throw error;
    }
  }

  async signOut(request?: dto.SignOutRequest): Promise<dto.SignOutResponse> {
    try {
      logger.info("Sign out attempt");

      const signOutRequest: dto.SignOutRequest = request || {
        access_token: this.session?.accessToken || "",
        refresh_token: this.session?.refreshToken || "",
      };

      const response = await this.client.authentication.SignOut(signOutRequest);

      if (this.session) {
        this.session.accessToken = undefined;
        this.session.refreshToken = undefined;
        this.session.expiresAt = undefined;
        this.session.sessionVersion = undefined;
        this.session.meCache = undefined;
        this.session.userId = undefined;
        this.session.lastActivity = undefined;

        this.session.destroy();

        logger.info("Session destroyed and cookie cleared");
      }

      return response;
    } catch (error) {
      logger.error("Sign out failed", error);

      if (this.session) {
        this.session.accessToken = undefined;
        this.session.refreshToken = undefined;
        this.session.expiresAt = undefined;
        this.session.sessionVersion = undefined;
        this.session.meCache = undefined;
        this.session.userId = undefined;
        this.session.lastActivity = undefined;

        this.session.destroy();
        logger.info("Session destroyed on error");
      }

      throw error;
    }
  }

  async refreshToken(
    request: dto.RefreshTokenRequest,
  ): Promise<dto.RefreshTokenResponse> {
    try {
      logger.info("Manual token refresh");

      const response = await this.client.authentication.RefreshToken(request);

      if (this.session) {
        this.session.accessToken = response.access_token;
        this.session.refreshToken = response.refresh_token;
        this.session.expiresAt = response.expires_at * 1000;
        this.session.lastActivity = Date.now();
        this.session.sessionVersion = (this.session.sessionVersion || 0) + 1;

        await this.session.save();
      }

      return response;
    } catch (error) {
      logger.error("Manual token refresh failed", error);
      throw error;
    }
  }

  async isAuthenticated(): Promise<boolean> {
    try {
      if (!this.session?.accessToken || !this.session?.refreshToken) {
        logger.debug("Not authenticated: missing tokens");
        return false;
      }

      const token = await this.ensureValidToken();
      const isAuth = !!token;

      logger.debug("Authentication check", { isAuthenticated: isAuth });

      return isAuth;
    } catch (error) {
      logger.error("Authentication check failed", error);
      return false;
    }
  }

  async getMe(forceRefresh = false): Promise<dto.MeResponse | null> {
    try {
      if (!(await this.isAuthenticated())) {
        return null;
      }

      if (!forceRefresh && this.session?.meCache) {
        const cacheAge = Date.now() - this.session.meCache.timestamp;

        if (cacheAge < ME_CACHE_TTL_MS) {
          logger.debug("Returning cached /me data", { cacheAge });
          return this.session.meCache.data;
        }
      }

      logger.debug("Fetching fresh /me data");

      const meData = await this.client.authentication.Me();

      if (this.session) {
        this.session.meCache = {
          data: meData,
          timestamp: Date.now(),
        };
        this.session.userId = meData.user?.Id;
        await this.session.save();
      }

      return meData;
    } catch (error) {
      logger.error("Failed to get user data", error);
      return null;
    }
  }

  getClient(): Client {
    return this.client;
  }

  isSessionValid(): boolean {
    if (!this.session?.accessToken || !this.session?.expiresAt) {
      return false;
    }
    return this.session.expiresAt > Date.now();
  }

  getTimeUntilExpiry(): number {
    if (!this.session?.expiresAt) {
      return 0;
    }
    return Math.max(0, this.session.expiresAt - Date.now());
  }

  async clearMeCache(): Promise<void> {
    if (this.session) {
      this.session.meCache = undefined;
      await this.session.save();
    }
  }
}

class AuthClient implements IAuthClient {
  private readonly baseUrl = "/api/auth";
  private abortControllers = new Map<string, AbortController>();
  private client: Client;
  private currentAccessToken: string = "";

  constructor() {
    const apiUrl = process.env.API_URL || "/api";
    this.client = new Client(apiUrl, {
      auth: async () => this.currentAccessToken,
    });
  }

  setAccessToken(token: string): void {
    this.currentAccessToken = token;
  }

  clearAccessToken(): void {
    this.currentAccessToken = "";
  }

  getAccessToken(): string {
    return this.currentAccessToken;
  }

  private async fetchAPI<T>(
    endpoint: string,
    options: RequestInit = {},
  ): Promise<T> {
    const requestId = `${endpoint}-${Date.now()}`;
    const controller = new AbortController();

    this.abortControllers.set(requestId, controller);

    const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...options.headers,
        },
        credentials: "include",
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const error = await response
          .json()
          .catch(() => ({ message: "Request failed", code: "UNKNOWN_ERROR" }));

        throw new AuthError(
          error.message || "Request failed",
          error.code || "API_ERROR",
          response.status,
        );
      }

      return response.json();
    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof Error && error.name === "AbortError") {
        throw new AuthError("Request timeout", "TIMEOUT", 408);
      }

      throw error;
    } finally {
      this.abortControllers.delete(requestId);
    }
  }

  signUp = async (request: dto.SignUpRequest): Promise<dto.SignUpResponse> => {
    return this.fetchAPI<dto.SignUpResponse>("/sign-up", {
      method: "POST",
      body: JSON.stringify(request),
    });
  };

  signIn = async (request: dto.SignInRequest): Promise<dto.SignInResponse> => {
    const response = await this.fetchAPI<dto.SignInResponse>("/sign-in", {
      method: "POST",
      body: JSON.stringify(request),
    });

    if (response.access_token) {
      this.setAccessToken(response.access_token);
    }

    return response;
  };

  signOut = async (): Promise<dto.SignOutResponse> => {
    const response = await this.fetchAPI<dto.SignOutResponse>("/sign-out", {
      method: "POST",
      body: JSON.stringify({}),
    });

    this.clearAccessToken();

    return response;
  };

  me = async (): Promise<dto.MeResponse> => {
    return this.fetchAPI<dto.MeResponse>("/me", {
      method: "GET",
    });
  };

  refreshToken = async (
    request: dto.RefreshTokenRequest,
  ): Promise<dto.RefreshTokenResponse> => {
    return this.fetchAPI<dto.RefreshTokenResponse>("/refresh-token", {
      method: "POST",
      body: JSON.stringify(request),
    });
  };

  isAuthenticated = async (): Promise<boolean> => {
    try {
      const result = await this.fetchAPI<{ authenticated: boolean }>(
        "/is-authenticated",
        {
          method: "GET",
        },
      );
      return result.authenticated;
    } catch {
      return false;
    }
  };

  getClient(): Client {
    return this.client;
  }

  cancelAllRequests = () => {
    this.abortControllers.forEach((controller) => controller.abort());
    this.abortControllers.clear();
  };
}

let globalAuthClient: AuthClient | null = null;

export const getSession = async (): Promise<IronSession<SessionData>> => {
  if (typeof window !== "undefined") {
    throw new Error("getSession can only be called on the server side");
  }

  const { cookies } = await import("next/headers");
  return getIronSession<SessionData>(await cookies(), SESSION_CONFIG);
};

export async function useAuthServer(): Promise<AuthServer> {
  if (typeof window !== "undefined") {
    throw new Error(
      "useAuthServer can only be called on the server side. Use useAuthClient() for client-side operations.",
    );
  }

  const session = await getSession();
  return new AuthServer("server", session);
}

export async function getAuthenticatedClient(): Promise<Client> {
  if (typeof window !== "undefined") {
    throw new Error(
      "getAuthenticatedClient can only be called on the server side",
    );
  }

  const auth = await useAuthServer();
  return auth.getClient();
}

export async function getServiceClient<K extends keyof Client>(
  service: K,
): Promise<Client[K]> {
  if (typeof window !== "undefined") {
    throw new Error("getServiceClient can only be called on the server side");
  }

  const client = await getAuthenticatedClient();
  return client[service];
}

export async function requireAuth(request: NextRequest): Promise<{
  authenticated: boolean;
  session: IronSession<SessionData>;
  response?: NextResponse;
}> {
  const session = await getSession();
  const auth = new AuthServer("middleware", session);

  const authenticated = await auth.isAuthenticated();

  if (!authenticated) {
    return {
      authenticated: false,
      session,
      response: NextResponse.json(
        { error: "Unauthorized", code: "UNAUTHORIZED" },
        { status: 401 },
      ),
    };
  }

  return { authenticated: true, session };
}

export function useAuthClient(): AuthClient {
  if (typeof window === "undefined") {
    return new AuthClient();
  }

  if (!globalAuthClient) {
    globalAuthClient = new AuthClient();
  }

  return globalAuthClient;
}

export async function useAuthMiddleware(request: NextRequest): Promise<{
  authServer: AuthServer;
  session: IronSession<SessionData>;
  response: NextResponse;
}> {
  const response = NextResponse.next();
  const session = await getSession();
  const authServer = new AuthServer("middleware", session);

  return { authServer, session, response };
}

export function useAuthHandler() {
  const handler = async (request: NextRequest): Promise<NextResponse> => {
    try {
      const url = new URL(request.url);
      const action = url.pathname.split("/").pop();

      logger.debug(`API request: ${action}`, { method: request.method });

      const session = await getSession();
      const auth = new AuthServer("server", session);

      const body = request.method !== "GET" ? await request.json() : null;
      let result: unknown;

      switch (action) {
        case "sign-up":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.signUp(body);
          break;

        case "sign-in":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.signIn(body);
          break;

        case "sign-out":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.signOut();
          break;

        case "refresh-token":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.refreshToken(body);
          break;

        case "is-authenticated":
          if (request.method !== "GET") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = { authenticated: await auth.isAuthenticated() };
          break;

        case "me":
          if (request.method !== "GET") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.getMe();
          break;

        default:
          return NextResponse.json(
            { error: "Invalid action", code: "INVALID_ACTION" },
            { status: 400 },
          );
      }

      return NextResponse.json(result);
    } catch (error) {
      const sanitized = sanitizeError(error);
      const statusCode = error instanceof AuthError ? error.statusCode : 500;

      logger.error("Auth handler error", error);

      return NextResponse.json(
        { error: sanitized.message, code: sanitized.code },
        { status: statusCode },
      );
    }
  };

  return {
    GET: handler,
    POST: handler,
  };
}

export { AuthError, TokenExpiredError, InvalidTokenError, RefreshFailedError };
export type { IAuthServer, IAuthClient, AuthContext };

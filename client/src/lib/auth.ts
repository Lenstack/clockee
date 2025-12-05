// lib/auth/state.ts
import { getIronSession, IronSession, SessionOptions } from "iron-session";
import { NextRequest, NextResponse } from "next/server";
import Client, { dto } from "@/generated/client";

// ============================================================================
// CONFIGURATION & TYPES
// ============================================================================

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

const CONFIG = {
  REFRESH_THRESHOLD_MS: 5 * 60 * 1000,
  ME_CACHE_TTL_MS: 5 * 60 * 1000,
  SESSION_MAX_AGE: 24 * 60 * 60,
  API_TIMEOUT_MS: 10_000,
  // Smart polling configuration
  SESSION_SYNC_INTERVAL_MIN: 5000, // Start at 5 seconds
  SESSION_SYNC_INTERVAL_MAX: 30000, // Max 30 seconds
  SESSION_SYNC_BACKOFF_MULTIPLIER: 1.5,
  SESSION_SYNC_ACTIVE_ONLY: true, // Only sync when tab is active
} as const;

export const SESSION_CONFIG: SessionOptions = {
  password: process.env.SESSION_SECRET!,
  cookieName: process.env.APP_NAME || "app_session",
  cookieOptions: {
    secure: process.env.ENVIRONMENT === "production",
    httpOnly: true,
    sameSite: "strict" as const,
    maxAge: CONFIG.SESSION_MAX_AGE,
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

// ============================================================================
// ERRORS
// ============================================================================

export class AuthError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode: number = 500,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

export class TokenExpiredError extends AuthError {
  constructor() {
    super("Token has expired", "TOKEN_EXPIRED", 401);
  }
}

export class InvalidTokenError extends AuthError {
  constructor() {
    super("Invalid token", "INVALID_TOKEN", 401);
  }
}

export class RefreshFailedError extends AuthError {
  constructor(originalError?: Error) {
    super(
      `Token refresh failed: ${originalError?.message || "Unknown error"}`,
      "REFRESH_FAILED",
      401,
    );
  }
}

// ============================================================================
// LOGGER
// ============================================================================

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

// ============================================================================
// SHARED SESSION STATE (Global Coordination)
// ============================================================================

type SessionStateSnapshot = {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  sessionVersion?: number;
  userId?: string;
  lastActivity?: number;
  timestamp: number;
};

class SharedSessionState {
  private refreshPromise: Promise<dto.RefreshTokenResponse> | null = null;
  private clientInstance: AuthClient | null = null;
  private currentState: SessionStateSnapshot | null = null;
  private stateListeners = new Set<
    (state: SessionStateSnapshot | null) => void
  >();
  private syncInterval: NodeJS.Timeout | null = null;
  private currentSyncInterval: number = CONFIG.SESSION_SYNC_INTERVAL_MIN;
  private lastSyncTime: number = 0;
  private consecutiveUnchanged: number = 0;

  // Refresh promise management
  getRefreshPromise() {
    return this.refreshPromise;
  }

  setRefreshPromise(promise: Promise<dto.RefreshTokenResponse> | null) {
    this.refreshPromise = promise;
  }

  // Client instance management
  getClientInstance() {
    return this.clientInstance;
  }

  setClientInstance(client: AuthClient) {
    this.clientInstance = client;
  }

  // Session state synchronization
  updateState(snapshot: SessionStateSnapshot | null) {
    const hasChanged =
      JSON.stringify(this.currentState) !== JSON.stringify(snapshot);

    if (hasChanged) {
      this.currentState = snapshot;
      this.consecutiveUnchanged = 0;
      this.currentSyncInterval = CONFIG.SESSION_SYNC_INTERVAL_MIN;
      this.notifyListeners();
      logger.debug("Session state updated", {
        version: snapshot?.sessionVersion,
      });
    } else {
      this.consecutiveUnchanged++;

      // Exponential backoff when nothing changes
      if (this.consecutiveUnchanged > 2) {
        this.currentSyncInterval = Math.min(
          this.currentSyncInterval * CONFIG.SESSION_SYNC_BACKOFF_MULTIPLIER,
          CONFIG.SESSION_SYNC_INTERVAL_MAX,
        );
        logger.debug("Sync interval increased", {
          interval: this.currentSyncInterval,
          unchanged: this.consecutiveUnchanged,
        });
      }
    }
  }

  getState(): SessionStateSnapshot | null {
    return this.currentState;
  }

  subscribe(listener: (state: SessionStateSnapshot | null) => void) {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  }

  private notifyListeners() {
    this.stateListeners.forEach((listener) => {
      try {
        listener(this.currentState);
      } catch (error) {
        logger.error("Error in state listener", error);
      }
    });
  }

  // Start periodic state sync on client
  startSync(syncFn: () => Promise<void>) {
    if (typeof window === "undefined" || this.syncInterval) return;

    const performSync = async () => {
      // Skip sync if tab is not active (performance optimization)
      if (CONFIG.SESSION_SYNC_ACTIVE_ONLY && document.hidden) {
        logger.debug("Skipping sync - tab not active");
        return;
      }

      const now = Date.now();
      const timeSinceLastSync = now - this.lastSyncTime;

      // Respect minimum interval
      if (timeSinceLastSync < this.currentSyncInterval) {
        return;
      }

      try {
        this.lastSyncTime = now;
        await syncFn();
      } catch (error) {
        logger.error("Session sync error", error);
        // Reset interval on error to retry sooner
        this.currentSyncInterval = CONFIG.SESSION_SYNC_INTERVAL_MIN;
      }
    };

    // Initial sync
    performSync();

    // Set up interval with minimum interval (actual sync respects currentSyncInterval)
    this.syncInterval = setInterval(
      performSync,
      CONFIG.SESSION_SYNC_INTERVAL_MIN,
    );

    // Reset interval when tab becomes visible
    if (CONFIG.SESSION_SYNC_ACTIVE_ONLY) {
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) {
          this.currentSyncInterval = CONFIG.SESSION_SYNC_INTERVAL_MIN;
          this.consecutiveUnchanged = 0;
          performSync();
        }
      });
    }

    logger.info("Session sync started", {
      interval: this.currentSyncInterval,
      activeOnly: CONFIG.SESSION_SYNC_ACTIVE_ONLY,
    });
  }

  stopSync() {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
  }

  reset() {
    this.refreshPromise = null;
    this.clientInstance = null;
    this.currentState = null;
    this.stateListeners.clear();
    this.currentSyncInterval = CONFIG.SESSION_SYNC_INTERVAL_MIN;
    this.consecutiveUnchanged = 0;
    this.lastSyncTime = 0;
    this.stopSync();
  }
}

const sharedState = new SharedSessionState();

// ============================================================================
// TOKEN MANAGER (Shared Logic)
// ============================================================================

class TokenManager {
  constructor(private session?: IronSession<SessionData>) {}

  isTokenExpired(): boolean {
    if (!this.session?.expiresAt) return true;
    return this.session.expiresAt <= Date.now();
  }

  needsRefresh(): boolean {
    if (!this.session?.expiresAt) return false;
    const expiresIn = this.session.expiresAt - Date.now();
    return expiresIn > 0 && expiresIn <= CONFIG.REFRESH_THRESHOLD_MS;
  }

  hasValidTokens(): boolean {
    return !!(
      this.session?.accessToken &&
      this.session?.refreshToken &&
      this.session?.expiresAt
    );
  }

  getSessionSnapshot(): SessionStateSnapshot | null {
    if (!this.session) return null;

    return {
      accessToken: this.session.accessToken,
      refreshToken: this.session.refreshToken,
      expiresAt: this.session.expiresAt,
      sessionVersion: this.session.sessionVersion,
      userId: this.session.userId,
      lastActivity: this.session.lastActivity,
      timestamp: Date.now(),
    };
  }

  syncFromSnapshot(snapshot: SessionStateSnapshot) {
    if (!this.session) return;

    // Only sync if snapshot is newer or has higher version
    const currentVersion = this.session.sessionVersion || 0;
    const snapshotVersion = snapshot.sessionVersion || 0;

    if (snapshotVersion >= currentVersion) {
      this.session.accessToken = snapshot.accessToken;
      this.session.refreshToken = snapshot.refreshToken;
      this.session.expiresAt = snapshot.expiresAt;
      this.session.sessionVersion = snapshot.sessionVersion;
      this.session.userId = snapshot.userId;
      this.session.lastActivity = snapshot.lastActivity;

      logger.debug("Session synced from shared state", {
        version: snapshot.sessionVersion,
      });
    }
  }

  async ensureValidToken(): Promise<string> {
    // Check shared state first
    const sharedSnapshot = sharedState.getState();
    if (sharedSnapshot && this.session) {
      this.syncFromSnapshot(sharedSnapshot);
    }

    if (!this.hasValidTokens()) {
      logger.debug("Missing required session data");
      return "";
    }

    if (this.isTokenExpired()) {
      logger.warn("Token already expired");
      return await this.refresh();
    }

    const now = Date.now();
    this.session!.lastActivity = now;

    if (!this.needsRefresh()) {
      logger.debug("Token still valid");
      return this.session!.accessToken!;
    }

    logger.info("Token needs refresh");

    // Reuse global refresh promise if exists
    const existingPromise = sharedState.getRefreshPromise();
    if (existingPromise) {
      logger.debug("Reusing existing refresh promise");
      const result = await existingPromise;

      // Sync from shared state after refresh
      const snapshot = sharedState.getState();
      if (snapshot && this.session) {
        this.syncFromSnapshot(snapshot);
      }

      return result.access_token;
    }

    return await this.refresh();
  }

  private async refresh(): Promise<string> {
    if (!this.session?.refreshToken) {
      logger.warn("Cannot refresh: no refresh token");
      throw new InvalidTokenError();
    }

    // Create and store global refresh promise
    const refreshPromise = this.performRefresh();
    sharedState.setRefreshPromise(refreshPromise);

    try {
      const result = await refreshPromise;
      return result.access_token;
    } finally {
      sharedState.setRefreshPromise(null);
    }
  }

  private async performRefresh(): Promise<dto.RefreshTokenResponse> {
    try {
      logger.info("Starting token refresh");

      const directClient = new Client(process.env.API_URL!, {});
      const response = await directClient.authentication.RefreshToken({
        refresh_token: this.session!.refreshToken!,
      });

      logger.info("Token refresh successful");

      // Update session
      this.updateSessionTokens(response);
      await this.session!.save();

      // Update shared state
      sharedState.updateState(this.getSessionSnapshot());

      return response;
    } catch (error) {
      logger.error("Token refresh failed", error);
      this.clearSession();
      sharedState.updateState(null);
      throw new RefreshFailedError(error instanceof Error ? error : undefined);
    }
  }

  updateSessionTokens(response: dto.RefreshTokenResponse | dto.SignInResponse) {
    if (!this.session) return;

    this.session.accessToken = response.access_token;
    this.session.refreshToken = response.refresh_token;
    this.session.expiresAt = response.expires_at * 1000;
    this.session.lastActivity = Date.now();
    this.session.sessionVersion = (this.session.sessionVersion || 0) + 1;

    // Update shared state
    sharedState.updateState(this.getSessionSnapshot());
  }

  clearSession() {
    if (!this.session) return;

    this.session.accessToken = undefined;
    this.session.refreshToken = undefined;
    this.session.expiresAt = undefined;
    this.session.sessionVersion = undefined;
    this.session.meCache = undefined;
    this.session.userId = undefined;
    this.session.lastActivity = undefined;
    this.session.destroy();

    // Update shared state
    sharedState.updateState(null);
  }

  isMeCacheValid(): boolean {
    if (!this.session?.meCache) return false;
    const cacheAge = Date.now() - this.session.meCache.timestamp;
    return cacheAge < CONFIG.ME_CACHE_TTL_MS;
  }

  async updateMeCache(data: dto.MeResponse) {
    if (!this.session) return;

    this.session.meCache = {
      data,
      timestamp: Date.now(),
    };
    this.session.userId = data.user?.Id;
    await this.session.save();

    // Update shared state
    sharedState.updateState(this.getSessionSnapshot());
  }

  getCachedMe(): dto.MeResponse | null {
    return this.session?.meCache?.data || null;
  }
}

// ============================================================================
// AUTH SERVER (Server-side operations)
// ============================================================================

export class AuthServer {
  private client: Client;
  private tokenManager: TokenManager;

  constructor(
    private context: AuthContext,
    private session?: IronSession<SessionData>,
  ) {
    this.tokenManager = new TokenManager(session);
    this.client = new Client(process.env.API_URL!, {
      auth: async () => this.tokenManager.ensureValidToken(),
    });

    // Sync session state to shared state
    if (session) {
      const snapshot = this.tokenManager.getSessionSnapshot();
      if (snapshot) {
        sharedState.updateState(snapshot);
      }
    }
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
        this.tokenManager.updateSessionTokens(response);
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
      this.tokenManager.clearSession();
      logger.info("Session destroyed");

      return response;
    } catch (error) {
      logger.error("Sign out failed", error);
      this.tokenManager.clearSession();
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
        this.tokenManager.updateSessionTokens(response);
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
      if (!this.tokenManager.hasValidTokens()) {
        logger.debug("Not authenticated: missing tokens");
        return false;
      }

      const token = await this.tokenManager.ensureValidToken();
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

      if (!forceRefresh && this.tokenManager.isMeCacheValid()) {
        logger.debug("Returning cached /me data");
        return this.tokenManager.getCachedMe();
      }

      logger.debug("Fetching fresh /me data");
      const meData = await this.client.authentication.Me();
      await this.tokenManager.updateMeCache(meData);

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
    return (
      this.tokenManager.hasValidTokens() && !this.tokenManager.isTokenExpired()
    );
  }

  getTimeUntilExpiry(): number {
    if (!this.session?.expiresAt) return 0;
    return Math.max(0, this.session.expiresAt - Date.now());
  }

  async clearMeCache(): Promise<void> {
    if (this.session) {
      this.session.meCache = undefined;
      await this.session.save();
    }
  }

  getSessionSnapshot(): SessionStateSnapshot | null {
    return this.tokenManager.getSessionSnapshot();
  }
}

// ============================================================================
// AUTH CLIENT (Client-side operations)
// ============================================================================

export class AuthClient {
  private readonly baseUrl = "/api/auth";
  private abortControllers = new Map<string, AbortController>();
  private client: Client;
  private currentAccessToken: string = "";
  private unsubscribe?: () => void;

  constructor() {
    const apiUrl = process.env.API_URL || "/api";
    this.client = new Client(apiUrl, {
      auth: async () => {
        // Check shared state first
        const state = sharedState.getState();
        if (state?.accessToken) {
          this.currentAccessToken = state.accessToken;
        }
        return this.currentAccessToken;
      },
    });

    // Subscribe to state changes
    if (typeof window !== "undefined") {
      this.unsubscribe = sharedState.subscribe((state) => {
        if (state?.accessToken) {
          this.currentAccessToken = state.accessToken;
          logger.debug("Client access token synced from shared state");
        } else {
          this.currentAccessToken = "";
        }
      });

      // Start syncing session state
      sharedState.startSync(async () => {
        try {
          const result = await this.fetchAPI<{
            authenticated: boolean;
            state?: SessionStateSnapshot;
          }>("/session-state", { method: "GET" });

          if (result.state) {
            sharedState.updateState(result.state);
          }
        } catch (error) {
          // Silently fail, this is background sync
        }
      });
    }
  }

  setAccessToken(token: string): void {
    this.currentAccessToken = token;
  }

  clearAccessToken(): void {
    this.currentAccessToken = "";
  }

  getAccessToken(): string {
    // Always check shared state first
    const state = sharedState.getState();
    return state?.accessToken || this.currentAccessToken;
  }

  private async fetchAPI<T>(
    endpoint: string,
    options: RequestInit = {},
  ): Promise<T> {
    const requestId = `${endpoint}-${Date.now()}`;
    const controller = new AbortController();

    this.abortControllers.set(requestId, controller);

    const timeoutId = setTimeout(
      () => controller.abort(),
      CONFIG.API_TIMEOUT_MS,
    );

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

      // Update shared state
      sharedState.updateState({
        accessToken: response.access_token,
        refreshToken: response.refresh_token,
        expiresAt: response.expires_at * 1000,
        sessionVersion: 1,
        lastActivity: Date.now(),
        timestamp: Date.now(),
      });
    }

    return response;
  };

  signOut = async (): Promise<dto.SignOutResponse> => {
    const response = await this.fetchAPI<dto.SignOutResponse>("/sign-out", {
      method: "POST",
      body: JSON.stringify({}),
    });

    this.clearAccessToken();
    sharedState.updateState(null);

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
        { method: "GET" },
      );
      return result.authenticated;
    } catch {
      return false;
    }
  };

  getClient(): Client {
    return this.client;
  }

  getSessionState(): SessionStateSnapshot | null {
    return sharedState.getState();
  }

  subscribeToState(listener: (state: SessionStateSnapshot | null) => void) {
    return sharedState.subscribe(listener);
  }

  cancelAllRequests = (): void => {
    this.abortControllers.forEach((controller) => controller.abort());
    this.abortControllers.clear();
  };

  destroy = (): void => {
    this.unsubscribe?.();
    this.cancelAllRequests();
    sharedState.stopSync();
  };
}

// ============================================================================
// PUBLIC API
// ============================================================================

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

  // Reuse global client instance on browser
  let client = sharedState.getClientInstance();
  if (!client) {
    client = new AuthClient();
    sharedState.setClientInstance(client);
  }

  return client;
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

        case "session-state":
          if (request.method !== "GET") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = {
            authenticated: await auth.isAuthenticated(),
            state: auth.getSessionSnapshot(),
          };
          break;

        default:
          return NextResponse.json(
            { error: "Invalid action", code: "INVALID_ACTION" },
            { status: 400 },
          );
      }

      return NextResponse.json(result);
    } catch (error) {
      const sanitized =
        error instanceof AuthError
          ? { message: error.message, code: error.code }
          : { message: "An error occurred", code: "INTERNAL_ERROR" };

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

// Utility to get current shared state
export function getSharedAuthState(): SessionStateSnapshot | null {
  return sharedState.getState();
}

// Utility to subscribe to state changes
export function subscribeToAuthState(
  listener: (state: SessionStateSnapshot | null) => void,
): () => void {
  return sharedState.subscribe(listener);
}

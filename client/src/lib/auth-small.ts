import { getIronSession, IronSession } from "iron-session";
import Client, { dto } from "@/generated/client";

// ============================================================================
// Configuration & Validation
// ============================================================================

const SESSION_SECRET = process.env.SESSION_SECRET!;
const API_URL = process.env.API_URL!;

if (!SESSION_SECRET || SESSION_SECRET.length < 32) {
  throw new Error("SESSION_SECRET must be at least 32 characters");
}
if (!API_URL) {
  throw new Error("API_URL is required");
}

const SESSION_OPTIONS = {
  password: SESSION_SECRET,
  cookieName: process.env.APP_NAME || "app_session",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax" as const,
    maxAge: 30 * 24 * 60 * 60,
    path: "/",
  },
} as const;

const CONFIG = {
  REFRESH_THRESHOLD_MS: 10 * 60 * 1000, // Refresh when 10min left
  ME_CACHE_TTL_MS: 24 * 60 * 60 * 1000, // Cache user data for 24h
  BACKGROUND_CHECK_INTERVAL_MS: 60 * 1000, // Check every minute for refresh
} as const;

// ============================================================================
// Types
// ============================================================================

type SessionData = {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  sessionVersion?: number;
  userId?: string;
  meCache?: {
    data: dto.MeResponse;
    timestamp: number;
  };
};

type SessionSnapshot = {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  sessionVersion?: number;
  userId?: string;
  timestamp: number;
};

// ============================================================================
// Shared State (for client-side sync across tabs/windows)
// ============================================================================

class SharedState {
  private static instance: SharedState;
  private refreshPromise: Promise<dto.RefreshTokenResponse> | null = null;
  private currentState: SessionSnapshot | null = null;
  private listeners = new Set<(state: SessionSnapshot | null) => void>();
  private backgroundInterval: NodeJS.Timeout | null = null;
  private refreshCallback: (() => Promise<void>) | null = null;

  private constructor() {}

  static getInstance(): SharedState {
    if (!SharedState.instance) {
      SharedState.instance = new SharedState();
    }
    return SharedState.instance;
  }

  getRefreshPromise() {
    return this.refreshPromise;
  }

  setRefreshPromise(promise: Promise<dto.RefreshTokenResponse> | null) {
    this.refreshPromise = promise;
  }

  updateState(snapshot: SessionSnapshot | null) {
    if (JSON.stringify(this.currentState) !== JSON.stringify(snapshot)) {
      this.currentState = snapshot;
      this.listeners.forEach((fn) => fn(snapshot));
    }
  }

  getState() {
    return this.currentState;
  }

  subscribe(fn: (state: SessionSnapshot | null) => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  setRefreshCallback(callback: () => Promise<void>) {
    this.refreshCallback = callback;
  }

  startBackgroundRefresh() {
    if (typeof window === "undefined") return;
    if (this.backgroundInterval) return;

    this.backgroundInterval = setInterval(async () => {
      const state = this.getState();
      if (!state?.expiresAt) return;

      const timeLeft = state.expiresAt - Date.now();

      // If token needs refresh and we have a callback
      if (
        timeLeft > 0 &&
        timeLeft <= CONFIG.REFRESH_THRESHOLD_MS &&
        this.refreshCallback
      ) {
        try {
          await this.refreshCallback();
        } catch (error) {
          console.error("[Auth] Background refresh failed:", error);
        }
      }
    }, CONFIG.BACKGROUND_CHECK_INTERVAL_MS);
  }

  stopBackgroundRefresh() {
    if (this.backgroundInterval) {
      clearInterval(this.backgroundInterval);
      this.backgroundInterval = null;
    }
  }

  reset() {
    this.stopBackgroundRefresh();
    this.refreshPromise = null;
    this.currentState = null;
    this.listeners.clear();
    this.refreshCallback = null;
  }
}

// ============================================================================
// Token Manager (handles token lifecycle)
// ============================================================================

class TokenManager {
  constructor(private session: IronSession<SessionData>) {}

  private hasTokens(): boolean {
    return !!(
      this.session.accessToken &&
      this.session.refreshToken &&
      this.session.expiresAt
    );
  }

  private isExpired(): boolean {
    return !this.session.expiresAt || this.session.expiresAt <= Date.now();
  }

  private needsRefresh(): boolean {
    if (!this.session.expiresAt) return false;
    const timeLeft = this.session.expiresAt - Date.now();
    return timeLeft > 0 && timeLeft <= CONFIG.REFRESH_THRESHOLD_MS;
  }

  getSnapshot(): SessionSnapshot | null {
    if (!this.hasTokens()) return null;
    return {
      accessToken: this.session.accessToken,
      refreshToken: this.session.refreshToken,
      expiresAt: this.session.expiresAt,
      sessionVersion: this.session.sessionVersion,
      userId: this.session.userId,
      timestamp: Date.now(),
    };
  }

  private async performRefresh(): Promise<dto.RefreshTokenResponse> {
    const client = new Client(API_URL, {});
    const response = await client.authentication.RefreshToken({
      refresh_token: this.session.refreshToken!,
    });

    // Update session
    this.session.accessToken = response.access_token;
    this.session.refreshToken = response.refresh_token;
    this.session.expiresAt = response.expires_at * 1000;
    this.session.sessionVersion = (this.session.sessionVersion || 0) + 1;
    await this.session.save();

    // Update shared state
    SharedState.getInstance().updateState(this.getSnapshot());
    return response;
  }

  async getValidToken(): Promise<string> {
    // Sync from shared state first
    const shared = SharedState.getInstance().getState();
    if (shared) {
      const currentVersion = this.session.sessionVersion || 0;
      if ((shared.sessionVersion || 0) > currentVersion) {
        this.session.accessToken = shared.accessToken;
        this.session.refreshToken = shared.refreshToken;
        this.session.expiresAt = shared.expiresAt;
        this.session.sessionVersion = shared.sessionVersion;
      }
    }

    if (!this.hasTokens()) {
      throw new Error("Not authenticated");
    }

    // Token expired - must refresh
    if (this.isExpired()) {
      const existing = SharedState.getInstance().getRefreshPromise();
      if (existing) {
        const result = await existing;
        return result.access_token;
      }

      const promise = this.performRefresh();
      SharedState.getInstance().setRefreshPromise(promise);
      try {
        const result = await promise;
        return result.access_token;
      } finally {
        SharedState.getInstance().setRefreshPromise(null);
      }
    }

    // Token expiring soon - refresh in background
    if (this.needsRefresh()) {
      const existing = SharedState.getInstance().getRefreshPromise();
      if (!existing) {
        const promise = this.performRefresh();
        SharedState.getInstance().setRefreshPromise(promise);
        promise.finally(() =>
          SharedState.getInstance().setRefreshPromise(null),
        );
      }
    }

    return this.session.accessToken!;
  }

  saveTokens(
    response:
      | dto.SignInResponse
      | dto.MagicLinkVerifyResponse
      | dto.SignInSocialCallbackResponse
      | dto.RefreshTokenResponse,
  ) {
    this.session.accessToken = response.access_token;
    this.session.refreshToken = response.refresh_token;
    this.session.expiresAt = response.expires_at * 1000;
    this.session.sessionVersion = (this.session.sessionVersion || 0) + 1;
    SharedState.getInstance().updateState(this.getSnapshot());
  }

  async destroy() {
    this.session.accessToken = undefined;
    this.session.refreshToken = undefined;
    this.session.expiresAt = undefined;
    this.session.sessionVersion = undefined;
    this.session.meCache = undefined;
    this.session.userId = undefined;
    this.session.destroy();
    SharedState.getInstance().updateState(null);
  }

  // User cache methods
  isMeCacheValid(): boolean {
    if (!this.session.meCache) return false;
    return Date.now() - this.session.meCache.timestamp < CONFIG.ME_CACHE_TTL_MS;
  }

  async updateMeCache(data: dto.MeResponse) {
    this.session.meCache = { data, timestamp: Date.now() };
    this.session.userId = data.user?.Id;
    await this.session.save();
  }

  getCachedMe() {
    return this.session.meCache?.data || null;
  }

  async clearMeCache() {
    this.session.meCache = undefined;
    await this.session.save();
  }

  getSession() {
    return this.session;
  }
}

// ============================================================================
// Main Auth Class (Server-side only)
// ============================================================================

export class Auth {
  private client: Client;
  private tokenManager: TokenManager;

  private constructor(session: IronSession<SessionData>) {
    this.tokenManager = new TokenManager(session);
    this.client = new Client(API_URL, {
      auth: () => this.tokenManager.getValidToken(),
    });
  }

  /**
   * Main entry point - call this to get Auth instance
   */
  static async create(): Promise<Auth> {
    const { cookies } = await import("next/headers");
    const session = await getIronSession<SessionData>(
      await cookies(),
      SESSION_OPTIONS,
    );
    return new Auth(session);
  }

  // ============================================================================
  // Authentication Methods
  // ============================================================================

  async isAuthenticated(): Promise<boolean> {
    try {
      await this.tokenManager.getValidToken();
      return true;
    } catch {
      return false;
    }
  }

  async signIn(params: dto.SignInRequest) {
    const client = new Client(API_URL, {});
    const response = await client.authentication.SignIn(params);
    this.tokenManager.saveTokens(response);
    await this.tokenManager.getSession().save();
    return response;
  }

  async signUp(params: dto.SignUpRequest) {
    const client = new Client(API_URL, {});
    return await client.authentication.SignUp(params);
  }

  async signOut() {
    try {
      const session = this.tokenManager.getSession();
      await this.client.authentication.SignOut({
        access_token: session.accessToken || "",
        refresh_token: session.refreshToken || "",
      });
    } finally {
      await this.tokenManager.destroy();
    }
  }

  async verifyMagicLink(token: string) {
    const client = new Client(API_URL, {});
    const response = await client.authentication.MagicLinkVerify({ token });
    this.tokenManager.saveTokens(response);
    await this.tokenManager.getSession().save();
    return response;
  }

  async signInSocial(
    params: dto.SignInSocialRequest,
  ): Promise<dto.SignInSocialResponse> {
    const client = new Client(API_URL, {});
    const response = await client.authentication.SignInSocial(params);
    return response;
  }

  async signInSocialCallback(
    provider: string,
    request: dto.SignInSocialCallbackRequest,
  ) {
    const client = new Client(API_URL, {});
    const response = await client.authentication.SignInSocialCallback(
      provider,
      request,
    );
    this.tokenManager.saveTokens(response);
    await this.tokenManager.getSession().save();
    return response;
  }

  // ============================================================================
  // User Methods
  // ============================================================================

  async getUser(forceRefresh = false) {
    if (!(await this.isAuthenticated())) {
      return null;
    }

    if (!forceRefresh && this.tokenManager.isMeCacheValid()) {
      return this.tokenManager.getCachedMe();
    }

    const userData = await this.client.authentication.Me();
    await this.tokenManager.updateMeCache(userData);
    return userData;
  }

  async clearUserCache() {
    await this.tokenManager.clearMeCache();
  }

  // ============================================================================
  // Direct Client Access
  // ============================================================================

  get agents() {
    return this.client.agents;
  }
  get authentication() {
    return this.client.authentication;
  }
  get invoicing() {
    return this.client.invoicing;
  }
  get messaging() {
    return this.client.messaging;
  }
  get notifications() {
    return this.client.notifications;
  }
  get payments() {
    return this.client.payments;
  }
  get reviews() {
    return this.client.reviews;
  }
  get scheduling() {
    return this.client.scheduling;
  }
  get subscriptions() {
    return this.client.subscriptions;
  }
  get usage() {
    return this.client.usage;
  }
}

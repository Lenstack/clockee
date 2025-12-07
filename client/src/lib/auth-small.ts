import { getIronSession, IronSession } from "iron-session";
import Client, { dto } from "@/generated/client";

// Validation
const SESSION_PASSWORD = process.env.SESSION_SECRET!;
if (!SESSION_PASSWORD || SESSION_PASSWORD.length < 32) {
  throw new Error("SESSION_SECRET must be at least 32 characters");
}
if (!process.env.API_URL) {
  throw new Error("API_URL environment variable is required");
}

// Configuration
const sessionOptions = {
  password: SESSION_PASSWORD,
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
  REFRESH_THRESHOLD_MS: 10 * 60 * 1000,
  ME_CACHE_TTL_MS: 24 * 60 * 60 * 1000,
  SYNC_ON_TAB_FOCUS: true,
  ENABLE_AUTO_SYNC: true,
} as const;

// Types
type SessionData = {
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

type SessionSnapshot = {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  sessionVersion?: number;
  userId?: string;
  lastActivity?: number;
  timestamp: number;
};

// Shared state for client-side synchronization
class SharedState {
  private refreshPromise: Promise<dto.RefreshTokenResponse> | null = null;
  private currentState: SessionSnapshot | null = null;
  private stateListeners = new Set<(state: SessionSnapshot | null) => void>();
  private syncCallbacks = new Set<() => Promise<void>>();

  getRefreshPromise() {
    return this.refreshPromise;
  }

  setRefreshPromise(promise: Promise<dto.RefreshTokenResponse> | null) {
    this.refreshPromise = promise;
  }

  updateState(snapshot: SessionSnapshot | null) {
    const hasChanged =
      JSON.stringify(this.currentState) !== JSON.stringify(snapshot);
    if (hasChanged) {
      this.currentState = snapshot;
      this.notifyListeners();
    }
  }

  getState(): SessionSnapshot | null {
    return this.currentState;
  }

  subscribe(listener: (state: SessionSnapshot | null) => void) {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  }

  private notifyListeners() {
    this.stateListeners.forEach((listener) => {
      try {
        listener(this.currentState);
      } catch (error) {
        console.error("State listener error:", error);
      }
    });
  }

  setupAutoSync(syncFn: () => Promise<void>) {
    if (typeof window === "undefined") return;

    this.syncCallbacks.add(syncFn);

    if (CONFIG.SYNC_ON_TAB_FOCUS) {
      const handleVisibilityChange = () => {
        if (!document.hidden) {
          syncFn().catch(() => {});
        }
      };
      document.addEventListener("visibilitychange", handleVisibilityChange);
    }

    if (CONFIG.ENABLE_AUTO_SYNC) {
      syncFn().catch(() => {});
    }
  }

  async triggerSync() {
    const promises = Array.from(this.syncCallbacks).map((fn) =>
      fn().catch(() => {}),
    );
    await Promise.all(promises);
  }

  reset() {
    this.refreshPromise = null;
    this.currentState = null;
    this.stateListeners.clear();
    this.syncCallbacks.clear();
  }
}

const sharedState = new SharedState();

// Token Manager
class TokenManager {
  constructor(private session: IronSession<SessionData>) {}

  private hasValidTokens(): boolean {
    return !!(
      this.session.accessToken &&
      this.session.refreshToken &&
      this.session.expiresAt
    );
  }

  private isTokenExpired(): boolean {
    if (!this.session.expiresAt) return true;
    return this.session.expiresAt <= Date.now();
  }

  private needsRefresh(): boolean {
    if (!this.session.expiresAt) return false;
    const expiresIn = this.session.expiresAt - Date.now();
    return expiresIn > 0 && expiresIn <= CONFIG.REFRESH_THRESHOLD_MS;
  }

  getSnapshot(): SessionSnapshot | null {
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

  syncFromSnapshot(snapshot: SessionSnapshot) {
    if (!this.session) return;
    const currentVersion = this.session.sessionVersion || 0;
    const snapshotVersion = snapshot.sessionVersion || 0;
    if (snapshotVersion >= currentVersion) {
      this.session.accessToken = snapshot.accessToken;
      this.session.refreshToken = snapshot.refreshToken;
      this.session.expiresAt = snapshot.expiresAt;
      this.session.sessionVersion = snapshot.sessionVersion;
      this.session.userId = snapshot.userId;
      this.session.lastActivity = snapshot.lastActivity;
    }
  }

  private async performRefresh(): Promise<dto.RefreshTokenResponse> {
    const client = new Client(process.env.API_URL!, {});
    const response = await client.authentication.RefreshToken({
      refresh_token: this.session.refreshToken!,
    });

    this.session.accessToken = response.access_token;
    this.session.refreshToken = response.refresh_token;
    this.session.expiresAt = response.expires_at * 1000;
    this.session.lastActivity = Date.now();
    this.session.sessionVersion = (this.session.sessionVersion || 0) + 1;
    await this.session.save();

    sharedState.updateState(this.getSnapshot());
    return response;
  }

  async getValidToken(): Promise<string> {
    // Sync from shared state first
    const sharedSnapshot = sharedState.getState();
    if (sharedSnapshot && this.session) {
      this.syncFromSnapshot(sharedSnapshot);
    }

    if (!this.hasValidTokens()) {
      throw new Error("No session");
    }

    if (this.isTokenExpired()) {
      const existingPromise = sharedState.getRefreshPromise();
      if (existingPromise) {
        const result = await existingPromise;
        const snapshot = sharedState.getState();
        if (snapshot && this.session) {
          this.syncFromSnapshot(snapshot);
        }
        return result.access_token;
      }
      const refreshPromise = this.performRefresh();
      sharedState.setRefreshPromise(refreshPromise);
      try {
        const result = await refreshPromise;
        return result.access_token;
      } finally {
        sharedState.setRefreshPromise(null);
      }
    }

    this.session.lastActivity = Date.now();

    if (this.needsRefresh()) {
      const existingPromise = sharedState.getRefreshPromise();
      if (!existingPromise) {
        const refreshPromise = this.performRefresh();
        sharedState.setRefreshPromise(refreshPromise);
        refreshPromise.finally(() => sharedState.setRefreshPromise(null));
      }
    }

    return this.session.accessToken!;
  }

  updateFromLogin(
    response:
      | dto.SignInResponse
      | dto.MagicLinkVerifyResponse
      | dto.SignInSocialCallbackResponse
      | dto.RefreshTokenResponse,
  ) {
    this.session.accessToken = response.access_token;
    this.session.refreshToken = response.refresh_token;
    this.session.expiresAt = response.expires_at * 1000;
    this.session.lastActivity = Date.now();
    this.session.sessionVersion = (this.session.sessionVersion || 0) + 1;
    sharedState.updateState(this.getSnapshot());
  }

  async destroy() {
    this.session.accessToken = undefined;
    this.session.refreshToken = undefined;
    this.session.expiresAt = undefined;
    this.session.sessionVersion = undefined;
    this.session.meCache = undefined;
    this.session.userId = undefined;
    this.session.lastActivity = undefined;
    this.session.destroy();
    sharedState.updateState(null);
    sharedState.reset();
  }

  isMeCacheValid(): boolean {
    if (!this.session.meCache) return false;
    const cacheAge = Date.now() - this.session.meCache.timestamp;
    return cacheAge < CONFIG.ME_CACHE_TTL_MS;
  }

  async updateMeCache(data: dto.MeResponse) {
    this.session.meCache = { data, timestamp: Date.now() };
    this.session.userId = data.user?.Id;
    await this.session.save();
    sharedState.updateState(this.getSnapshot());
  }

  getCachedMe(): dto.MeResponse | null {
    return this.session.meCache?.data || null;
  }

  get rawSession() {
    return this.session;
  }
}

// Main Auth Class (Server-side)
export class Auth {
  private client: Client;
  private tokenManager: TokenManager;

  private constructor(session: IronSession<SessionData>) {
    this.tokenManager = new TokenManager(session);
    this.client = new Client(process.env.API_URL!, {
      auth: () => this.tokenManager.getValidToken(),
    });
    if (session) {
      const snapshot = this.tokenManager.getSnapshot();
      if (snapshot) {
        sharedState.updateState(snapshot);
      }
    }
  }

  static async getAuth(): Promise<Auth> {
    const { cookies } = await import("next/headers");
    const session = await getIronSession<SessionData>(
      await cookies(),
      sessionOptions,
    );
    return new Auth(session);
  }

  async isAuthenticated(): Promise<boolean> {
    try {
      await this.tokenManager.getValidToken();
      return true;
    } catch {
      return false;
    }
  }

  async signIn(params: dto.SignInRequest) {
    const client = new Client(process.env.API_URL!, {});
    const res = await client.authentication.SignIn(params);
    this.tokenManager.updateFromLogin(res);
    await this.tokenManager.rawSession.save();
    return res;
  }

  async signUp(params: dto.SignUpRequest) {
    const client = new Client(process.env.API_URL!, {});
    const res = await client.authentication.SignUp(params);
    return res;
  }

  async verifyMagicLink(token: string) {
    const client = new Client(process.env.API_URL!, {});
    const res = await client.authentication.MagicLinkVerify({ token });
    this.tokenManager.updateFromLogin(res);
    await this.tokenManager.rawSession.save();
    return res;
  }

  async signInSocialCallback(
    provider: string,
    request: dto.SignInSocialCallbackRequest,
  ) {
    const client = new Client(process.env.API_URL!, {});
    const res = await client.authentication.SignInSocialCallback(
      provider,
      request,
    );
    this.tokenManager.updateFromLogin(res);
    await this.tokenManager.rawSession.save();
    return res;
  }

  async signOut() {
    try {
      await this.client.authentication.SignOut({
        access_token: this.tokenManager.rawSession.accessToken || "",
        refresh_token: this.tokenManager.rawSession.refreshToken || "",
      });
    } finally {
      await this.tokenManager.destroy();
    }
  }

  async getUser(forceRefresh = false) {
    if (!forceRefresh && this.tokenManager.isMeCacheValid()) {
      return this.tokenManager.getCachedMe();
    }
    const userData = await this.client.authentication.Me();
    await this.tokenManager.updateMeCache(userData);
    return userData;
  }

  async clearUserCache() {
    this.tokenManager.rawSession.meCache = undefined;
    await this.tokenManager.rawSession.save();
  }

  getSessionSnapshot(): SessionSnapshot | null {
    return this.tokenManager.getSnapshot();
  }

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

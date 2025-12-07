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

// Shared state for client-side synchronization
class SharedState {
  private refreshPromise: Promise<dto.RefreshTokenResponse> | null = null;
  private currentToken: string = "";

  getRefreshPromise() {
    return this.refreshPromise;
  }

  setRefreshPromise(promise: Promise<dto.RefreshTokenResponse> | null) {
    this.refreshPromise = promise;
  }

  setToken(token: string) {
    this.currentToken = token;
  }

  getToken() {
    return this.currentToken;
  }

  reset() {
    this.refreshPromise = null;
    this.currentToken = "";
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

    return response;
  }

  async getValidToken(): Promise<string> {
    if (!this.hasValidTokens()) {
      throw new Error("No session");
    }

    if (this.isTokenExpired()) {
      const existingPromise = sharedState.getRefreshPromise();
      if (existingPromise) {
        const result = await existingPromise;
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
  }

  getCachedMe(): dto.MeResponse | null {
    return this.session.meCache?.data || null;
  }

  get rawSession() {
    return this.session;
  }
}

// Main Auth Class
export class Auth {
  private client: Client;
  private tokenManager: TokenManager;

  private constructor(session: IronSession<SessionData>) {
    this.tokenManager = new TokenManager(session);
    this.client = new Client(process.env.API_URL!, {
      auth: () => this.tokenManager.getValidToken(),
    });
  }

  static async getAuth(): Promise<Auth> {
    const { cookies } = await import("next/headers");
    const session = await getIronSession<SessionData>(
      await cookies(),
      sessionOptions,
    );
    return new Auth(session);
  }

  // Authentication status
  async isAuthenticated(): Promise<boolean> {
    try {
      await this.tokenManager.getValidToken();
      return true;
    } catch {
      return false;
    }
  }

  // Sign in
  async signIn(params: dto.SignInRequest) {
    const client = new Client(process.env.API_URL!, {});
    const res = await client.authentication.SignIn(params);
    this.tokenManager.updateFromLogin(res);
    await this.tokenManager.rawSession.save();
    return res;
  }

  // Sign up
  async signUp(params: dto.SignUpRequest) {
    const client = new Client(process.env.API_URL!, {});
    const res = await client.authentication.SignUp(params);
    return res;
  }

  // Magic link verification
  async verifyMagicLink(token: string) {
    const client = new Client(process.env.API_URL!, {});
    const res = await client.authentication.MagicLinkVerify({ token });
    this.tokenManager.updateFromLogin(res);
    await this.tokenManager.rawSession.save();
    return res;
  }

  // Social sign in callback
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

  // Sign out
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

  // Get user with caching
  async getUser(forceRefresh = false) {
    if (!forceRefresh && this.tokenManager.isMeCacheValid()) {
      return this.tokenManager.getCachedMe();
    }
    const userData = await this.client.authentication.Me();
    await this.tokenManager.updateMeCache(userData);
    return userData;
  }

  // Clear user cache
  async clearUserCache() {
    this.tokenManager.rawSession.meCache = undefined;
    await this.tokenManager.rawSession.save();
  }

  // Service accessors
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

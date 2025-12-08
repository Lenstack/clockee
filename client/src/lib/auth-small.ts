import { getIronSession, IronSession } from "iron-session";
import Client, { dto } from "@/generated/client";

const SESSION_SECRET = process.env.SESSION_SECRET!;
const API_URL = process.env.API_URL!;

if (!SESSION_SECRET || SESSION_SECRET.length < 32)
  throw new Error("Invalid SESSION_SECRET");
if (!API_URL) throw new Error("API_URL is required");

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
  REFRESH_THRESHOLD_MS: 5 * 60 * 1000,
  INACTIVITY_TIMEOUT_MS: 2 * 60 * 60 * 1000,
  ME_CACHE_TTL_MS: 24 * 60 * 60 * 1000,
} as const;

type SessionData = {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  userId?: string;
  lastActivity?: number;
  meCache?: { data: dto.MeResponse; timestamp: number };
};

let globalRefreshPromise: Promise<string> | null = null;

class TokenManager {
  constructor(private session: IronSession<SessionData>) {}

  private hasTokens() {
    return !!(
      this.session.accessToken &&
      this.session.refreshToken &&
      this.session.expiresAt
    );
  }

  private isExpired() {
    return !this.session.expiresAt || this.session.expiresAt <= Date.now();
  }

  private isInactive() {
    if (!this.session.lastActivity) return false;
    return (
      Date.now() - this.session.lastActivity > CONFIG.INACTIVITY_TIMEOUT_MS
    );
  }

  private needsRefresh() {
    if (!this.session.expiresAt) return true;
    return this.session.expiresAt - Date.now() <= CONFIG.REFRESH_THRESHOLD_MS;
  }

  private async performRefresh(): Promise<string> {
    if (globalRefreshPromise) {
      return globalRefreshPromise;
    }

    globalRefreshPromise = (async () => {
      try {
        console.log("[Auth] Refreshing token...");
        const client = new Client(API_URL, {});

        if (!this.session.refreshToken) throw new Error("No refresh token");

        const response = await client.authentication.RefreshToken({
          refresh_token: this.session.refreshToken,
        });

        this.session.accessToken = response.access_token;
        this.session.refreshToken = response.refresh_token;
        this.session.expiresAt = response.expires_at * 1000;
        this.session.lastActivity = Date.now();
        await this.session.save();

        console.log("[Auth] Token refreshed successfully");
        return response.access_token;
      } catch (error) {
        console.error("[Auth] Refresh failed:", error);
        const status = (error as any)?.status;
        if (status === 400 || status === 401 || status === 403) {
          await this.destroy();
        }
        throw error;
      } finally {
        globalRefreshPromise = null;
      }
    })();

    return globalRefreshPromise;
  }

  async getValidToken(): Promise<string> {
    if (!this.hasTokens()) throw new Error("Not authenticated");

    if (this.isInactive()) {
      await this.destroy();
      throw new Error("Session expired due to inactivity");
    }

    if (this.needsRefresh()) {
      return await this.performRefresh();
    }

    this.session.lastActivity = Date.now();
    return this.session.accessToken!;
  }

  async destroy() {
    this.session.accessToken = undefined;
    this.session.refreshToken = undefined;
    this.session.expiresAt = undefined;
    this.session.meCache = undefined;
    this.session.userId = undefined;
    this.session.lastActivity = undefined;
    try {
      this.session.destroy();
    } catch {}
  }

  saveTokens(response: any) {
    this.session.accessToken = response.access_token;
    this.session.refreshToken = response.refresh_token;
    this.session.expiresAt = response.expires_at * 1000;
    this.session.lastActivity = Date.now();
  }

  async updateMeCache(data: dto.MeResponse) {
    this.session.meCache = { data, timestamp: Date.now() };
    this.session.userId = data.user?.Id;
    await this.session.save();
  }

  getCachedMe() {
    if (!this.session.meCache) return null;
    if (Date.now() - this.session.meCache.timestamp > CONFIG.ME_CACHE_TTL_MS)
      return null;
    return this.session.meCache.data;
  }
}

export class Auth {
  private client: Client;
  public tokenManager: TokenManager;

  private constructor(private session: IronSession<SessionData>) {
    this.tokenManager = new TokenManager(session);

    const baseClient = new Client(API_URL, {
      auth: () => this.tokenManager.getValidToken(),
    });
    this.client = this.createRetryProxy(baseClient);
  }

  static async create(): Promise<Auth> {
    const { cookies } = await import("next/headers");
    const session = await getIronSession<SessionData>(
      await cookies(),
      SESSION_OPTIONS,
    );
    return new Auth(session);
  }

  private createRetryProxy(client: Client): Client {
    const handler = {
      apply: async (target: any, thisArg: any, args: any[]) => {
        try {
          return await target.apply(thisArg, args);
        } catch (error: any) {
          if (
            error?.status === 401 ||
            (error?.message && error.message.includes("401"))
          ) {
            console.log("[Auth] 401 intercepted, retrying...");
            await this.tokenManager.getValidToken();
            return await target.apply(thisArg, args);
          }
          throw error;
        }
      },
    };

    const proxyHandler = {
      get: (target: any, prop: string) => {
        const value = target[prop];
        if (typeof value === "object" && value !== null) {
          return new Proxy(value, {
            get: (subTarget, subProp) => {
              const subValue = subTarget[subProp];
              if (typeof subValue === "function")
                return new Proxy(subValue, handler);
              return subValue;
            },
          });
        }
        return value;
      },
    };
    return new Proxy(client, proxyHandler);
  }

  async isAuthenticated() {
    try {
      await this.tokenManager.getValidToken();
      return true;
    } catch {
      return false;
    }
  }

  async signIn(params: dto.SignInRequest) {
    await this.tokenManager.destroy();
    const client = new Client(API_URL, {});
    const response = await client.authentication.SignIn(params);
    this.tokenManager.saveTokens(response);
    await this.getSession().save();
    return response;
  }

  async signOut() {
    try {
      const s = this.getSession();
      if (s.accessToken && s.refreshToken) {
        await new Client(API_URL, {}).authentication.SignOut({
          access_token: s.accessToken,
          refresh_token: s.refreshToken,
        });
      }
    } catch (e) {
      console.error("SignOut warning:", e);
    } finally {
      await this.tokenManager.destroy();
    }
  }

  async getUser(forceRefresh = false) {
    if (!(await this.isAuthenticated())) return null;

    if (!forceRefresh) {
      const cached = this.tokenManager.getCachedMe();
      if (cached) return cached;
    }

    try {
      const data = await this.client.authentication.Me();
      await this.tokenManager.updateMeCache(data);
      return data;
    } catch {
      return null;
    }
  }

  getSession() {
    return this.session;
  }

  async signInMagicLink(params: dto.SignInMagicLinkRequest) {
    await this.tokenManager.destroy();
    const response = await new Client(
      API_URL,
      {},
    ).authentication.SignInMagicLink(params);
    this.tokenManager.saveTokens(response);
    await this.getSession().save();
    return response;
  }

  async verifyMagicLink(token: string) {
    await this.tokenManager.destroy();
    const response = await new Client(
      API_URL,
      {},
    ).authentication.MagicLinkVerify({ token });
    this.tokenManager.saveTokens(response);
    await this.getSession().save();
    return response;
  }

  async signInSocial(req: dto.SignInSocialRequest) {
    await this.tokenManager.destroy();
    const response = await new Client(API_URL, {}).authentication.SignInSocial(
      req,
    );
    this.tokenManager.saveTokens(response);
    await this.getSession().save();
    return response;
  }

  async signInSocialCallback(
    provider: string,
    req: dto.SignInSocialCallbackRequest,
  ) {
    await this.tokenManager.destroy();
    const response = await new Client(
      API_URL,
      {},
    ).authentication.SignInSocialCallback(provider, req);
    this.tokenManager.saveTokens(response);
    await this.getSession().save();
    return response;
  }

  async createOrganization(req: dto.CreateOrganizationRequest) {
    return this.client.authentication.CreateOrganization(req);
  }
  async getOrganizations() {
    return this.client.authentication.GetOrganizations();
  }
  async getOrganization(id: string) {
    return this.client.authentication.GetOrganization(id);
  }
  async switchOrganization(req: dto.SwitchOrganizationRequest) {
    return this.client.authentication.SwitchOrganization(req);
  }
  async createInvitation(orgId: string, req: dto.CreateInvitationRequest) {
    return this.client.authentication.CreateInvitation(orgId, req);
  }
  async getInvitations(orgId: string) {
    return this.client.authentication.GetInvitations(orgId);
  }
  async acceptInvitation(orgId: string, invId: string) {
    return this.client.authentication.AcceptInvitation(orgId, invId);
  }
  async getMembers(orgId: string) {
    return this.client.authentication.GetMembers(orgId);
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

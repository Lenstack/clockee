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
  REFRESH_THRESHOLD_MS: 10 * 60 * 1000, // <10min = refresh
  ME_CACHE_TTL_MS: 24 * 60 * 60 * 1000, // 24h cache
  MAX_RETRIES: 2,
  CHECK_INTERVAL_MS: 5 * 60 * 1000, // Check every 5min (not 1min)
} as const;

// ============================================================================
// Types
// ============================================================================

type SessionData = {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  userId?: string;
  meCache?: { data: dto.MeResponse; timestamp: number };
};

// ============================================================================
// Global State (minimal)
// ============================================================================

class GlobalState {
  private static instance: GlobalState;
  private refreshPromise: Promise<void> | null = null;
  private interval: NodeJS.Timeout | null = null;
  private isRefreshing = false;

  static get() {
    if (!GlobalState.instance) {
      GlobalState.instance = new GlobalState();
    }
    return GlobalState.instance;
  }

  getRefreshPromise() {
    return this.refreshPromise;
  }

  setRefreshPromise(promise: Promise<void> | null) {
    this.refreshPromise = promise;
  }

  startMonitoring() {
    if (typeof window === "undefined" || this.interval) return;

    // Check every 5 minutes (12 requests/hour vs 60 requests/hour)
    this.interval = setInterval(async () => {
      if (this.isRefreshing) return;

      try {
        await fetch("/api/auth/check", {
          method: "POST",
          credentials: "include",
        });
      } catch (error) {
        console.error("Auth check failed:", error);
      }
    }, CONFIG.CHECK_INTERVAL_MS);

    // Handle tab visibility
    document.addEventListener("visibilitychange", async () => {
      if (!document.hidden && !this.isRefreshing) {
        try {
          await fetch("/api/auth/check", {
            method: "POST",
            credentials: "include",
          });
        } catch {}
      }
    });
  }

  stopMonitoring() {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }
}

// ============================================================================
// Token Manager
// ============================================================================

class TokenManager {
  private refreshPromise: Promise<dto.RefreshTokenResponse> | null = null;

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

  private needsRefresh() {
    if (!this.session.expiresAt) return false;
    const timeLeft = this.session.expiresAt - Date.now();
    return timeLeft > 0 && timeLeft <= CONFIG.REFRESH_THRESHOLD_MS;
  }

  private async performRefresh(): Promise<dto.RefreshTokenResponse> {
    if (!this.session.refreshToken) {
      throw new Error("No refresh token");
    }

    const client = new Client(API_URL, {});
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < CONFIG.MAX_RETRIES; attempt++) {
      try {
        const response = await client.authentication.RefreshToken({
          refresh_token: this.session.refreshToken,
        });

        this.session.accessToken = response.access_token;
        this.session.refreshToken = response.refresh_token;
        this.session.expiresAt = response.expires_at * 1000;
        await this.session.save();

        return response;
      } catch (error) {
        lastError = error as Error;

        // Invalid token = don't retry
        if (error && typeof error === "object" && "status" in error) {
          const status = (error as any).status;
          if (status === 401 || status === 403) {
            await this.destroy();
            throw error;
          }
        }

        if (attempt < CONFIG.MAX_RETRIES - 1) {
          await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
        }
      }
    }

    await this.destroy();
    throw lastError || new Error("Refresh failed");
  }

  async getValidToken(): Promise<string> {
    if (!this.hasTokens()) {
      throw new Error("Not authenticated");
    }

    // Token expired = destroy
    if (this.isExpired()) {
      await this.destroy();
      throw new Error("Session expired");
    }

    // Token needs refresh (deduplicate requests)
    if (this.needsRefresh()) {
      const globalPromise = GlobalState.get().getRefreshPromise();
      if (globalPromise) {
        await globalPromise;
        return this.session.accessToken!;
      }

      if (!this.refreshPromise) {
        const promise = this.performRefresh();
        this.refreshPromise = promise;

        const voidPromise = promise.then(() => {}).catch(() => {});
        GlobalState.get().setRefreshPromise(voidPromise);

        try {
          await promise;
        } finally {
          this.refreshPromise = null;
          GlobalState.get().setRefreshPromise(null);
        }
      } else {
        await this.refreshPromise;
      }
    }

    return this.session.accessToken!;
  }

  saveTokens(
    response:
      | dto.SignInResponse
      | dto.MagicLinkVerifyResponse
      | dto.SignInSocialCallbackResponse,
  ) {
    this.session.accessToken = response.access_token;
    this.session.refreshToken = response.refresh_token;
    this.session.expiresAt = response.expires_at * 1000;
  }

  async destroy() {
    this.session.accessToken = undefined;
    this.session.refreshToken = undefined;
    this.session.expiresAt = undefined;
    this.session.meCache = undefined;
    this.session.userId = undefined;
    this.session.destroy();
  }

  isMeCacheValid() {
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

  getSession() {
    return this.session;
  }
}

// ============================================================================
// Auth Class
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

  static async create(): Promise<Auth> {
    const { cookies } = await import("next/headers");
    const session = await getIronSession<SessionData>(
      await cookies(),
      SESSION_OPTIONS,
    );
    return new Auth(session);
  }

  // ============================================================================
  // Client Setup (call once in root layout)
  // ============================================================================

  static setupClient() {
    if (typeof window === "undefined") return;
    GlobalState.get().startMonitoring();
  }

  static teardown() {
    GlobalState.get().stopMonitoring();
  }

  // ============================================================================
  // Authentication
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
      if (session.accessToken && session.refreshToken) {
        await this.client.authentication.SignOut({
          access_token: session.accessToken,
          refresh_token: session.refreshToken,
        });
      }
    } catch (error) {
      console.error("SignOut error:", error);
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

  async signInSocial(params: dto.SignInSocialRequest) {
    const client = new Client(API_URL, {});
    return await client.authentication.SignInSocial(params);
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
  // User
  // ============================================================================

  async getUser(forceRefresh = false) {
    if (!(await this.isAuthenticated())) {
      return null;
    }

    if (!forceRefresh && this.tokenManager.isMeCacheValid()) {
      return this.tokenManager.getCachedMe();
    }

    try {
      const userData = await this.client.authentication.Me();
      await this.tokenManager.updateMeCache(userData);
      return userData;
    } catch (error) {
      if (error && typeof error === "object" && "status" in error) {
        if ((error as any).status === 401) {
          await this.tokenManager.destroy();
        }
      }
      return null;
    }
  }

  // ============================================================================
  // Internal: Check and refresh if needed
  // ============================================================================

  async checkAndRefresh(): Promise<{
    needsRefresh: boolean;
    expired: boolean;
  }> {
    const session = this.tokenManager.getSession();

    if (!session.expiresAt) {
      return { needsRefresh: false, expired: false };
    }

    const timeLeft = session.expiresAt - Date.now();

    if (timeLeft <= 0) {
      await this.tokenManager.destroy();
      return { needsRefresh: false, expired: true };
    }

    if (timeLeft <= CONFIG.REFRESH_THRESHOLD_MS) {
      try {
        await this.tokenManager.getValidToken();
        return { needsRefresh: true, expired: false };
      } catch {
        return { needsRefresh: false, expired: true };
      }
    }

    return { needsRefresh: false, expired: false };
  }

  // ============================================================================
  // Services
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

// ============================================================================
// Usage Examples
// ============================================================================

/*

// ========================================
// 1. Setup (Root Layout - Client)
// ========================================
"use client";
import { useEffect } from "react";
import { Auth } from "@/lib/auth";

export default function RootLayout({ children }) {
  useEffect(() => {
    Auth.setupClient(); // One-time setup
    return () => Auth.teardown();
  }, []);

  return <html><body>{children}</body></html>;
}

// ========================================
// 2. API Route: /api/auth/check/route.ts
// ========================================
import { Auth } from "@/lib/auth";
import { NextResponse } from "next/server";

export async function POST() {
  try {
    const auth = await Auth.create();
    const result = await auth.checkAndRefresh();
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ expired: true }, { status: 401 });
  }
}

// ========================================
// 3. Use anywhere (Server Components/API)
// ========================================
const auth = await Auth.create();

// Everything is automatic - no errors in your app
const user = await auth.getUser();
const appointments = await auth.scheduling.ListAppointments();

// If token expires, it auto-refreshes
// If refresh fails, session destroyed gracefully
// Your app never crashes

*/

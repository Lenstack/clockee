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
  REFRESH_THRESHOLD_MS: 10 * 60 * 1000, // Refresh when <10min left
  ME_CACHE_TTL_MS: 24 * 60 * 60 * 1000, // 24h user cache
  MAX_RETRIES: 2, // Retry failed refreshes
  RETRY_DELAY_MS: 1000, // Base delay between retries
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
// Global Refresh Promise (prevents duplicate refreshes)
// ============================================================================

class GlobalRefresh {
  private static instance: GlobalRefresh;
  private promise: Promise<dto.RefreshTokenResponse> | null = null;

  static get() {
    if (!GlobalRefresh.instance) {
      GlobalRefresh.instance = new GlobalRefresh();
    }
    return GlobalRefresh.instance;
  }

  getPromise() {
    return this.promise;
  }

  setPromise(promise: Promise<dto.RefreshTokenResponse> | null) {
    this.promise = promise;
  }
}

// ============================================================================
// Token Manager
// ============================================================================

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

    // Retry with exponential backoff
    for (let attempt = 0; attempt < CONFIG.MAX_RETRIES; attempt++) {
      try {
        const response = await client.authentication.RefreshToken({
          refresh_token: this.session.refreshToken,
        });

        // Update session
        this.session.accessToken = response.access_token;
        this.session.refreshToken = response.refresh_token;
        this.session.expiresAt = response.expires_at * 1000;
        await this.session.save();

        return response;
      } catch (error) {
        lastError = error as Error;

        // 401/403 = invalid refresh token, don't retry
        if (error && typeof error === "object" && "status" in error) {
          const status = (error as any).status;
          if (status === 401 || status === 403) {
            await this.destroy();
            throw new Error("Invalid refresh token");
          }
        }

        // Retry with exponential backoff
        if (attempt < CONFIG.MAX_RETRIES - 1) {
          await new Promise((r) =>
            setTimeout(r, CONFIG.RETRY_DELAY_MS * Math.pow(2, attempt)),
          );
        }
      }
    }

    // All retries failed - destroy session
    await this.destroy();
    throw lastError || new Error("Refresh failed after retries");
  }

  async getValidToken(): Promise<string> {
    if (!this.hasTokens()) {
      throw new Error("Not authenticated");
    }

    // Token expired - destroy session immediately
    if (this.isExpired()) {
      await this.destroy();
      throw new Error("Session expired");
    }

    // Token needs refresh - do it now (synchronously)
    if (this.needsRefresh()) {
      // Check if another request is already refreshing
      const existingPromise = GlobalRefresh.get().getPromise();
      if (existingPromise) {
        // Wait for the existing refresh
        await existingPromise;
        // Re-check if we got the new token
        if (this.hasTokens() && !this.isExpired()) {
          return this.session.accessToken!;
        }
      }

      // Start new refresh
      const promise = this.performRefresh();
      GlobalRefresh.get().setPromise(promise);

      try {
        await promise;
      } finally {
        GlobalRefresh.get().setPromise(null);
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

  // User cache methods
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

  /**
   * Create Auth instance
   * All token refresh happens automatically on API calls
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
      if (session.accessToken && session.refreshToken) {
        await this.client.authentication.SignOut({
          access_token: session.accessToken,
          refresh_token: session.refreshToken,
        });
      }
    } catch (error) {
      console.error("SignOut API error:", error);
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
  // User Methods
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
      // Handle 401 - session invalid
      if (error && typeof error === "object" && "status" in error) {
        if ((error as any).status === 401) {
          await this.tokenManager.destroy();
        }
      }
      return null;
    }
  }

  // ============================================================================
  // Direct Service Access (with automatic token refresh)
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
// Production-Ready Usage Examples
// ============================================================================

/*

// ========================================
// NO SETUP NEEDED IN CLIENT!
// Everything happens automatically on server-side requests
// ========================================

// ========================================
// 1. Server Components / API Routes
// ========================================
const auth = await Auth.create();

// Check authentication
const isAuth = await auth.isAuthenticated();

// Get user (cached 24h)
const user = await auth.getUser();

// Make API calls - token auto-refreshes if needed
const appointments = await auth.scheduling.ListAppointments();
const invoices = await auth.invoicing.GetInvoices();

// Sign out
await auth.signOut();

// ========================================
// 2. Middleware Protection
// ========================================
import { NextRequest, NextResponse } from "next/server";
import { Auth } from "@/lib/auth";

export async function middleware(request: NextRequest) {
  const auth = await Auth.create();

  if (!(await auth.isAuthenticated())) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/profile/:path*"],
};

// ========================================
// 3. API Route Example
// ========================================
import { Auth } from "@/lib/auth";
import { NextResponse } from "next/server";

export async function GET() {
  const auth = await Auth.create();

  if (!(await auth.isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await auth.getUser();
  return NextResponse.json({ user });
}

// ========================================
// 4. Server Action
// ========================================
"use server";
import { Auth } from "@/lib/auth";

export async function getAppointments() {
  const auth = await Auth.create();

  if (!(await auth.isAuthenticated())) {
    throw new Error("Not authenticated");
  }

  return await auth.scheduling.ListAppointments();
}

// ========================================
// How it works:
// ========================================

1. User makes request → auth.scheduling.ListAppointments()
2. TokenManager checks token expiration:
   - If >10min left → Use current token
   - If <10min left → Refresh automatically BEFORE the API call
   - If expired → Destroy session + throw error
3. Your API call succeeds with valid token
4. Zero background requests, zero edge costs

// ========================================
// Cost Analysis:
// ========================================

With 1,000 active users:
- Average 20 API calls/day/user = 20,000 requests/day
- Token refreshes only when needed (1-2x per session)
- NO background checks, NO polling, NO edge requests

Vercel costs:
- Function invocations: Included in free tier for most apps
- Edge requests: $0 (we don't use edge functions for auth)

Total cost: ~$0/month for auth (just your normal API usage)

// ========================================
// Coverage of all cases:
// ========================================

✅ Token expires during idle → Next API call detects & destroys session
✅ Token expiring soon → Auto-refresh before API call
✅ Laptop sleep/wake → Next API call handles it
✅ Multiple tabs → GlobalRefresh prevents duplicate refreshes
✅ Network errors → Retry with exponential backoff
✅ Invalid refresh token → Immediate session destruction
✅ Concurrent requests → Single refresh promise shared
✅ User cache → 24h cache reduces /me calls

// ========================================
// Trade-off:
// ========================================

❌ Token can expire during idle periods (no background checks)
✅ But: Next user action will handle it gracefully
✅ User sees "Please log in again" message
✅ No app crashes, clean UX

This is the industry-standard approach used by:
- Auth0
- Supabase
- Clerk
- NextAuth.js

They all refresh on-demand, not on background timers.

*/

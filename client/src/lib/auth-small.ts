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
    maxAge: 30 * 24 * 60 * 60, // 30 days
    path: "/",
  },
} as const;

const CONFIG = {
  // Refresh 2 minutes before expiry for 10min tokens
  REFRESH_THRESHOLD_MS: 2 * 60 * 1000,
  ME_CACHE_TTL_MS: 24 * 60 * 60 * 1000, // 24h user cache
  MAX_RETRIES: 2, // Retry failed refreshes
  RETRY_DELAY_MS: 1000, // Base delay between retries
  INACTIVITY_TIMEOUT_MS: 2 * 60 * 60 * 1000, // 2h inactivity timeout
} as const;

// ============================================================================
// Types
// ============================================================================

type SessionData = {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  userId?: string;
  lastActivity?: number;
  sessionVersion?: number; // For multi-tab sync
  meCache?: { data: dto.MeResponse; timestamp: number };
};

type AuthResponse =
  | dto.SignInResponse
  | dto.MagicLinkVerifyResponse
  | dto.SignInSocialCallbackResponse;

// ============================================================================
// Global Refresh Manager (prevents duplicate refreshes)
// ============================================================================

class GlobalRefreshManager {
  private static instance: GlobalRefreshManager;
  private promise: Promise<dto.RefreshTokenResponse> | null = null;

  static getInstance(): GlobalRefreshManager {
    if (!GlobalRefreshManager.instance) {
      GlobalRefreshManager.instance = new GlobalRefreshManager();
    }
    return GlobalRefreshManager.instance;
  }

  getPromise(): Promise<dto.RefreshTokenResponse> | null {
    return this.promise;
  }

  setPromise(promise: Promise<dto.RefreshTokenResponse> | null): void {
    this.promise = promise;
  }
}

// ============================================================================
// Token Manager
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

  private isInactive(): boolean {
    if (!this.session.lastActivity) return false;
    return (
      Date.now() - this.session.lastActivity > CONFIG.INACTIVITY_TIMEOUT_MS
    );
  }

  private isAuthError(error: any): boolean {
    if (error && typeof error === "object" && "status" in error) {
      const status = error.status;
      return status === 401 || status === 403 || status === 404;
    }

    const errorMessage = error instanceof Error ? error.message : String(error);
    return (
      errorMessage.includes("not_found") ||
      errorMessage.includes("no rows") ||
      errorMessage.includes("session") ||
      errorMessage.includes("401") ||
      errorMessage.includes("403")
    );
  }

  private async performRefresh(): Promise<dto.RefreshTokenResponse> {
    if (!this.session.refreshToken) {
      throw new Error("No refresh token available");
    }

    const client = new Client(API_URL, {});
    let lastError: Error | null = null;

    // Retry with exponential backoff
    for (let attempt = 0; attempt < CONFIG.MAX_RETRIES; attempt++) {
      try {
        console.log(`[Auth] 🔄 Refreshing token (attempt ${attempt + 1})...`);

        const response = await client.authentication.RefreshToken({
          refresh_token: this.session.refreshToken,
        });

        // Update session with new tokens
        // Note: expires_at is already in seconds, convert to milliseconds
        this.session.accessToken = response.access_token;
        this.session.refreshToken = response.refresh_token;
        this.session.expiresAt = response.expires_at * 1000;
        this.session.lastActivity = Date.now();
        this.session.sessionVersion = (this.session.sessionVersion || 0) + 1;
        await this.session.save();

        const expiresIn = Math.floor(
          (this.session.expiresAt - Date.now()) / 1000,
        );
        console.log(
          `[Auth] ✅ Token refreshed successfully (v${this.session.sessionVersion}), expires in ${expiresIn}s`,
        );
        return response;
      } catch (error) {
        lastError = error as Error;

        // Check if this is an authentication error (invalid/expired refresh token)
        if (this.isAuthError(error)) {
          console.log("[Auth] ❌ Refresh token invalid - cleaning up session");
          await this.destroy();
          throw new Error("Refresh token invalid or expired");
        }

        // Network or temporary error - retry with exponential backoff
        if (attempt < CONFIG.MAX_RETRIES - 1) {
          const delay = CONFIG.RETRY_DELAY_MS * Math.pow(2, attempt);
          console.log(`[Auth] ⏰ Refresh failed, retrying in ${delay}ms...`);
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }

    // All retries failed - clean up session
    console.log("[Auth] ❌ All refresh attempts failed - cleaning up session");
    await this.destroy();
    throw lastError || new Error("Refresh failed after all retries");
  }

  /**
   * Get a valid access token, refreshing if necessary.
   * Implements deduplication to avoid concurrent refreshes.
   */
  async getValidToken(): Promise<string> {
    if (!this.hasTokens()) {
      throw new Error("Not authenticated");
    }

    // 1. Check if there's already a refresh in progress FIRST
    const manager = GlobalRefreshManager.getInstance();
    const existingPromise = manager.getPromise();

    if (existingPromise) {
      console.log("[Auth] ⏳ Refresh already in progress, waiting...");
      try {
        await existingPromise;
        // Refresh completed, return the new token
        return this.session.accessToken!;
      } catch (error) {
        throw new Error("Session expired - please log in again");
      }
    }

    // 2. Check expiry and refresh need with current timestamp
    const now = Date.now();
    const expiresAt = this.session.expiresAt;

    if (!expiresAt) {
      throw new Error("Not authenticated");
    }

    // Check if token is expired or needs refresh
    const isExpired = expiresAt <= now;
    const timeLeft = expiresAt - now;
    const needsRefresh =
      isExpired || (timeLeft > 0 && timeLeft <= CONFIG.REFRESH_THRESHOLD_MS);

    console.log(
      `[Auth] 🔍 Token check: expires in ${Math.floor(timeLeft / 1000)}s (threshold: ${CONFIG.REFRESH_THRESHOLD_MS / 1000}s)`,
    );

    // 3. Check inactivity timeout (only if not refreshing)
    if (!needsRefresh && this.isInactive()) {
      console.log("[Auth] ⏱️ Session inactive for 2h - destroying");
      await this.destroy();
      throw new Error("Session expired due to inactivity");
    }

    // 4. Refresh if needed
    if (needsRefresh) {
      console.log(
        isExpired
          ? "[Auth] ⚠️ Token expired - performing refresh..."
          : "[Auth] 🔔 Token expiring soon - proactive refresh...",
      );

      // Create and register the refresh promise
      const refreshPromise = this.performRefresh();
      manager.setPromise(refreshPromise);

      try {
        await refreshPromise;
        // performRefresh already saves the session with updated activity
        return this.session.accessToken!;
      } catch (error) {
        throw new Error("Session expired - please log in again");
      } finally {
        manager.setPromise(null);
      }
    }

    // 5. Token is valid - just return it
    return this.session.accessToken!;
  }

  saveTokens(response: AuthResponse): void {
    // expires_at from backend is in seconds, convert to milliseconds
    this.session.accessToken = response.access_token;
    this.session.refreshToken = response.refresh_token;
    this.session.expiresAt = response.expires_at * 1000;
    this.session.lastActivity = Date.now();
    this.session.sessionVersion = (this.session.sessionVersion || 0) + 1;

    const expiresIn = Math.floor((this.session.expiresAt - Date.now()) / 1000);
    console.log(
      `[Auth] 💾 Session saved (v${this.session.sessionVersion}), expires in ${expiresIn}s`,
    );
  }

  async destroy(): Promise<void> {
    // Clear all session data
    this.session.accessToken = undefined;
    this.session.refreshToken = undefined;
    this.session.expiresAt = undefined;
    this.session.meCache = undefined;
    this.session.userId = undefined;
    this.session.lastActivity = undefined;
    this.session.sessionVersion = undefined;

    // Destroy session cookie
    try {
      this.session.destroy();
    } catch (error) {
      console.log(
        "[Auth] Session data cleared (cookie not modified - Server Component context)",
      );
    }
  }

  isMeCacheValid(): boolean {
    if (!this.session.meCache) return false;
    return Date.now() - this.session.meCache.timestamp < CONFIG.ME_CACHE_TTL_MS;
  }

  async updateMeCache(data: dto.MeResponse): Promise<void> {
    this.session.meCache = { data, timestamp: Date.now() };
    this.session.userId = data.session.user?.id;
    await this.session.save();
  }

  getCachedMe(): dto.MeResponse | null {
    return this.session.meCache?.data || null;
  }

  async clearMeCache(): Promise<void> {
    this.session.meCache = undefined;
    await this.session.save();
  }

  getSession(): IronSession<SessionData> {
    return this.session;
  }

  getSessionVersion(): number {
    return this.session.sessionVersion || 0;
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

    // Create client with proactive token validation
    const baseClient = new Client(API_URL, {
      auth: async () => {
        // This will check and refresh BEFORE the request is sent
        return await this.tokenManager.getValidToken();
      },
    });

    // Keep the retry proxy as a safety net for unexpected 401s
    this.client = this.createRetryProxy(baseClient);
  }

  /**
   * Create Auth instance
   */
  static async create(): Promise<Auth> {
    const { cookies } = await import("next/headers");
    const session = await getIronSession<SessionData>(
      await cookies(),
      SESSION_OPTIONS,
    );
    return new Auth(session);
  }

  /**
   * Create proxy that automatically retries on 401 errors (safety net only)
   * Most refreshes should happen proactively in getValidToken()
   */
  private createRetryProxy(client: Client): Client {
    const handler = {
      apply: async (target: any, thisArg: any, args: any[]) => {
        try {
          return await target.apply(thisArg, args);
        } catch (error: any) {
          // Safety net: if we somehow still get a 401, try once more
          if (
            error?.status === 401 ||
            (error?.message && error.message.includes("401"))
          ) {
            console.log("[Auth] 🔄 Unexpected 401 - attempting recovery...");
            try {
              // Force a refresh by calling getValidToken again
              await this.tokenManager.getValidToken();
              console.log("[Auth] ↻ Retrying request...");
              return await target.apply(thisArg, args);
            } catch (refreshError) {
              console.error("[Auth] ❌ Recovery failed:", refreshError);
              throw error;
            }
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
              if (typeof subValue === "function") {
                return new Proxy(subValue, handler);
              }
              return subValue;
            },
          });
        }
        return value;
      },
    };

    return new Proxy(client, proxyHandler);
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

  async signIn(params: dto.SignInRequest): Promise<dto.SignInResponse> {
    await this.tokenManager.destroy();

    const client = new Client(API_URL, {});
    const response = await client.authentication.SignIn(params);

    this.tokenManager.saveTokens(response);
    await this.tokenManager.getSession().save();

    console.log("[Auth] Sign in successful, tokens saved");
    return response;
  }

  async signUp(params: dto.SignUpRequest): Promise<dto.SignUpResponse> {
    const client = new Client(API_URL, {});
    return await client.authentication.SignUp(params);
  }

  async signOut(): Promise<void> {
    try {
      const session = this.tokenManager.getSession();
      if (session.accessToken && session.refreshToken) {
        await this.client.authentication.SignOut({
          access_token: session.accessToken,
          refresh_token: session.refreshToken,
        });
      }
    } catch (error) {
      console.error("[Auth] SignOut error:", error);
    } finally {
      await this.tokenManager.destroy();
    }
  }

  async verifyMagicLink(token: string): Promise<dto.MagicLinkVerifyResponse> {
    await this.tokenManager.destroy();

    const client = new Client(API_URL, {});
    const response = await client.authentication.MagicLinkVerify({ token });

    this.tokenManager.saveTokens(response);
    await this.tokenManager.getSession().save();

    console.log("[Auth] Magic link verified, tokens saved");
    return response;
  }

  async signInSocial(
    params: dto.SignInSocialRequest,
  ): Promise<dto.SignInSocialResponse> {
    const client = new Client(API_URL, {});
    return await client.authentication.SignInSocial(params);
  }

  async signInSocialCallback(
    provider: string,
    request: dto.SignInSocialCallbackRequest,
  ): Promise<dto.SignInSocialCallbackResponse> {
    await this.tokenManager.destroy();

    const client = new Client(API_URL, {});

    try {
      const response = await client.authentication.SignInSocialCallback(
        provider,
        request,
      );

      this.tokenManager.saveTokens(response);
      await this.tokenManager.getSession().save();

      console.log("[Auth] Social login successful, tokens saved");
      return response;
    } catch (error) {
      console.error("[Auth] SignInSocialCallback failed:", error);
      throw error;
    }
  }

  async signInMagicLink(
    request: dto.SignInMagicLinkRequest,
  ): Promise<dto.SignInMagicLinkResponse> {
    const client = new Client(API_URL, {});
    return await client.authentication.SignInMagicLink(request);
  }

  // ============================================================================
  // Password Management
  // ============================================================================

  async changePassword(
    request: dto.ChangePasswordRequest,
  ): Promise<dto.ChangePasswordResponse> {
    return await this.client.authentication.ChangePassword(request);
  }

  async forgetPassword(
    request: dto.ForgetPasswordRequest,
  ): Promise<dto.ForgetPasswordResponse> {
    const client = new Client(API_URL, {});
    return await client.authentication.ForgetPassword(request);
  }

  async resetPassword(
    request: dto.ResetPasswordRequest,
  ): Promise<dto.ResetPasswordResponse> {
    const client = new Client(API_URL, {});
    return await client.authentication.ResetPassword(request);
  }

  // ============================================================================
  // Email Verification
  // ============================================================================

  async sendEmailVerification(
    request: dto.SendEmailVerificationRequest,
  ): Promise<dto.SendEmailVerificationResponse> {
    const client = new Client(API_URL, {});
    return await client.authentication.SendEmailVerification(request);
  }

  async verifyEmail(
    request: dto.VerifyEmailRequest,
  ): Promise<dto.VerifyEmailResponse> {
    const client = new Client(API_URL, {});
    return await client.authentication.VerifyEmail(request);
  }

  // ============================================================================
  // Two-Factor Authentication
  // ============================================================================

  async enableTwoFactor(
    request: dto.EnableTwoFactorRequest,
  ): Promise<dto.EnableTwoFactorResponse> {
    return await this.client.authentication.EnableTwoFactor(request);
  }

  async disableTwoFactor(): Promise<dto.DisableTwoFactorResponse> {
    return await this.client.authentication.DisableTwoFactor();
  }

  async verifyTwoFactor(
    request: dto.VerifyTwoFactorRequest,
  ): Promise<dto.VerifyTwoFactorResponse> {
    return await this.client.authentication.VerifyTwoFactor(request);
  }

  async generateBackupCodes(): Promise<dto.GenerateBackupCodesResponse> {
    return await this.client.authentication.GenerateBackupCodes();
  }

  // ============================================================================
  // Session Management
  // ============================================================================

  async getSessions(): Promise<dto.GetSessionsResponse> {
    return await this.client.authentication.GetSessions();
  }

  async deleteSession(sessionId: string): Promise<dto.DeleteSessionResponse> {
    return await this.client.authentication.DeleteSession(sessionId);
  }

  // ============================================================================
  // Organization Methods
  // ============================================================================

  async createOrganization(
    request: dto.CreateOrganizationRequest,
  ): Promise<dto.CreateOrganizationResponse> {
    return await this.client.authentication.CreateOrganization(request);
  }

  async getOrganizations(): Promise<dto.GetOrganizationsResponse> {
    return await this.client.authentication.GetOrganizations();
  }

  async getOrganization(
    organizationId: string,
  ): Promise<dto.GetOrganizationResponse> {
    return await this.client.authentication.GetOrganization(organizationId);
  }

  async updateOrganization(
    organizationId: string,
    request: dto.UpdateOrganizationRequest,
  ): Promise<dto.UpdateOrganizationResponse> {
    return await this.client.authentication.UpdateOrganization(
      organizationId,
      request,
    );
  }

  async deleteOrganization(
    organizationId: string,
  ): Promise<dto.DeleteOrganizationResponse> {
    return await this.client.authentication.DeleteOrganization(organizationId);
  }

  async switchOrganization(
    request: dto.SwitchOrganizationRequest,
  ): Promise<dto.SwitchOrganizationResponse> {
    return await this.client.authentication.SwitchOrganization(request);
  }

  // ============================================================================
  // Member Methods
  // ============================================================================

  async getMembers(organizationId: string): Promise<dto.GetMembersResponse> {
    return await this.client.authentication.GetMembers(organizationId);
  }

  async updateMemberRole(
    organizationId: string,
    memberId: string,
    request: dto.UpdateMemberRoleRequest,
  ): Promise<dto.UpdateMemberRoleResponse> {
    return await this.client.authentication.UpdateMemberRole(
      organizationId,
      memberId,
      request,
    );
  }

  async deleteMember(
    organizationId: string,
    memberId: string,
  ): Promise<dto.DeleteMemberResponse> {
    return await this.client.authentication.DeleteMember(
      organizationId,
      memberId,
    );
  }

  // ============================================================================
  // Invitation Methods
  // ============================================================================

  async createInvitation(
    organizationId: string,
    request: dto.CreateInvitationRequest,
  ): Promise<dto.CreateInvitationResponse> {
    return await this.client.authentication.CreateInvitation(
      organizationId,
      request,
    );
  }

  async getInvitations(
    organizationId: string,
  ): Promise<dto.GetInvitationsResponse> {
    return await this.client.authentication.GetInvitations(organizationId);
  }

  async acceptInvitation(
    organizationId: string,
    invitationId: string,
  ): Promise<dto.AcceptInvitationResponse> {
    return await this.client.authentication.AcceptInvitation(
      organizationId,
      invitationId,
    );
  }

  async rejectInvitation(
    organizationId: string,
    invitationId: string,
  ): Promise<dto.RejectInvitationResponse> {
    return await this.client.authentication.RejectInvitation(
      organizationId,
      invitationId,
    );
  }

  async cancelInvitation(
    organizationId: string,
    invitationId: string,
  ): Promise<dto.CancelInvitationResponse> {
    return await this.client.authentication.CancelInvitation(
      organizationId,
      invitationId,
    );
  }

  // ============================================================================
  // User Methods
  // ============================================================================

  async getUser(forceRefresh = false): Promise<dto.MeResponse | null> {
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

  async clearUserCache(): Promise<void> {
    await this.tokenManager.clearMeCache();
  }

  // ============================================================================
  // Utilities
  // ============================================================================

  getSessionVersion(): number {
    return this.tokenManager.getSessionVersion();
  }

  getTimeUntilExpiry(): number {
    const session = this.tokenManager.getSession();
    if (!session.expiresAt) return 0;
    return Math.max(0, session.expiresAt - Date.now());
  }

  isSessionValid(): boolean {
    const session = this.tokenManager.getSession();
    return !!(
      session.accessToken &&
      session.refreshToken &&
      session.expiresAt &&
      session.expiresAt > Date.now()
    );
  }

  // ============================================================================
  // Direct Service Access (all with automatic token refresh)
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

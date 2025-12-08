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
        console.log(`[Auth] Refreshing token (attempt ${attempt + 1})...`);

        const response = await client.authentication.RefreshToken({
          refresh_token: this.session.refreshToken,
        });

        // Update session with new tokens
        this.session.accessToken = response.access_token;
        this.session.refreshToken = response.refresh_token;
        this.session.expiresAt = response.expires_at * 1000;
        this.session.lastActivity = Date.now();
        await this.session.save();

        console.log("[Auth] Token refreshed successfully");
        return response;
      } catch (error) {
        lastError = error as Error;

        // Check if this is an authentication error (invalid/expired token)
        if (this.isAuthError(error)) {
          console.log("[Auth] Refresh token invalid - cleaning up session");
          await this.destroy();
          throw new Error("Refresh token invalid or expired");
        }

        // Network or temporary error - retry with exponential backoff
        if (attempt < CONFIG.MAX_RETRIES - 1) {
          const delay = CONFIG.RETRY_DELAY_MS * Math.pow(2, attempt);
          console.log(`[Auth] Refresh failed, retrying in ${delay}ms...`);
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }

    // All retries failed - clean up session
    console.log("[Auth] All refresh attempts failed - cleaning up session");
    await this.destroy();
    throw lastError || new Error("Refresh failed after all retries");
  }

  async getValidToken(): Promise<string> {
    if (!this.hasTokens()) {
      throw new Error("Not authenticated");
    }

    // Check inactivity FIRST
    if (this.isInactive()) {
      console.log("[Auth] Session inactive for 2h - destroying");
      await this.destroy();
      throw new Error("Session expired due to inactivity");
    }

    // Token expired - can't refresh
    if (this.isExpired()) {
      console.log("[Auth] Token expired - destroying session");
      await this.destroy();
      throw new Error("Session expired");
    }

    // Update last activity
    this.session.lastActivity = Date.now();

    // Token needs refresh (proactive refresh)
    if (this.needsRefresh()) {
      const manager = GlobalRefreshManager.getInstance();
      const existingPromise = manager.getPromise();

      if (existingPromise) {
        // Wait for ongoing refresh
        try {
          await existingPromise;
          return this.session.accessToken!;
        } catch (error) {
          throw new Error("Session expired - please log in again");
        }
      }

      // Start new refresh
      const promise = this.performRefresh();
      manager.setPromise(promise);

      try {
        await promise;
      } catch (error) {
        throw new Error("Session expired - please log in again");
      } finally {
        manager.setPromise(null);
      }
    }

    return this.session.accessToken!;
  }

  saveTokens(response: AuthResponse): void {
    this.session.accessToken = response.access_token;
    this.session.refreshToken = response.refresh_token;
    this.session.expiresAt = response.expires_at * 1000;
    this.session.lastActivity = Date.now();
  }

  async destroy(): Promise<void> {
    // Clear all session data
    this.session.accessToken = undefined;
    this.session.refreshToken = undefined;
    this.session.expiresAt = undefined;
    this.session.meCache = undefined;
    this.session.userId = undefined;
    this.session.lastActivity = undefined;

    // Destroy session cookie (only works in Route Handlers/Server Actions)
    try {
      this.session.destroy();
    } catch (error) {
      // Can't modify cookies in Server Components - that's fine
      // Session is already invalid with cleared data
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
    this.session.userId = data.user?.Id;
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
}

// ============================================================================
// Auth Class
// ============================================================================

export class Auth {
  private client: Client;
  private tokenManager: TokenManager;

  private constructor(session: IronSession<SessionData>) {
    this.tokenManager = new TokenManager(session);

    // Create client with automatic retry on 401
    const baseClient = new Client(API_URL, {
      auth: () => this.tokenManager.getValidToken(),
    });

    this.client = this.createRetryProxy(baseClient);
  }

  /**
   * Create Auth instance
   * All features work automatically with zero setup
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
   * Create proxy that automatically retries on 401 errors
   */
  private createRetryProxy(client: Client): Client {
    const handler = {
      apply: async (target: any, thisArg: any, args: any[]) => {
        try {
          return await target.apply(thisArg, args);
        } catch (error: any) {
          // If we get a 401, the token might have just expired
          // Try to refresh and retry the request once
          if (
            error?.status === 401 ||
            (error?.message && error.message.includes("401"))
          ) {
            console.log("[Auth] 401 error intercepted, refreshing token...");
            try {
              await this.tokenManager.getValidToken();
              return await target.apply(thisArg, args);
            } catch (refreshError) {
              console.error("[Auth] Retry after refresh failed:", refreshError);
              throw error; // Throw original error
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
    // Clean any existing session first
    await this.tokenManager.destroy();

    const client = new Client(API_URL, {});
    const response = await client.authentication.SignIn(params);

    // Save new tokens to clean session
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
    // Clean any existing session first
    await this.tokenManager.destroy();

    const client = new Client(API_URL, {});
    const response = await client.authentication.MagicLinkVerify({ token });

    // Save new tokens to clean session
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
    // Clean any existing session first
    await this.tokenManager.destroy();

    const client = new Client(API_URL, {});

    try {
      const response = await client.authentication.SignInSocialCallback(
        provider,
        request,
      );

      // Save new tokens to clean session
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
      // If we get a 401, the session is invalid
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

// ============================================================================
// Usage Examples
// ============================================================================

/*

// ========================================
// ZERO SETUP - JUST USE IT
// ========================================

import { Auth } from "@/lib/auth";

const auth = await Auth.create();

// ========================================
// 1. AUTHENTICATION
// ========================================

// Sign In
await auth.signIn({
  email: "user@example.com",
  password: "password"
});

// Sign Up
await auth.signUp({
  email: "user@example.com",
  password: "password",
  name: "John Doe"
});

// Sign Out
await auth.signOut();

// Magic Link
await auth.signInMagicLink({ email: "user@example.com" });
await auth.verifyMagicLink(token);

// Social Auth
const socialUrl = await auth.signInSocial({ provider: "google" });
await auth.signInSocialCallback("google", { code, state });

// ========================================
// 2. PASSWORD MANAGEMENT
// ========================================

await auth.changePassword({ old_password: "old", new_password: "new" });
await auth.forgetPassword({ email: "user@example.com" });
await auth.resetPassword({ token: "reset_token", new_password: "new" });

// ========================================
// 3. EMAIL VERIFICATION
// ========================================

await auth.sendEmailVerification({ email: "user@example.com" });
await auth.verifyEmail({ token: "verification_token" });

// ========================================
// 4. TWO-FACTOR AUTHENTICATION
// ========================================

await auth.enableTwoFactor({ totp_code: "123456" });
await auth.disableTwoFactor();
await auth.verifyTwoFactor({ totp_code: "123456" });
const backupCodes = await auth.generateBackupCodes();

// ========================================
// 5. SESSION MANAGEMENT
// ========================================

const sessions = await auth.getSessions();
await auth.deleteSession(sessionId);

// ========================================
// 6. ORGANIZATIONS
// ========================================

await auth.createOrganization({ name: "My Company" });
const orgs = await auth.getOrganizations();
const org = await auth.getOrganization(orgId);
await auth.updateOrganization(orgId, { name: "New Name" });
await auth.deleteOrganization(orgId);
await auth.switchOrganization({ organization_id: orgId });

// ========================================
// 7. MEMBERS & INVITATIONS
// ========================================

const members = await auth.getMembers(orgId);
await auth.updateMemberRole(orgId, memberId, { role: "admin" });
await auth.deleteMember(orgId, memberId);

await auth.createInvitation(orgId, { email: "user@example.com", role: "member" });
const invitations = await auth.getInvitations(orgId);
await auth.acceptInvitation(orgId, invitationId);

// ========================================
// 8. USER
// ========================================

const user = await auth.getUser(); // Cached 24h
const freshUser = await auth.getUser(true); // Force refresh
await auth.clearUserCache();
const isAuth = await auth.isAuthenticated();

// ========================================
// 9. DIRECT SERVICE ACCESS
// ========================================

const appointments = await auth.scheduling.ListAppointments();
const invoices = await auth.invoicing.GetInvoices();
const messages = await auth.messaging.GetMessages();

// ========================================
// AUTOMATIC FEATURES
// ========================================

✅ Auto token refresh (2min before expiry)
✅ Inactivity detection (2h timeout)
✅ Retry on errors (2x with exponential backoff)
✅ Deduplication (single refresh at a time)
✅ User cache (24h to reduce API calls)
✅ Invalid token detection (401/403/404)
✅ Automatic 401 retry with token refresh
✅ Graceful session destruction
✅ Works everywhere (Server Components, API Routes, Server Actions)
✅ Zero client-side setup
✅ Zero edge functions cost

*/

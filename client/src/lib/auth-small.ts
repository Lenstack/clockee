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
  // Refresh when token has 2 minutes or less left
  // With 10min access tokens, this means:
  // - Token refreshes at 8min mark (2min before expiry)
  // - Gives 2min buffer for any delays
  // - User can be idle for 8min without issues
  REFRESH_THRESHOLD_MS: 2 * 60 * 1000,
  ME_CACHE_TTL_MS: 24 * 60 * 60 * 1000, // 24h user cache
  MAX_RETRIES: 2, // Retry failed refreshes
  RETRY_DELAY_MS: 1000, // Base delay between retries
  INACTIVITY_TIMEOUT_MS: 2 * 60 * 60 * 1000, // 2h inactivity = auto sign out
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

  private isInactive() {
    if (!this.session.lastActivity) return false;
    return (
      Date.now() - this.session.lastActivity > CONFIG.INACTIVITY_TIMEOUT_MS
    );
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
        this.session.lastActivity = Date.now();
        await this.session.save();

        return response;
      } catch (error) {
        lastError = error as Error;

        // Check if this is an authentication error
        if (error && typeof error === "object" && "status" in error) {
          const status = (error as any).status;

          // 401/403/404 = invalid/expired/not found refresh token
          // Don't retry, just clean up session
          if (status === 401 || status === 403 || status === 404) {
            console.log(
              `[Auth] Refresh token invalid (${status}) - cleaning up session`,
            );
            await this.destroy();
            throw new Error("Refresh token invalid or expired");
          }
        }

        // Check error message for "not_found" or session errors
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        if (
          errorMessage.includes("not_found") ||
          errorMessage.includes("no rows") ||
          errorMessage.includes("session")
        ) {
          console.log("[Auth] Refresh token not found - cleaning up session");
          await this.destroy();
          throw new Error("Refresh token not found");
        }

        // Network or temporary error - retry with exponential backoff
        if (attempt < CONFIG.MAX_RETRIES - 1) {
          console.log(
            `[Auth] Refresh attempt ${attempt + 1} failed, retrying...`,
          );
          await new Promise((r) =>
            setTimeout(r, CONFIG.RETRY_DELAY_MS * Math.pow(2, attempt)),
          );
        }
      }
    }

    // All retries failed - clean up
    console.log("[Auth] All refresh attempts failed - cleaning up session");
    await this.destroy();
    throw lastError || new Error("Refresh failed after retries");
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

    // Token expired
    if (this.isExpired()) {
      console.log("[Auth] Token expired - destroying session");
      await this.destroy();
      throw new Error("Session expired");
    }

    // Update last activity in memory
    this.session.lastActivity = Date.now();

    // Token needs refresh (aggressive threshold)
    if (this.needsRefresh()) {
      const existingPromise = GlobalRefresh.get().getPromise();
      if (existingPromise) {
        try {
          await existingPromise;
          return this.session.accessToken!;
        } catch (error) {
          // Refresh failed, session was destroyed
          throw new Error("Session expired - please log in again");
        }
      }

      const promise = this.performRefresh();
      GlobalRefresh.get().setPromise(promise);

      try {
        await promise;
      } catch (error) {
        // Refresh failed and session was destroyed
        throw new Error("Session expired - please log in again");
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
    this.session.lastActivity = Date.now();
  }

  async destroy() {
    // Clear session data
    this.session.accessToken = undefined;
    this.session.refreshToken = undefined;
    this.session.expiresAt = undefined;
    this.session.meCache = undefined;
    this.session.userId = undefined;
    this.session.lastActivity = undefined;

    // Only call destroy() if we can (Route Handlers/Server Actions)
    // In Server Components, cleared data is enough - session is invalid
    try {
      this.session.destroy();
    } catch (error) {
      // Can't modify cookies in Server Component - that's fine
      // Session is already invalid with cleared data
      console.log(
        "[Auth] Session data cleared (cookie not modified - not in Route Handler)",
      );
    }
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

  async clearMeCache() {
    this.session.meCache = undefined;
    await this.session.save();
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

  async signInSocial(params: dto.SignInSocialRequest) {
    const client = new Client(API_URL, {});
    return await client.authentication.SignInSocial(params);
  }

  async signInSocialCallback(
    provider: string,
    request: dto.SignInSocialCallbackRequest,
  ) {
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

  async changePassword(request: dto.ChangePasswordRequest) {
    return await this.client.authentication.ChangePassword(request);
  }

  async forgetPassword(request: dto.ForgetPasswordRequest) {
    const client = new Client(API_URL, {});
    return await client.authentication.ForgetPassword(request);
  }

  async resetPassword(request: dto.ResetPasswordRequest) {
    const client = new Client(API_URL, {});
    return await client.authentication.ResetPassword(request);
  }

  async sendEmailVerification(request: dto.SendEmailVerificationRequest) {
    const client = new Client(API_URL, {});
    return await client.authentication.SendEmailVerification(request);
  }

  async verifyEmail(request: dto.VerifyEmailRequest) {
    const client = new Client(API_URL, {});
    return await client.authentication.VerifyEmail(request);
  }

  async signInMagicLink(request: dto.SignInMagicLinkRequest) {
    const client = new Client(API_URL, {});
    return await client.authentication.SignInMagicLink(request);
  }

  async enableTwoFactor(request: dto.EnableTwoFactorRequest) {
    return await this.client.authentication.EnableTwoFactor(request);
  }

  async disableTwoFactor() {
    return await this.client.authentication.DisableTwoFactor();
  }

  async verifyTwoFactor(request: dto.VerifyTwoFactorRequest) {
    return await this.client.authentication.VerifyTwoFactor(request);
  }

  async generateBackupCodes() {
    return await this.client.authentication.GenerateBackupCodes();
  }

  async getSessions() {
    return await this.client.authentication.GetSessions();
  }

  async deleteSession(sessionId: string) {
    return await this.client.authentication.DeleteSession(sessionId);
  }

  // ============================================================================
  // Organization Methods
  // ============================================================================

  async createOrganization(request: dto.CreateOrganizationRequest) {
    return await this.client.authentication.CreateOrganization(request);
  }

  async getOrganizations() {
    return await this.client.authentication.GetOrganizations();
  }

  async getOrganization(organizationId: string) {
    return await this.client.authentication.GetOrganization(organizationId);
  }

  async updateOrganization(
    organizationId: string,
    request: dto.UpdateOrganizationRequest,
  ) {
    return await this.client.authentication.UpdateOrganization(
      organizationId,
      request,
    );
  }

  async deleteOrganization(organizationId: string) {
    return await this.client.authentication.DeleteOrganization(organizationId);
  }

  async switchOrganization(request: dto.SwitchOrganizationRequest) {
    return await this.client.authentication.SwitchOrganization(request);
  }

  // ============================================================================
  // Member Methods
  // ============================================================================

  async getMembers(organizationId: string) {
    return await this.client.authentication.GetMembers(organizationId);
  }

  async updateMemberRole(
    organizationId: string,
    memberId: string,
    request: dto.UpdateMemberRoleRequest,
  ) {
    return await this.client.authentication.UpdateMemberRole(
      organizationId,
      memberId,
      request,
    );
  }

  async deleteMember(organizationId: string, memberId: string) {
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
  ) {
    return await this.client.authentication.CreateInvitation(
      organizationId,
      request,
    );
  }

  async getInvitations(organizationId: string) {
    return await this.client.authentication.GetInvitations(organizationId);
  }

  async acceptInvitation(organizationId: string, invitationId: string) {
    return await this.client.authentication.AcceptInvitation(
      organizationId,
      invitationId,
    );
  }

  async rejectInvitation(organizationId: string, invitationId: string) {
    return await this.client.authentication.RejectInvitation(
      organizationId,
      invitationId,
    );
  }

  async cancelInvitation(organizationId: string, invitationId: string) {
    return await this.client.authentication.CancelInvitation(
      organizationId,
      invitationId,
    );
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
      if (error && typeof error === "object" && "status" in error) {
        if ((error as any).status === 401) {
          await this.tokenManager.destroy();
        }
      }
      return null;
    }
  }

  async clearUserCache() {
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
// Complete Usage Examples
// ============================================================================

/*

// ========================================
// ZERO SETUP REQUIRED - JUST USE IT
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

// Change Password
await auth.changePassword({
  old_password: "old",
  new_password: "new"
});

// Forgot Password
await auth.forgetPassword({ email: "user@example.com" });

// Reset Password
await auth.resetPassword({
  token: "reset_token",
  new_password: "new_password"
});

// ========================================
// 3. EMAIL VERIFICATION
// ========================================

// Send Verification
await auth.sendEmailVerification({ email: "user@example.com" });

// Verify Email
await auth.verifyEmail({ token: "verification_token" });

// ========================================
// 4. TWO-FACTOR AUTHENTICATION
// ========================================

// Enable 2FA
await auth.enableTwoFactor({ totp_code: "123456" });

// Disable 2FA
await auth.disableTwoFactor();

// Verify 2FA
await auth.verifyTwoFactor({ totp_code: "123456" });

// Generate Backup Codes
const backupCodes = await auth.generateBackupCodes();

// ========================================
// 5. SESSION MANAGEMENT
// ========================================

// Get All Sessions
const sessions = await auth.getSessions();

// Delete Session
await auth.deleteSession(sessionId);

// ========================================
// 6. ORGANIZATIONS
// ========================================

// Create Organization
await auth.createOrganization({ name: "My Company" });

// Get All Organizations
const orgs = await auth.getOrganizations();

// Get Single Organization
const org = await auth.getOrganization(orgId);

// Update Organization
await auth.updateOrganization(orgId, { name: "New Name" });

// Delete Organization
await auth.deleteOrganization(orgId);

// Switch Organization
await auth.switchOrganization({ organization_id: orgId });

// ========================================
// 7. MEMBERS
// ========================================

// Get Members
const members = await auth.getMembers(orgId);

// Update Member Role
await auth.updateMemberRole(orgId, memberId, { role: "admin" });

// Delete Member
await auth.deleteMember(orgId, memberId);

// ========================================
// 8. INVITATIONS
// ========================================

// Create Invitation
await auth.createInvitation(orgId, {
  email: "user@example.com",
  role: "member"
});

// Get Invitations
const invitations = await auth.getInvitations(orgId);

// Accept Invitation
await auth.acceptInvitation(orgId, invitationId);

// Reject Invitation
await auth.rejectInvitation(orgId, invitationId);

// Cancel Invitation
await auth.cancelInvitation(orgId, invitationId);

// ========================================
// 9. USER
// ========================================

// Get Current User (cached 24h)
const user = await auth.getUser();

// Force Refresh User
const freshUser = await auth.getUser(true);

// Clear User Cache
await auth.clearUserCache();

// Check Authentication
const isAuth = await auth.isAuthenticated();

// ========================================
// 10. DIRECT SERVICE ACCESS
// ========================================

// Use any service directly (token refreshes automatically)
const appointments = await auth.scheduling.ListAppointments();
const invoices = await auth.invoicing.GetInvoices();
const messages = await auth.messaging.GetMessages();
const notifications = await auth.notifications.GetNotifications();
const payments = await auth.payments.GetPayments();
const reviews = await auth.reviews.GetReviews();
const subscriptions = await auth.subscriptions.GetSubscriptions();
const usage = await auth.usage.GetUsage();

// ========================================
// 11. MIDDLEWARE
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
// 12. API ROUTES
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
// 13. SERVER ACTIONS
// ========================================

"use server";
import { Auth } from "@/lib/auth";

export async function createAppointment(data: any) {
  const auth = await Auth.create();

  if (!(await auth.isAuthenticated())) {
    throw new Error("Not authenticated");
  }

  return await auth.scheduling.CreateAppointment(data);
}

// ========================================
// 14. CLIENT COMPONENTS (error handling)
// ========================================

"use client";
import { useRouter } from "next/navigation";

export function MyComponent() {
  const router = useRouter();

  const handleAction = async () => {
    try {
      const response = await fetch("/api/data");

      if (response.status === 401) {
        // Session expired
        router.push("/login?session_expired=true");
        return;
      }

      const data = await response.json();
      // Use data
    } catch (error) {
      console.error(error);
    }
  };

  return <button onClick={handleAction}>Action</button>;
}

// ========================================
// CONFIGURATION FOR YOUR BACKEND
// ========================================

// Your backend:
// - Access token: 10 minutes
// - Refresh token: 15 days

// Current threshold: 2 minutes before expiry
REFRESH_THRESHOLD_MS: 2 * 60 * 1000

// Timeline with 10min access tokens:
// 10:00 - Login (token expires 10:10)
// 10:07 - API call → Token OK (3min left)
// 10:08 - API call → REFRESH! (2min left) ✅
// 10:08 - New token (expires 10:18)
// 10:15 - API call → Token OK (3min left)
// 10:16 - API call → REFRESH! (2min left) ✅

// User can be idle for 8 minutes without token expiring
// Token auto-refreshes every ~8 minutes of activity

// Adjust if needed:
// More aggressive (1min): Refresh more often, less chance of expiry
REFRESH_THRESHOLD_MS: 1 * 60 * 1000

// More conservative (3min): Fewer refreshes, user can idle 7min
REFRESH_THRESHOLD_MS: 3 * 60 * 1000

// Inactivity timeout (auto sign-out):
INACTIVITY_TIMEOUT_MS: 2 * 60 * 60 * 1000 // 2 hours

// ========================================
// AUTOMATIC FEATURES
// ========================================

✅ Auto token refresh (only when <5min left)
✅ Inactivity detection (2h auto sign-out)
✅ Retry on errors (2x with exponential backoff)
✅ Deduplication (single refresh at a time)
✅ User cache (24h to reduce API calls)
✅ Invalid token detection (401/403/404)
✅ Graceful session destruction
✅ Works in Server Components, API Routes, Server Actions
✅ No client-side setup needed
✅ No extra API routes needed
✅ Conservative refresh strategy (minimal server load)

// ========================================
// COST
// ========================================

$0/month - Zero background checks, zero edge functions
You only pay for your normal API usage

// ========================================
// TRADE-OFFS
// ========================================

✅ Perfect for active users (any action refreshes token)
✅ User can be idle for (TOKEN_EXPIRY - 10min) without issues
⚠️  If user idle longer than threshold, token expires
    - Rare edge case for most apps
    - User sees "session expired" on next action
    - They just log in again

For 99% of apps, this is the optimal solution.

*/

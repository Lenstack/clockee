import Client, { dto } from "@/generated/client";
import { cookies } from "next/headers";

// ========== Simple Cookie-Based Session (Edge Compatible) ==========

interface SessionData {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  refreshLock?: number; // Timestamp when refresh was initiated
}

const COOKIE_NAME = "app_session";
const REFRESH_LOCK_DURATION = 10000; // 10 seconds

// ========== Token Manager ==========

interface TokenManager {
  getTokens(): Promise<SessionData | null>;
  storeTokens(
    accessToken: string,
    refreshToken: string,
    expiresAt: number,
  ): Promise<void>;
  clearTokens(): Promise<void>;
  acquireRefreshLock(): Promise<boolean>;
  releaseRefreshLock(): Promise<void>;
}

class CookieTokenManager implements TokenManager {
  constructor(private readonly writable: boolean = true) {}

  async getTokens(): Promise<SessionData | null> {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get(COOKIE_NAME);

    if (!sessionCookie?.value) {
      return null;
    }

    try {
      const data = JSON.parse(sessionCookie.value);

      if (
        typeof data.accessToken !== "string" ||
        typeof data.refreshToken !== "string" ||
        typeof data.expiresAt !== "number"
      ) {
        return null;
      }

      return {
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        expiresAt: data.expiresAt,
        refreshLock:
          typeof data.refreshLock === "number" ? data.refreshLock : undefined,
      };
    } catch (error) {
      console.error("[TokenManager] Failed to parse session cookie:", error);
      return null;
    }
  }

  async storeTokens(
    accessToken: string,
    refreshToken: string,
    expiresAt: number,
  ): Promise<void> {
    if (!this.writable) {
      throw new Error(
        "storeTokens may only be called from a Server Action (writable Auth).",
      );
    }

    const session = await this.getTokens();

    const data: SessionData = {
      accessToken,
      refreshToken,
      expiresAt,
      refreshLock: session?.refreshLock, // Preserve lock if exists
    };

    const cookieStore = await cookies();
    cookieStore.set(COOKIE_NAME, JSON.stringify(data), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30, // 30 days
      path: "/",
    });
  }

  async clearTokens(): Promise<void> {
    if (!this.writable) {
      throw new Error(
        "clearTokens may only be called from a Server Action (writable Auth).",
      );
    }

    const cookieStore = await cookies();
    cookieStore.delete(COOKIE_NAME);
  }

  async acquireRefreshLock(): Promise<boolean> {
    if (!this.writable) {
      return false;
    }

    const session = await this.getTokens();
    if (!session) {
      return false;
    }

    const now = Date.now();

    // Check if there's an existing lock
    if (session.refreshLock) {
      // If lock is older than REFRESH_LOCK_DURATION, consider it stale and acquire
      if (now - session.refreshLock > REFRESH_LOCK_DURATION) {
        console.log("[Auth] Stale lock detected, acquiring...");
      } else {
        // Lock is still active
        console.log("[Auth] Active lock detected, cannot acquire");
        return false;
      }
    }

    // Acquire lock by setting timestamp
    try {
      const data: SessionData = {
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
        expiresAt: session.expiresAt,
        refreshLock: now,
      };

      const cookieStore = await cookies();
      cookieStore.set(COOKIE_NAME, JSON.stringify(data), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 30,
        path: "/",
      });

      return true;
    } catch (error) {
      console.error("[Auth] Failed to acquire lock:", error);
      return false;
    }
  }

  async releaseRefreshLock(): Promise<void> {
    if (!this.writable) {
      return;
    }

    const session = await this.getTokens();
    if (!session) {
      return;
    }

    // Remove lock
    const data: SessionData = {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      expiresAt: session.expiresAt,
      // refreshLock is omitted, effectively removing it
    };

    const cookieStore = await cookies();
    cookieStore.set(COOKIE_NAME, JSON.stringify(data), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
    });
  }
}

export class Auth {
  private readonly publicClient: Client;
  private readonly authenticatedClient: Client;
  private readonly tokenManager: TokenManager;
  private readonly baseURL: string;
  private readonly writable: boolean;

  constructor(writable: boolean = true) {
    this.writable = writable;

    this.baseURL =
      process.env.NODE_ENV === "production"
        ? `https://prod-clockee-3m52.encr.app`
        : process.env.BACKEND_URL || "http://localhost:4000";

    this.tokenManager = new CookieTokenManager(writable);
    this.publicClient = new Client(this.baseURL, {});
    this.authenticatedClient = new Client(this.baseURL, {
      auth: async () => {
        await this.ensureValidToken();
        const session = await this.tokenManager.getTokens();
        return session?.accessToken;
      },
    });
  }

  static async create(): Promise<Auth> {
    return new Auth(true);
  }

  static async createReadOnly(): Promise<Auth> {
    return new Auth(false);
  }

  /**
   * Ensures we have a valid access token, refreshing if necessary
   * Uses cookie-based optimistic locking for Edge Runtime compatibility
   */
  private async ensureValidToken(): Promise<void> {
    const session = await this.tokenManager.getTokens();
    if (!session) {
      throw new Error("Not authenticated");
    }

    // Check if another request is currently refreshing
    if (session.refreshLock) {
      const lockAge = Date.now() - session.refreshLock;

      console.log("[Auth] Refresh lock detected:", {
        lockAge: Math.floor(lockAge / 1000) + "s",
        isStale: lockAge >= REFRESH_LOCK_DURATION,
      });

      // If lock is recent (< 10s), wait and retry
      if (lockAge < REFRESH_LOCK_DURATION) {
        console.log("[Auth] Active refresh in progress, waiting...");

        // Wait a bit and check again (exponential backoff)
        await this.waitForRefresh(3); // Try 3 times

        // After waiting, re-check token validity
        const updatedSession = await this.tokenManager.getTokens();
        if (updatedSession) {
          const buffer = 60000; // 60 second buffer
          const updatedExpiresIn =
            updatedSession.expiresAt * 1000 - Date.now() - buffer;
          if (updatedExpiresIn > 0) {
            console.log("[Auth] Token refreshed by another request");
            return;
          }
        }

        console.log(
          "[Auth] Token still invalid after waiting, will attempt refresh",
        );
      } else {
        console.log("[Auth] Lock is stale, will attempt to acquire");
      }
    }

    // Calculate expiration (token expires_at is in seconds, convert to ms)
    const expiresAtMs = session.expiresAt * 1000;
    const now = Date.now();
    const buffer = 60000; // 60 second buffer
    const expiresIn = expiresAtMs - now - buffer;

    console.log("[Auth] Token check:", {
      expiresAt: new Date(expiresAtMs).toISOString(),
      now: new Date(now).toISOString(),
      expiresInSeconds: Math.floor(expiresIn / 1000),
      needsRefresh: expiresIn <= 0,
    });

    // Token is still valid
    if (expiresIn > 0) {
      console.log("[Auth] Token is valid, no refresh needed");
      return;
    }

    // Ensure we have a refresh token
    if (!session.refreshToken) {
      throw new Error("No refresh token available. Please sign in again.");
    }

    // In read-only mode, throw error
    if (!this.writable) {
      throw new Error("Not authenticated - token expired in read-only mode");
    }

    // Try to acquire lock
    const acquired = await this.tokenManager.acquireRefreshLock();

    if (!acquired) {
      console.log(
        "[Auth] Could not acquire refresh lock, waiting for other request...",
      );
      await this.waitForRefresh(3);
      return;
    }

    try {
      console.log("[Auth] Lock acquired, refreshing token...");
      await this.performRefresh(session.refreshToken);
    } finally {
      await this.tokenManager.releaseRefreshLock();
      console.log("[Auth] Refresh lock released");
    }
  }

  /**
   * Wait for another request to complete the refresh
   */
  private async waitForRefresh(maxRetries: number): Promise<void> {
    for (let i = 0; i < maxRetries; i++) {
      // Exponential backoff: 200ms, 400ms, 800ms
      const delay = 200 * Math.pow(2, i);
      await new Promise((resolve) => setTimeout(resolve, delay));

      const session = await this.tokenManager.getTokens();
      if (!session?.refreshLock) {
        // Lock released, refresh complete
        return;
      }
    }
  }

  /**
   * Performs the actual token refresh
   */
  private async performRefresh(refreshToken: string): Promise<void> {
    try {
      console.log("[Auth] Calling refresh endpoint...");

      const response = await this.publicClient.authentication.RefreshToken({
        refresh_token: refreshToken,
      });

      console.log("[Auth] Token refreshed successfully, storing new tokens...");

      await this.tokenManager.storeTokens(
        response.access_token,
        response.refresh_token,
        response.expires_at,
      );

      console.log("[Auth] New tokens stored");
    } catch (error) {
      console.error("[Auth] Token refresh failed:", error);

      try {
        await this.tokenManager.clearTokens();
        console.log("[Auth] Tokens cleared after refresh failure");
      } catch (clearError) {
        console.error("[Auth] Failed to clear tokens:", clearError);
      }

      throw error;
    }
  }

  async isAuthenticated(): Promise<boolean> {
    try {
      const session = await this.tokenManager.getTokens();
      if (!session) {
        return false;
      }

      const isValid = session.expiresAt * 1000 - Date.now() - 60000 > 0;

      if (!isValid && this.writable && session.refreshToken) {
        try {
          await this.ensureValidToken();
          return true;
        } catch {
          return false;
        }
      }

      return isValid;
    } catch {
      return false;
    }
  }

  // ========== Auth Methods ==========

  async signUp(params: dto.SignUpRequest) {
    return this.publicClient.authentication.SignUp(params);
  }

  async signIn(params: dto.SignInRequest) {
    const response = await this.publicClient.authentication.SignIn(params);
    await this.tokenManager.storeTokens(
      response.access_token,
      response.refresh_token,
      response.expires_at,
    );
    return response;
  }

  async signInMagicLink(params: dto.SignInMagicLinkRequest) {
    return this.publicClient.authentication.SignInMagicLink(params);
  }

  async verifyMagicLink(token: string) {
    const response = await this.publicClient.authentication.MagicLinkVerify({
      token,
    });
    await this.tokenManager.storeTokens(
      response.access_token,
      response.refresh_token,
      response.expires_at,
    );
    return response;
  }

  async signInSocial(params: dto.SignInSocialRequest) {
    return this.publicClient.authentication.SignInSocial(params);
  }

  async signInSocialCallback(
    provider: string,
    params: dto.SignInSocialCallbackRequest,
  ) {
    const response =
      await this.publicClient.authentication.SignInSocialCallback(
        provider,
        params,
      );
    await this.tokenManager.storeTokens(
      response.access_token,
      response.refresh_token,
      response.expires_at,
    );
    return response;
  }

  async signOut() {
    const session = await this.tokenManager.getTokens();
    if (session) {
      try {
        await this.publicClient.authentication.SignOut({
          access_token: session.accessToken,
          refresh_token: session.refreshToken,
        });
      } finally {
        await this.tokenManager.clearTokens();
      }
    }
  }

  async changePassword(params: dto.ChangePasswordRequest) {
    return this.authenticatedClient.authentication.ChangePassword(params);
  }

  async forgetPassword(params: dto.ForgetPasswordRequest) {
    return this.publicClient.authentication.ForgetPassword(params);
  }

  async resetPassword(params: dto.ResetPasswordRequest) {
    return this.publicClient.authentication.ResetPassword(params);
  }

  async sendEmailVerification(params: dto.SendEmailVerificationRequest) {
    return this.publicClient.authentication.SendEmailVerification(params);
  }

  async verifyEmail(params: dto.VerifyEmailRequest) {
    return this.publicClient.authentication.VerifyEmail(params);
  }

  async enableTwoFactor(params: dto.EnableTwoFactorRequest) {
    return this.authenticatedClient.authentication.EnableTwoFactor(params);
  }

  async disableTwoFactor() {
    return this.authenticatedClient.authentication.DisableTwoFactor();
  }

  async verifyTwoFactor(params: dto.VerifyTwoFactorRequest) {
    return this.authenticatedClient.authentication.VerifyTwoFactor(params);
  }

  async generateBackupCodes() {
    return this.authenticatedClient.authentication.GenerateBackupCodes();
  }

  async getSessions() {
    return this.authenticatedClient.authentication.GetSessions();
  }

  async deleteSession(id: string) {
    return this.authenticatedClient.authentication.DeleteSession(id);
  }

  async createOrganization(params: dto.CreateOrganizationRequest) {
    return this.authenticatedClient.authentication.CreateOrganization(params);
  }

  async getOrganizations() {
    return this.authenticatedClient.authentication.GetOrganizations();
  }

  async getOrganization(id: string) {
    return this.authenticatedClient.authentication.GetOrganization(id);
  }

  async updateOrganization(id: string, params: dto.UpdateOrganizationRequest) {
    return this.authenticatedClient.authentication.UpdateOrganization(
      id,
      params,
    );
  }

  async deleteOrganization(id: string) {
    return this.authenticatedClient.authentication.DeleteOrganization(id);
  }

  async switchOrganization(params: dto.SwitchOrganizationRequest) {
    return this.authenticatedClient.authentication.SwitchOrganization(params);
  }

  async getMembers(orgId: string) {
    return this.authenticatedClient.authentication.GetMembers(orgId);
  }

  async updateMemberRole(
    orgId: string,
    memberId: string,
    params: dto.UpdateMemberRoleRequest,
  ) {
    return this.authenticatedClient.authentication.UpdateMemberRole(
      orgId,
      memberId,
      params,
    );
  }

  async deleteMember(orgId: string, memberId: string) {
    return this.authenticatedClient.authentication.DeleteMember(
      orgId,
      memberId,
    );
  }

  async createInvitation(orgId: string, params: dto.CreateInvitationRequest) {
    return this.authenticatedClient.authentication.CreateInvitation(
      orgId,
      params,
    );
  }

  async getInvitations(orgId: string) {
    return this.authenticatedClient.authentication.GetInvitations(orgId);
  }

  async acceptInvitation(orgId: string, invitationId: string) {
    return this.authenticatedClient.authentication.AcceptInvitation(
      orgId,
      invitationId,
    );
  }

  async rejectInvitation(orgId: string, invitationId: string) {
    return this.authenticatedClient.authentication.RejectInvitation(
      orgId,
      invitationId,
    );
  }

  async cancelInvitation(orgId: string, invitationId: string) {
    return this.authenticatedClient.authentication.CancelInvitation(
      orgId,
      invitationId,
    );
  }

  get agents() {
    return this.authenticatedClient.agents;
  }

  get authentication() {
    return this.authenticatedClient.authentication;
  }

  get invoicing() {
    return this.authenticatedClient.invoicing;
  }

  get messaging() {
    return this.authenticatedClient.messaging;
  }

  get notifications() {
    return this.authenticatedClient.notifications;
  }

  get payments() {
    return this.authenticatedClient.payments;
  }

  get reviews() {
    return this.authenticatedClient.reviews;
  }

  get scheduling() {
    return this.authenticatedClient.scheduling;
  }

  get subscriptions() {
    return this.authenticatedClient.subscriptions;
  }

  get usage() {
    return this.authenticatedClient.usage;
  }

  get integrations() {
    return this.authenticatedClient.integrations;
  }
}

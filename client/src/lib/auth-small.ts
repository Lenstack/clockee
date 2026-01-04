import Client, { dto } from "@/generated/client";
import { getIronSession } from "iron-session";
import { cookies } from "next/headers";

// ========== Session Configuration ==========

interface SessionData {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

const sessionOptions = {
  password: process.env.SESSION_SECRET!,
  cookieName: "app_session",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax" as const,
    maxAge: 60 * 60 * 24 * 30, // 30 days
  },
};

// Always get fresh session - never cache this
async function getSession() {
  return getIronSession<SessionData>(await cookies(), sessionOptions);
}

// ========== Token Manager ==========

interface TokenManager {
  getTokens(): Promise<SessionData | null>;
  storeTokens(
    accessToken: string,
    refreshToken: string,
    expiresAt: number,
  ): Promise<void>;
  clearTokens(): Promise<void>;
}

class IronSessionTokenManager implements TokenManager {
  constructor(private readonly writable: boolean = true) {}

  async getTokens(): Promise<SessionData | null> {
    const session = await getSession();
    if (
      typeof session.accessToken !== "string" ||
      typeof session.refreshToken !== "string" ||
      typeof session.expiresAt !== "number"
    ) {
      return null;
    }
    return {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      expiresAt: session.expiresAt,
    };
  }

  async storeTokens(
    accessToken: string,
    refreshToken: string,
    expiresAt: number,
  ): Promise<void> {
    if (!this.writable) {
      throw new Error(
        "storeTokens may only be called from a Server Action (writable Auth). " +
          "Use a server action to sign in / persist tokens.",
      );
    }
    const session = await getSession();
    session.accessToken = accessToken;
    session.refreshToken = refreshToken;
    session.expiresAt = expiresAt;
    await session.save();
  }

  async clearTokens(): Promise<void> {
    if (!this.writable) {
      throw new Error(
        "clearTokens may only be called from a Server Action (writable Auth). " +
          "Use a server action to sign out / clear tokens.",
      );
    }
    const session = await getSession();
    session.destroy();
  }
}

// ========== Global Refresh Lock ==========
// This MUST be truly global across all Auth instances to prevent duplicate refreshes
// Key is the refresh token itself - this ensures all instances wait for the same refresh
const globalRefreshLocks = new Map<string, Promise<void>>();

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

    this.tokenManager = new IronSessionTokenManager(writable);
    this.publicClient = new Client(this.baseURL, {});
    this.authenticatedClient = new Client(this.baseURL, {
      auth: async () => {
        await this.ensureValidToken();
        const session = await this.tokenManager.getTokens();
        return session?.accessToken;
      },
    });
  }

  /**
   * Creates a writable Auth instance (can modify session)
   */
  static async create(): Promise<Auth> {
    return new Auth(true);
  }

  /**
   * Creates a read-only Auth instance (cannot modify session)
   */
  static async createReadOnly(): Promise<Auth> {
    return new Auth(false);
  }

  /**
   * Ensures we have a valid access token, refreshing if necessary
   * Uses GLOBAL lock with refresh token as key to prevent duplicate refreshes
   */
  private async ensureValidToken(): Promise<void> {
    const session = await this.tokenManager.getTokens();
    if (!session) {
      throw new Error("Not authenticated");
    }

    // Add 60 second buffer to prevent edge cases
    const expiresIn = session.expiresAt * 1000 - Date.now() - 60000;

    // Token is still valid
    if (expiresIn > 0) {
      return;
    }

    // Ensure we have a refresh token before attempting refresh
    if (!session.refreshToken) {
      throw new Error("No refresh token available. Please sign in again.");
    }

    // In read-only mode, throw error but don't try to refresh
    if (!this.writable) {
      throw new Error("Not authenticated - token expired in read-only mode");
    }

    // Use the refresh token itself as the lock key
    // This ensures ALL Auth instances wait for the same refresh operation
    const lockKey = session.refreshToken;

    // Check if a refresh is already in progress for THIS specific refresh token
    const existingLock = globalRefreshLocks.get(lockKey);
    if (existingLock) {
      console.log("[Auth] Refresh already in progress, waiting...");
      await existingLock;
      console.log("[Auth] Refresh completed by another request");
      return;
    }

    // Create new refresh promise
    console.log("[Auth] Starting token refresh...");
    const refreshPromise = this.performRefresh(session.refreshToken);

    // Store it globally with the refresh token as key
    globalRefreshLocks.set(lockKey, refreshPromise);

    try {
      await refreshPromise;
    } finally {
      // Clean up the lock after refresh completes (success or failure)
      globalRefreshLocks.delete(lockKey);
      console.log("[Auth] Refresh lock released");
    }
  }

  /**
   * Performs the actual token refresh
   * This should only be called once per refresh token due to the global lock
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

      // Clear tokens on refresh failure
      try {
        await this.tokenManager.clearTokens();
        console.log("[Auth] Tokens cleared after refresh failure");
      } catch (clearError) {
        console.error("[Auth] Failed to clear tokens:", clearError);
      }
    }
  }

  /**
   * Check if user is authenticated with a valid token
   */
  async isAuthenticated(): Promise<boolean> {
    try {
      const session = await this.tokenManager.getTokens();
      if (!session) {
        return false;
      }

      // Check if token is expired (with 60 second buffer)
      const isValid = session.expiresAt * 1000 - Date.now() - 60000 > 0;

      // If token is expired and we're in writable mode, try to refresh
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

  // ========== Auth Method Proxies ==========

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

  // Password Management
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

  // 2FA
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

  // Sessions
  async getSessions() {
    return this.authenticatedClient.authentication.GetSessions();
  }

  async deleteSession(id: string) {
    return this.authenticatedClient.authentication.DeleteSession(id);
  }

  // Organizations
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

  // Members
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

  // Invitations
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

  // Service Accessors (automatically authenticated)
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

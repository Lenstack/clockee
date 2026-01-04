import Client, { dto } from "@/generated/client";
import { cookies } from "next/headers";

// ========== Types ==========
interface SessionData {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // Unix timestamp in seconds
}

interface TokenManager {
  getTokens(): Promise<SessionData | null>;
  storeTokens(
    accessToken: string,
    refreshToken: string,
    expiresAt: number,
  ): Promise<void>;
  clearTokens(): Promise<void>;
}

// ========== Constants ==========
const COOKIE_NAME = process.env.COOKIE_NAME || "app_session";
const TOKEN_REFRESH_BUFFER_MS = 300_000; // 5 minutes (50% of 10min token life)
const COOKIE_MAX_AGE_SECONDS = 2_592_000; // 30 days

// ========== Encryption Utilities (Edge-Compatible) ==========
class CookieEncryption {
  private static async getKey(): Promise<CryptoKey> {
    const secret = process.env.SESSION_SECRET;
    if (!secret) {
      throw new Error("SESSION_SECRET environment variable is required");
    }
    const encoder = new TextEncoder();
    const keyMaterial = encoder.encode(secret.padEnd(32).slice(0, 32));
    return crypto.subtle.importKey(
      "raw",
      keyMaterial,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
  }

  static async encrypt(data: SessionData): Promise<string> {
    try {
      const key = await this.getKey();
      const encoder = new TextEncoder();
      const dataStr = JSON.stringify(data);
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const encrypted = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        key,
        encoder.encode(dataStr),
      );
      const combined = new Uint8Array(iv.length + encrypted.byteLength);
      combined.set(iv, 0);
      combined.set(new Uint8Array(encrypted), iv.length);
      return btoa(String.fromCharCode(...combined));
    } catch (error) {
      console.error("[CookieEncryption] Encryption failed:", error);
      throw new Error("Failed to encrypt session data");
    }
  }

  static async decrypt(encryptedData: string): Promise<SessionData> {
    try {
      const key = await this.getKey();
      const combined = Uint8Array.from(atob(encryptedData), (c) =>
        c.charCodeAt(0),
      );
      const iv = combined.slice(0, 12);
      const encrypted = combined.slice(12);
      const decrypted = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv },
        key,
        encrypted,
      );
      const decoder = new TextDecoder();
      const dataStr = decoder.decode(decrypted);
      const data = JSON.parse(dataStr);
      if (
        typeof data.accessToken !== "string" ||
        typeof data.refreshToken !== "string" ||
        typeof data.expiresAt !== "number"
      ) {
        throw new Error("Invalid session data structure");
      }
      return data;
    } catch (error) {
      console.error("[CookieEncryption] Decryption failed:", error);
      throw new Error("Failed to decrypt session data");
    }
  }
}

// ========== Token Manager Implementation ==========
class SecureCookieTokenManager implements TokenManager {
  private session: SessionData | null | undefined = undefined; // undefined = not loaded

  constructor(private readonly writable: boolean = true) {}

  async getTokens(): Promise<SessionData | null> {
    if (this.session !== undefined) {
      return this.session ?? null;
    }

    try {
      const cookieStore = await cookies();
      const sessionCookie = cookieStore.get(COOKIE_NAME);
      if (!sessionCookie?.value) {
        this.session = null;
        return null;
      }
      this.session = await CookieEncryption.decrypt(sessionCookie.value);
      return this.session;
    } catch (error) {
      console.error("[TokenManager] Failed to retrieve tokens:", error);
      this.session = null;
      return null;
    }
  }

  async storeTokens(
    accessToken: string,
    refreshToken: string,
    expiresAt: number,
  ): Promise<void> {
    this.assertWritable("storeTokens");
    const data: SessionData = { accessToken, refreshToken, expiresAt };
    this.session = data;
    try {
      const encrypted = await CookieEncryption.encrypt(data);
      const cookieStore = await cookies();
      cookieStore.set(COOKIE_NAME, encrypted, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: COOKIE_MAX_AGE_SECONDS,
        path: "/",
      });
    } catch (error) {
      console.error("[TokenManager] Failed to store tokens:", error);
      throw new Error("Failed to store authentication tokens");
    }
  }

  async clearTokens(): Promise<void> {
    this.assertWritable("clearTokens");
    this.session = null;
    try {
      const cookieStore = await cookies();
      cookieStore.delete(COOKIE_NAME);
    } catch (error) {
      console.error("[TokenManager] Failed to clear tokens:", error);
    }
  }

  private assertWritable(operation: string): void {
    if (!this.writable) {
      throw new Error(
        `${operation} may only be called from a Server Action. ` +
          "Use a server action to modify authentication state.",
      );
    }
  }
}

// ========== Auth Class ==========
export class Auth {
  private readonly publicClient: Client;
  private readonly authenticatedClient: Client;
  private readonly tokenManager: TokenManager;
  private readonly baseURL: string;
  private readonly writable: boolean;
  private refreshing: Promise<void> | null = null;

  private constructor(writable: boolean) {
    this.writable = writable;
    this.baseURL = this.getBaseURL();
    this.tokenManager = new SecureCookieTokenManager(writable);
    this.publicClient = new Client(this.baseURL, {});
    this.authenticatedClient = new Client(this.baseURL, {
      auth: async () => this.getAuthToken(),
    });
  }

  // ========== Factory Methods ==========
  static async create(): Promise<Auth> {
    return new Auth(true);
  }

  static async createReadOnly(): Promise<Auth> {
    return new Auth(false);
  }

  // ========== Private Helpers ==========
  private getBaseURL(): string {
    return process.env.NODE_ENV === "production"
      ? "https://prod-clockee-3m52.encr.app"
      : process.env.BACKEND_URL || "http://localhost:4000";
  }

  private async getAuthToken(): Promise<string | undefined> {
    await this.ensureValidToken();
    const session = await this.tokenManager.getTokens();
    return session?.accessToken;
  }

  private async performRefresh(refreshToken: string): Promise<void> {
    console.log("[Auth] Calling refresh endpoint...");
    try {
      const response = await this.publicClient.authentication.RefreshToken({
        refresh_token: refreshToken,
      });

      // Validate the response
      const now = Math.floor(Date.now() / 1000);
      if (response.expires_at <= now) {
        throw new Error("Received expired access token from server");
      }

      console.log("[Auth] Token refreshed successfully", {
        expiresAt: response.expires_at,
        currentTime: now,
        timeUntilExpiry: response.expires_at - now,
      });

      await this.tokenManager.storeTokens(
        response.access_token,
        response.refresh_token,
        response.expires_at,
      );
    } catch (error: any) {
      // If refresh token is invalid/expired, clear session
      if (error?.status === 401 || error?.status === 403) {
        console.error("[Auth] Refresh token expired or invalid");
        await this.tokenManager.clearTokens();
        throw new Error("Session expired. Please sign in again.");
      }
      console.error("[Auth] Token refresh failed:", error);
      throw error;
    }
  }

  private async ensureValidToken(): Promise<void> {
    let session = await this.tokenManager.getTokens();

    if (!session) {
      console.log("[Auth] Not authenticated");
      return;
    }

    if (!session.refreshToken) {
      throw new Error("No refresh token available. Please sign in again.");
    }

    // Convert stored seconds to milliseconds for comparison
    const expiresAtMs = session.expiresAt * 1000;
    const timeLeftMs = expiresAtMs - Date.now();

    // Read-only mode: no refresh allowed
    if (!this.writable && timeLeftMs <= TOKEN_REFRESH_BUFFER_MS) {
      throw new Error("Authentication expired in read-only mode");
    }

    // Token really expired → must refresh successfully
    if (timeLeftMs <= 0) {
      console.log("[Auth] Token expired, forcing refresh");
      if (!this.refreshing) {
        this.refreshing = this.performRefresh(session.refreshToken).finally(
          () => {
            this.refreshing = null;
          },
        );
      }
      await this.refreshing;
      // Reload session after forced refresh
      session = await this.tokenManager.getTokens();
      if (!session || session.expiresAt * 1000 <= Date.now()) {
        throw new Error("Failed to refresh expired token");
      }
      return;
    }

    // Token still valid but near expiry → proactive refresh (best effort)
    if (timeLeftMs <= TOKEN_REFRESH_BUFFER_MS) {
      console.log(
        `[Auth] Token near expiry (${Math.floor(timeLeftMs / 1000)}s remaining), attempting proactive refresh`,
      );
      if (!this.refreshing) {
        this.refreshing = (async () => {
          try {
            await this.performRefresh(session.refreshToken);
          } catch (error) {
            console.error(
              "[Auth] Proactive refresh failed, continuing with current valid token:",
              error,
            );
            // Ignore error — current token is still valid
          }
        })().finally(() => {
          this.refreshing = null;
        });
      }
      await this.refreshing;
      return;
    }

    // Token fully valid
    console.log(
      `[Auth] Token is valid (${Math.floor(timeLeftMs / 1000)}s remaining), no refresh needed`,
    );
  }

  // ========== Public API ==========
  async isAuthenticated(): Promise<boolean> {
    try {
      const session = await this.tokenManager.getTokens();
      if (!session) return false;

      // Convert stored seconds to milliseconds
      const timeLeftMs = session.expiresAt * 1000 - Date.now();
      if (timeLeftMs > 0) return true;

      if (this.writable && session.refreshToken) {
        try {
          await this.ensureValidToken();
          return true;
        } catch {
          return false;
        }
      }
      return false;
    } catch {
      return false;
    }
  }

  // ========== Authentication Methods ==========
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
    try {
      if (session) {
        await this.publicClient.authentication.SignOut({
          access_token: session.accessToken,
          refresh_token: session.refreshToken,
        });
      }
    } catch (error) {
      console.error("[Auth] Backend signOut failed:", error);
    } finally {
      await this.tokenManager.clearTokens();
    }
  }

  // ========== Password Management ==========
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

  // ========== Two-Factor Authentication ==========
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

  // ========== Session Management ==========
  async getSessions() {
    return this.authenticatedClient.authentication.GetSessions();
  }

  async deleteSession(id: string) {
    return this.authenticatedClient.authentication.DeleteSession(id);
  }

  // ========== Organization Management ==========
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

  // ========== Member Management ==========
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

  // ========== Invitation Management ==========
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

  // ========== Service Accessors ==========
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

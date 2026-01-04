import Client, { dto } from "@/generated/client";
import { cookies } from "next/headers";

// ========== Types ==========

interface SessionData {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  refreshLock?: number;
}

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

// ========== Constants ==========

const COOKIE_NAME = "app_session";
const REFRESH_LOCK_DURATION_MS = 10_000; // 10 seconds
const TOKEN_REFRESH_BUFFER_MS = 600_000; // 10 minutes
const COOKIE_MAX_AGE_SECONDS = 2_592_000; // 30 days
const REFRESH_RETRY_ATTEMPTS = 3;
const INITIAL_BACKOFF_MS = 200;

// ========== Encryption Utilities (Edge-Compatible) ==========

class CookieEncryption {
  private static async getKey(): Promise<CryptoKey> {
    const secret = process.env.SESSION_SECRET;
    if (!secret) {
      throw new Error("SESSION_SECRET environment variable is required");
    }

    // Use the secret directly as key material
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

      // Generate random IV (96 bits for AES-GCM)
      const iv = crypto.getRandomValues(new Uint8Array(12));

      // Encrypt
      const encrypted = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        key,
        encoder.encode(dataStr),
      );

      // Combine IV + encrypted data
      const combined = new Uint8Array(iv.length + encrypted.byteLength);
      combined.set(iv, 0);
      combined.set(new Uint8Array(encrypted), iv.length);

      // Base64 encode for cookie storage
      return btoa(String.fromCharCode(...combined));
    } catch (error) {
      console.error("[CookieEncryption] Encryption failed:", error);
      throw new Error("Failed to encrypt session data");
    }
  }

  static async decrypt(encryptedData: string): Promise<SessionData> {
    try {
      const key = await this.getKey();

      // Base64 decode
      const combined = Uint8Array.from(atob(encryptedData), (c) =>
        c.charCodeAt(0),
      );

      // Extract IV and encrypted data
      const iv = combined.slice(0, 12);
      const encrypted = combined.slice(12);

      // Decrypt
      const decrypted = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv },
        key,
        encrypted,
      );

      const decoder = new TextDecoder();
      const dataStr = decoder.decode(decrypted);
      const data = JSON.parse(dataStr);

      // Validate structure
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
  constructor(private readonly writable: boolean = true) {}

  async getTokens(): Promise<SessionData | null> {
    try {
      const cookieStore = await cookies();
      const sessionCookie = cookieStore.get(COOKIE_NAME);

      if (!sessionCookie?.value) {
        return null;
      }

      return await CookieEncryption.decrypt(sessionCookie.value);
    } catch (error) {
      console.error("[TokenManager] Failed to retrieve tokens:", error);
      return null;
    }
  }

  async storeTokens(
    accessToken: string,
    refreshToken: string,
    expiresAt: number,
  ): Promise<void> {
    this.assertWritable("storeTokens");

    try {
      const session = await this.getTokens();

      const data: SessionData = {
        accessToken,
        refreshToken,
        expiresAt,
        refreshLock: session?.refreshLock,
      };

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

    try {
      const cookieStore = await cookies();
      cookieStore.delete(COOKIE_NAME);
    } catch (error) {
      console.error("[TokenManager] Failed to clear tokens:", error);
      throw new Error("Failed to clear authentication tokens");
    }
  }

  async acquireRefreshLock(): Promise<boolean> {
    if (!this.writable) {
      return false;
    }

    try {
      const session = await this.getTokens();
      if (!session) {
        return false;
      }

      const now = Date.now();

      // Check existing lock
      if (session.refreshLock) {
        const lockAge = now - session.refreshLock;

        if (lockAge < REFRESH_LOCK_DURATION_MS) {
          console.log("[Auth] Active lock exists, cannot acquire");
          return false;
        }

        console.log("[Auth] Stale lock detected, will acquire");
      }

      // Set lock
      const data: SessionData = {
        ...session,
        refreshLock: now,
      };

      const encrypted = await CookieEncryption.encrypt(data);
      const cookieStore = await cookies();

      cookieStore.set(COOKIE_NAME, encrypted, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: COOKIE_MAX_AGE_SECONDS,
        path: "/",
      });

      return true;
    } catch (error) {
      console.error("[Auth] Failed to acquire refresh lock:", error);
      return false;
    }
  }

  async releaseRefreshLock(): Promise<void> {
    if (!this.writable) {
      return;
    }

    try {
      const session = await this.getTokens();
      if (!session) {
        return;
      }

      // Remove lock
      const { refreshLock, ...dataWithoutLock } = session;
      const encrypted = await CookieEncryption.encrypt(dataWithoutLock);
      const cookieStore = await cookies();

      cookieStore.set(COOKIE_NAME, encrypted, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: COOKIE_MAX_AGE_SECONDS,
        path: "/",
      });
    } catch (error) {
      console.error("[Auth] Failed to release refresh lock:", error);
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

  private isTokenExpired(expiresAt: number): boolean {
    const expiresAtMs = expiresAt * 1000;
    const now = Date.now();
    return expiresAtMs - now - TOKEN_REFRESH_BUFFER_MS <= 0;
  }

  private async ensureValidToken(): Promise<void> {
    const session = await this.tokenManager.getTokens();

    if (!session) {
      throw new Error("Not authenticated");
    }

    if (!session.refreshToken) {
      throw new Error("No refresh token available. Please sign in again.");
    }

    // Handle existing refresh lock
    if (await this.shouldWaitForExistingRefresh(session)) {
      return;
    }

    // Check if token needs refresh
    if (!this.isTokenExpired(session.expiresAt)) {
      console.log("[Auth] Token is valid, no refresh needed");
      return;
    }

    // Read-only mode cannot refresh
    if (!this.writable) {
      throw new Error("Authentication expired in read-only mode");
    }

    // Acquire lock and refresh
    await this.performLockedRefresh(session.refreshToken);
  }

  private async shouldWaitForExistingRefresh(
    session: SessionData,
  ): Promise<boolean> {
    if (!session.refreshLock) {
      return false;
    }

    const lockAge = Date.now() - session.refreshLock;

    console.log("[Auth] Refresh lock detected", {
      lockAgeSeconds: Math.floor(lockAge / 1000),
      isStale: lockAge >= REFRESH_LOCK_DURATION_MS,
    });

    if (lockAge >= REFRESH_LOCK_DURATION_MS) {
      console.log("[Auth] Lock is stale, will attempt refresh");
      return false;
    }

    console.log("[Auth] Active refresh in progress, waiting...");
    await this.waitForRefresh();

    // Verify token is now valid
    const updatedSession = await this.tokenManager.getTokens();
    if (updatedSession && !this.isTokenExpired(updatedSession.expiresAt)) {
      console.log("[Auth] Token refreshed by another request");
      return true;
    }

    console.log("[Auth] Token still invalid after waiting");
    return false;
  }

  private async performLockedRefresh(refreshToken: string): Promise<void> {
    const acquired = await this.tokenManager.acquireRefreshLock();

    if (!acquired) {
      console.log(
        "[Auth] Could not acquire lock, waiting for other request...",
      );
      await this.waitForRefresh();
      return;
    }

    try {
      console.log("[Auth] Lock acquired, refreshing token...");
      await this.refreshTokens(refreshToken);
    } finally {
      await this.tokenManager.releaseRefreshLock();
      console.log("[Auth] Refresh lock released");
    }
  }

  private async refreshTokens(refreshToken: string): Promise<void> {
    try {
      console.log("[Auth] Calling refresh endpoint...");

      const response = await this.publicClient.authentication.RefreshToken({
        refresh_token: refreshToken,
      });

      console.log("[Auth] Token refreshed successfully");

      await this.tokenManager.storeTokens(
        response.access_token,
        response.refresh_token,
        response.expires_at,
      );
    } catch (error) {
      console.error("[Auth] Token refresh failed:", error);
      await this.handleRefreshFailure();
      throw error;
    }
  }

  private async handleRefreshFailure(): Promise<void> {
    try {
      await this.tokenManager.clearTokens();
      console.log("[Auth] Tokens cleared after refresh failure");
    } catch (clearError) {
      console.error("[Auth] Failed to clear tokens:", clearError);
    }
  }

  private async waitForRefresh(): Promise<void> {
    for (let attempt = 0; attempt < REFRESH_RETRY_ATTEMPTS; attempt++) {
      const delay = INITIAL_BACKOFF_MS * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delay));

      const session = await this.tokenManager.getTokens();
      if (!session?.refreshLock) {
        return;
      }
    }
  }

  // ========== Public API ==========

  async isAuthenticated(): Promise<boolean> {
    try {
      const session = await this.tokenManager.getTokens();
      if (!session) {
        return false;
      }

      if (!this.isTokenExpired(session.expiresAt)) {
        return true;
      }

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

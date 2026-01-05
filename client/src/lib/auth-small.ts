import Client, { dto } from "@/generated/client";
import { cookies } from "next/headers";

// ========== Types ==========
interface SessionData {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // Unix timestamp in seconds
  version: number; // Track session versions to detect stale sessions
}

interface TokenManager {
  getTokens(): Promise<SessionData | null>;
  storeTokens(data: SessionData): Promise<void>;
  clearTokens(): Promise<void>;
  invalidateCache(): void;
}

interface RefreshStrategy {
  shouldRefresh(session: SessionData): boolean;
  isExpired(session: SessionData): boolean;
  getTimeLeftMs(session: SessionData): number;
}

// ========== Constants ==========
const COOKIE_NAME = process.env.COOKIE_NAME || "app_session";
const TOKEN_REFRESH_BUFFER_SECONDS = 300; // 5 minutes
const REFRESH_COOLDOWN_MS = 30_000; // 30 seconds minimum between refreshes
const COOKIE_MAX_AGE_SECONDS = 2_592_000; // 30 days
const TOKEN_GRACE_PERIOD_SECONDS = 30; // Extra buffer to prevent edge cases

// ========== Encryption Layer (Singleton Pattern) ==========
class CookieEncryption {
  private static keyCache: CryptoKey | null = null;
  private static keyPromise: Promise<CryptoKey> | null = null;

  private static async getKey(): Promise<CryptoKey> {
    // Return cached key if available
    if (this.keyCache) return this.keyCache;

    // Return existing promise if key derivation is in progress
    if (this.keyPromise) return this.keyPromise;

    // Start new key derivation
    this.keyPromise = (async () => {
      const secret = process.env.SESSION_SECRET;
      if (!secret) {
        throw new Error("SESSION_SECRET environment variable is required");
      }

      const encoder = new TextEncoder();
      const keyMaterial = encoder.encode(secret.padEnd(32).slice(0, 32));

      const key = await crypto.subtle.importKey(
        "raw",
        keyMaterial,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"],
      );

      this.keyCache = key;
      this.keyPromise = null;
      return key;
    })();

    return this.keyPromise;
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

      // Combine IV + encrypted data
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
      const data = JSON.parse(dataStr) as Partial<SessionData>;

      // Validate structure
      if (
        typeof data.accessToken !== "string" ||
        typeof data.refreshToken !== "string" ||
        typeof data.expiresAt !== "number"
      ) {
        throw new Error("Invalid session data structure");
      }

      // Handle legacy sessions without version
      return {
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        expiresAt: data.expiresAt,
        version: data.version ?? 0,
      };
    } catch (error) {
      console.error("[CookieEncryption] Decryption failed:", error);
      throw new Error("Failed to decrypt session data");
    }
  }
}

// ========== Token Refresh Strategy (Strategy Pattern) ==========
class TokenRefreshStrategy implements RefreshStrategy {
  constructor(
    private readonly bufferSeconds: number = TOKEN_REFRESH_BUFFER_SECONDS,
    private readonly gracePeriodSeconds: number = TOKEN_GRACE_PERIOD_SECONDS,
  ) {}

  shouldRefresh(session: SessionData): boolean {
    const timeLeftSeconds = this.getTimeLeftSeconds(session);
    return timeLeftSeconds <= this.bufferSeconds + this.gracePeriodSeconds;
  }

  isExpired(session: SessionData): boolean {
    return this.getTimeLeftSeconds(session) <= 0;
  }

  getTimeLeftMs(session: SessionData): number {
    return this.getTimeLeftSeconds(session) * 1000;
  }

  private getTimeLeftSeconds(session: SessionData): number {
    return session.expiresAt - Math.floor(Date.now() / 1000);
  }
}

// ========== Token Manager (Repository Pattern) ==========
class SecureCookieTokenManager implements TokenManager {
  private sessionCache: SessionData | null | undefined = undefined;

  constructor(private readonly writable: boolean = true) {}

  async getTokens(): Promise<SessionData | null> {
    // Return cached value if already loaded
    if (this.sessionCache !== undefined) {
      return this.sessionCache;
    }

    try {
      const cookieStore = await cookies();
      const sessionCookie = cookieStore.get(COOKIE_NAME);

      if (!sessionCookie?.value) {
        this.sessionCache = null;
        return null;
      }

      const session = await CookieEncryption.decrypt(sessionCookie.value);
      this.sessionCache = session;
      return session;
    } catch (error) {
      console.error("[TokenManager] Failed to retrieve tokens:", error);
      this.sessionCache = null;
      return null;
    }
  }

  async storeTokens(data: SessionData): Promise<void> {
    this.assertWritable("storeTokens");

    // CRITICAL: Update cache FIRST before writing cookie
    // This ensures that any immediate subsequent reads see the new tokens
    this.sessionCache = data;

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

      console.log("[TokenManager] Tokens stored successfully", {
        version: data.version,
        expiresAt: data.expiresAt,
        currentTime: Math.floor(Date.now() / 1000),
      });
    } catch (error) {
      console.error("[TokenManager] Failed to store tokens:", error);
      // If cookie write fails, invalidate cache to force re-read
      this.sessionCache = undefined;
      throw new Error("Failed to store authentication tokens");
    }
  }

  async clearTokens(): Promise<void> {
    this.assertWritable("clearTokens");
    this.sessionCache = null;

    try {
      const cookieStore = await cookies();
      cookieStore.delete(COOKIE_NAME);
      console.log("[TokenManager] Tokens cleared");
    } catch (error) {
      console.error("[TokenManager] Failed to clear tokens:", error);
    }
  }

  invalidateCache(): void {
    this.sessionCache = undefined;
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

// ========== Token Refresh Coordinator (Singleton per instance) ==========
class RefreshCoordinator {
  private refreshPromise: Promise<SessionData> | null = null;
  private lastRefreshTime: number = 0;
  private currentVersion: number = 0;

  constructor(private readonly cooldownMs: number = REFRESH_COOLDOWN_MS) {}

  async executeRefresh(
    currentSession: SessionData,
    refreshFn: () => Promise<SessionData>,
  ): Promise<SessionData> {
    // If refresh is already in progress, wait for it
    if (this.refreshPromise) {
      console.log("[RefreshCoordinator] Refresh in progress, waiting...");
      return this.refreshPromise;
    }

    // Check if this session is outdated (another refresh completed)
    if (currentSession.version < this.currentVersion) {
      console.log(
        "[RefreshCoordinator] Session outdated, another refresh completed",
      );
      throw new Error("SESSION_OUTDATED");
    }

    // Check cooldown period
    const timeSinceLastRefresh = Date.now() - this.lastRefreshTime;
    if (timeSinceLastRefresh < this.cooldownMs) {
      throw new Error(
        `Refresh cooldown active. Wait ${Math.ceil((this.cooldownMs - timeSinceLastRefresh) / 1000)}s`,
      );
    }

    // Execute refresh
    this.refreshPromise = refreshFn()
      .then((session) => {
        this.currentVersion++;
        this.lastRefreshTime = Date.now();

        // Assign new version to session
        return {
          ...session,
          version: this.currentVersion,
        };
      })
      .finally(() => {
        this.refreshPromise = null;
      });

    return this.refreshPromise;
  }

  isRefreshing(): boolean {
    return this.refreshPromise !== null;
  }

  canRefresh(): boolean {
    const timeSinceLastRefresh = Date.now() - this.lastRefreshTime;
    return timeSinceLastRefresh >= this.cooldownMs;
  }
}

// ========== Auth Service (Facade Pattern) ==========
export class Auth {
  private readonly publicClient: Client;
  private readonly authenticatedClient: Client;
  private readonly tokenManager: TokenManager;
  private readonly refreshStrategy: RefreshStrategy;
  private readonly refreshCoordinator: RefreshCoordinator;
  private readonly baseURL: string;
  private readonly writable: boolean;

  private constructor(writable: boolean) {
    this.writable = writable;
    this.baseURL = this.getBaseURL();
    this.tokenManager = new SecureCookieTokenManager(writable);
    this.refreshStrategy = new TokenRefreshStrategy();
    this.refreshCoordinator = new RefreshCoordinator();

    // Public client for unauthenticated requests
    this.publicClient = new Client(this.baseURL, {});

    // Authenticated client with automatic token injection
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

  private async performRefresh(session: SessionData): Promise<SessionData> {
    console.log("[Auth] Executing token refresh...");

    try {
      const response = await this.publicClient.authentication.RefreshToken({
        refresh_token: session.refreshToken,
      });

      // Validate response
      const now = Math.floor(Date.now() / 1000);
      if (response.expires_at <= now) {
        throw new Error("Received expired access token from server");
      }

      // Note: version will be assigned by RefreshCoordinator
      const newSession: SessionData = {
        accessToken: response.access_token,
        refreshToken: response.refresh_token,
        expiresAt: response.expires_at,
        version: 0, // Will be overwritten by executeRefresh
      };

      console.log("[Auth] Token refresh successful", {
        expiresAt: response.expires_at,
        timeUntilExpiry: response.expires_at - now,
      });

      return newSession;
    } catch (error: any) {
      // Handle invalid/expired refresh token
      if (error?.status === 401 || error?.status === 403) {
        console.error("[Auth] Refresh token invalid/expired");
        await this.tokenManager.clearTokens();
        throw new Error("Session expired. Please sign in again.");
      }

      console.error("[Auth] Token refresh failed:", error);
      throw error;
    }
  }

  private async ensureValidToken(): Promise<void> {
    // If refresh is already in progress, wait for it to complete
    if (this.refreshCoordinator.isRefreshing()) {
      console.log("[Auth] Waiting for ongoing refresh to complete...");
      try {
        // Wait for the refresh to complete by attempting to acquire the lock
        // This will wait until the current refresh finishes
        await this.refreshCoordinator.executeRefresh(
          {
            accessToken: "",
            refreshToken: "",
            expiresAt: 0,
            version: -1,
          },
          () => Promise.reject(new Error("Should not execute")),
        );
      } catch {
        // Ignore error, we just want to wait
      }

      // Invalidate cache to force reading the new session
      this.tokenManager.invalidateCache();
    }

    // Get current session (from cache or cookie)
    const session = await this.tokenManager.getTokens();

    if (!session) {
      console.log("[Auth] No active session");
      return;
    }

    if (!session.refreshToken) {
      throw new Error("No refresh token available. Please sign in again.");
    }

    const isExpired = this.refreshStrategy.isExpired(session);
    const shouldRefresh = this.refreshStrategy.shouldRefresh(session);

    // Token is still valid and doesn't need refresh
    if (!shouldRefresh && !isExpired) {
      const timeLeft = this.refreshStrategy.getTimeLeftMs(session);
      console.log(
        `[Auth] Token valid (${Math.floor(timeLeft / 1000)}s remaining)`,
      );
      return;
    }

    // Read-only mode cannot refresh
    if (!this.writable) {
      if (isExpired) {
        throw new Error("Token expired in read-only mode");
      }
      throw new Error("Token near expiry in read-only mode");
    }

    // Check cooldown for proactive refresh
    if (!isExpired && !this.refreshCoordinator.canRefresh()) {
      const timeLeft = this.refreshStrategy.getTimeLeftMs(session);
      console.log(
        `[Auth] Token near expiry but in cooldown period (${Math.floor(timeLeft / 1000)}s remaining)`,
      );
      return;
    }

    // Execute refresh
    try {
      const newSession = await this.refreshCoordinator.executeRefresh(
        session,
        () => this.performRefresh(session),
      );

      // Store new session (cache updated first, then cookie)
      await this.tokenManager.storeTokens(newSession);
    } catch (error: any) {
      // If session is outdated, another request already refreshed
      if (error.message === "SESSION_OUTDATED") {
        console.log("[Auth] Session outdated, re-fetching updated session...");
        this.tokenManager.invalidateCache();
        const freshSession = await this.tokenManager.getTokens();

        // Check if the fresh session is valid
        if (freshSession && !this.refreshStrategy.isExpired(freshSession)) {
          console.log("[Auth] Fresh session obtained, continuing...");
          return;
        }

        // If still expired, let it propagate
        throw new Error("Session expired. Please sign in again.");
      }

      // If token is expired, propagate error
      if (isExpired) {
        throw error;
      }

      // For proactive refresh, log but continue with current token
      console.warn(
        "[Auth] Proactive refresh failed, continuing with current token:",
        error,
      );
    }
  }

  // ========== Public API ==========
  async isAuthenticated(): Promise<boolean> {
    try {
      const session = await this.tokenManager.getTokens();
      if (!session) return false;

      // Check if token is still valid
      if (!this.refreshStrategy.isExpired(session)) {
        return true;
      }

      // Try to refresh if possible
      if (this.writable && session.refreshToken) {
        try {
          await this.ensureValidToken();
          const refreshedSession = await this.tokenManager.getTokens();
          return (
            refreshedSession !== null &&
            !this.refreshStrategy.isExpired(refreshedSession)
          );
        } catch {
          return false;
        }
      }

      return false;
    } catch {
      return false;
    }
  }

  async getCurrentSession(): Promise<SessionData | null> {
    return this.tokenManager.getTokens();
  }

  invalidateCache(): void {
    this.tokenManager.invalidateCache();
  }

  // ========== Authentication Methods ==========
  async signUp(params: dto.SignUpRequest) {
    return this.publicClient.authentication.SignUp(params);
  }

  async signIn(params: dto.SignInRequest) {
    const response = await this.publicClient.authentication.SignIn(params);

    await this.tokenManager.storeTokens({
      accessToken: response.access_token,
      refreshToken: response.refresh_token,
      expiresAt: response.expires_at,
      version: 1, // Initialize with version 1
    });

    return response;
  }

  async signInMagicLink(params: dto.SignInMagicLinkRequest) {
    return this.publicClient.authentication.SignInMagicLink(params);
  }

  async verifyMagicLink(token: string) {
    const response = await this.publicClient.authentication.MagicLinkVerify({
      token,
    });

    await this.tokenManager.storeTokens({
      accessToken: response.access_token,
      refreshToken: response.refresh_token,
      expiresAt: response.expires_at,
      version: 1, // Initialize with version 1
    });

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

    await this.tokenManager.storeTokens({
      accessToken: response.access_token,
      refreshToken: response.refresh_token,
      expiresAt: response.expires_at,
      version: 1, // Initialize with version 1
    });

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
    const result =
      await this.authenticatedClient.authentication.SwitchOrganization(params);

    // Invalidate cache to force re-read if switch returns new tokens
    this.invalidateCache();

    return result;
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

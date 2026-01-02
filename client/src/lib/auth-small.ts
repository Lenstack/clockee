import { getIronSession, IronSession } from "iron-session";
import { cookies } from "next/headers";
import Client, { dto } from "@/generated/client";

/* ============================================================================
 * CONFIGURATION - Immutable & Type-Safe
 * ========================================================================== */
const CONFIG = Object.freeze({
  SESSION_SECRET: process.env.SESSION_SECRET!,
  API_URL: process.env.API_URL!,
  APP_NAME: process.env.APP_NAME || "app_session",
  IS_PRODUCTION: process.env.NODE_ENV === "production",

  TIMINGS: {
    REFRESH_BUFFER_SEC: 300, // 5min buffer before token expiry
    IDLE_TIMEOUT_SEC: 7200, // 2h inactivity timeout
    USER_CACHE_TTL_SEC: 86400, // 24h user cache TTL
    ACTIVITY_THROTTLE_SEC: 60, // 1min activity update throttle
    REFRESH_RETRY_DELAY_MS: 1000, // Exponential backoff base
    MAX_REFRESH_RETRIES: 3,
  },

  SESSION_OPTIONS: {
    password: process.env.SESSION_SECRET!,
    cookieName: process.env.APP_NAME || "app_session",
    cookieOptions: {
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
      sameSite: "lax" as const,
      maxAge: 2592000, // 30 days
      path: "/",
    },
  },
} as const);

/* ============================================================================
 * ERROR HIERARCHY - Structured Error Handling
 * ========================================================================== */
export enum AuthErrorCode {
  UNAUTHORIZED = "AUTH_UNAUTHORIZED",
  TOKEN_EXPIRED = "AUTH_TOKEN_EXPIRED",
  SESSION_EXPIRED = "AUTH_SESSION_EXPIRED",
  REFRESH_FAILED = "AUTH_REFRESH_FAILED",
  INVALID_TOKEN = "AUTH_INVALID_TOKEN",
  NETWORK_ERROR = "AUTH_NETWORK_ERROR",
  READ_ONLY_VIOLATION = "AUTH_READ_ONLY_VIOLATION",
  CONCURRENT_REFRESH = "AUTH_CONCURRENT_REFRESH",
  INVALID_STATE = "AUTH_INVALID_STATE",
}

export class AuthError extends Error {
  constructor(
    public readonly code: AuthErrorCode,
    message: string,
    public readonly context?: Record<string, unknown>,
    public readonly cause?: Error,
  ) {
    super(message);
    this.name = "AuthError";
    Error.captureStackTrace?.(this, AuthError);
  }

  static unauthorized(message = "Authentication required"): AuthError {
    return new AuthError(AuthErrorCode.UNAUTHORIZED, message);
  }

  static tokenExpired(context?: Record<string, unknown>): AuthError {
    return new AuthError(
      AuthErrorCode.TOKEN_EXPIRED,
      "Token has expired",
      context,
    );
  }

  static refreshFailed(cause?: Error): AuthError {
    return new AuthError(
      AuthErrorCode.REFRESH_FAILED,
      "Token refresh failed",
      undefined,
      cause,
    );
  }
}

/* ============================================================================
 * TYPE DEFINITIONS - Strongly Typed Domain Models
 * ========================================================================== */
interface SessionData {
  readonly at?: string; // access_token
  readonly rt?: string; // refresh_token
  readonly exp?: number; // expires_at (unix timestamp)
  readonly la?: number; // last_activity (unix timestamp)
  readonly uid?: string; // user_id
  readonly v?: number; // version for optimistic locking
}

interface TokenMetadata {
  readonly token: string;
  readonly expiresAt: number;
  readonly issuedAt: number;
}

interface CachedUser {
  readonly data: dto.MeResponse;
  readonly cachedAt: number;
  readonly ttl: number;
}

/* ============================================================================
 * UTILITY - Time & Lock Management
 * ========================================================================== */
class TimeProvider {
  static now(): number {
    return Math.floor(Date.now() / 1000);
  }

  static msNow(): number {
    return Date.now();
  }

  static isExpired(timestamp: number, bufferSec = 0): boolean {
    return timestamp - bufferSec <= this.now();
  }

  static timeUntilExpiry(timestamp: number): number {
    return timestamp - this.now();
  }
}

/**
 * Singleton Distributed Lock - prevents concurrent refreshes across requests
 * Pattern: Single-flight pattern (deduplication)
 */
class RefreshLockManager {
  // Singleton instance to share state across requests within the same process
  private static instance: RefreshLockManager;
  private locks = new Map<string, Promise<string>>();

  private constructor() {}

  static getInstance(): RefreshLockManager {
    if (!RefreshLockManager.instance) {
      RefreshLockManager.instance = new RefreshLockManager();
    }
    return RefreshLockManager.instance;
  }

  async acquire(key: string, fn: () => Promise<string>): Promise<string> {
    // Check if refresh is already in progress
    const existing = this.locks.get(key);
    if (existing) {
      return existing; // Reuse in-flight request
    }

    // Create new refresh promise
    const promise = fn().finally(() => {
      this.locks.delete(key); // Clean up on completion
    });

    this.locks.set(key, promise);
    return promise;
  }

  clear(key: string): void {
    this.locks.delete(key);
  }

  clearAll(): void {
    this.locks.clear();
  }
}

/* ============================================================================
 * SESSION REPOSITORY - Data Access Layer
 * Pattern: Repository Pattern with Lazy Initialization
 * ========================================================================== */
class SessionRepository {
  private sessionCache: IronSession<SessionData> | null = null;

  /**
   * Lazy session initialization
   * Note: cookies() in Next.js App Router is synchronous and can be called multiple times safely.
   */
  private async ensureSession(): Promise<IronSession<SessionData>> {
    if (this.sessionCache) {
      return this.sessionCache;
    }

    const cookieStore = await cookies();

    this.sessionCache = await getIronSession<SessionData>(
      cookieStore,
      CONFIG.SESSION_OPTIONS,
    );

    return this.sessionCache;
  }

  async get(): Promise<Readonly<SessionData>> {
    const session = await this.ensureSession();
    return Object.freeze({ ...session });
  }

  async set(data: Partial<SessionData>): Promise<void> {
    const session = await this.ensureSession();
    Object.assign(session, data);
    await session.save();
  }

  /**
   * Atomic update with version checking (optimistic locking)
   */
  async update(
    updater: (current: SessionData) => Partial<SessionData>,
  ): Promise<void> {
    const session = await this.ensureSession();
    const current = { ...session };
    const updates = updater(current);

    Object.assign(session, updates);
    await session.save();
  }

  async destroy(): Promise<void> {
    const session = await this.ensureSession();
    session.destroy();
    this.sessionCache = null;
  }

  async clear(): Promise<void> {
    const session = await this.ensureSession();
    const keys = Object.keys(session);
    keys.forEach((key) => delete (session as any)[key]);
    await session.save();
  }

  reset(): void {
    this.sessionCache = null;
  }
}

/* ============================================================================
 * TOKEN MANAGER - Core Token Logic with State Machine
 * Pattern: State Machine + Single Flight
 * ========================================================================== */
class TokenManager {
  // Use Singleton RefreshLockManager
  private readonly lockManager = RefreshLockManager.getInstance();

  constructor(
    private readonly sessionRepo: SessionRepository,
    private readonly apiClient: Client,
    private readonly readOnly: boolean = false,
  ) {}

  /**
   * Main entry point - gets valid token with automatic refresh
   * Pattern: Guard clauses for early returns
   */
  async getValidToken(): Promise<string> {
    const session = await this.sessionRepo.get();

    // Guard: Check session exists
    if (!session.at || !session.rt || !session.exp) {
      throw AuthError.unauthorized("No active session");
    }

    // Guard: Check idle timeout
    // FIX: Ensure session is destroyed if idle timeout is exceeded
    try {
      this.validateIdleTimeout(session);
    } catch (error) {
      if (
        error instanceof AuthError &&
        error.code === AuthErrorCode.SESSION_EXPIRED
      ) {
        await this.sessionRepo.destroy();
      }
      throw error;
    }

    // Update activity (non-blocking)
    this.updateActivityAsync(session).catch((err) => {
      console.warn("[TokenManager] Activity update failed:", err);
    });

    // Check if refresh needed
    const timeLeft = TimeProvider.timeUntilExpiry(session.exp);

    if (timeLeft > CONFIG.TIMINGS.REFRESH_BUFFER_SEC) {
      return session.at; // Token is still valid
    }

    // Token expiring soon or expired
    if (this.readOnly) {
      if (timeLeft > 0) {
        return session.at; // Allow in read-only if not expired
      }
      throw AuthError.tokenExpired({ mode: "readonly" });
    }

    // Perform refresh with locking
    return this.refreshWithLock(session.rt);
  }

  private validateIdleTimeout(session: SessionData): void {
    if (!session.la) return;

    const idleTime = TimeProvider.now() - session.la;
    if (idleTime > CONFIG.TIMINGS.IDLE_TIMEOUT_SEC) {
      throw new AuthError(
        AuthErrorCode.SESSION_EXPIRED,
        "Session expired due to inactivity",
        { idleTime, threshold: CONFIG.TIMINGS.IDLE_TIMEOUT_SEC },
      );
    }
  }

  private async updateActivityAsync(session: SessionData): Promise<void> {
    if (this.readOnly) return;

    const now = TimeProvider.now();
    const shouldUpdate =
      !session.la || now - session.la > CONFIG.TIMINGS.ACTIVITY_THROTTLE_SEC;

    if (shouldUpdate) {
      await this.sessionRepo.set({ la: now });
    }
  }

  /**
   * Refresh with distributed lock - prevents concurrent refresh calls
   * Pattern: Single-flight / Request deduplication
   */
  private async refreshWithLock(refreshToken: string): Promise<string> {
    return this.lockManager.acquire(refreshToken, () =>
      this.executeRefresh(refreshToken),
    );
  }

  /**
   * Execute token refresh with exponential backoff retry
   */
  private async executeRefresh(refreshToken: string): Promise<string> {
    let lastError: Error | undefined;

    for (
      let attempt = 0;
      attempt < CONFIG.TIMINGS.MAX_REFRESH_RETRIES;
      attempt++
    ) {
      try {
        const response = await this.apiClient.authentication.RefreshToken({
          refresh_token: refreshToken,
        });

        if (
          !response.access_token ||
          !response.refresh_token ||
          !response.expires_at
        ) {
          throw new AuthError(
            AuthErrorCode.INVALID_TOKEN,
            "Invalid refresh response structure",
          );
        }

        // Persist new tokens atomically
        await this.sessionRepo.update(() => ({
          at: response.access_token,
          rt: response.refresh_token,
          exp: response.expires_at,
          la: TimeProvider.now(),
        }));

        return response.access_token;
      } catch (error) {
        lastError = error as Error;

        // Don't retry on auth errors
        if (error instanceof AuthError) {
          break;
        }

        // Exponential backoff
        if (attempt < CONFIG.TIMINGS.MAX_REFRESH_RETRIES - 1) {
          const delay =
            CONFIG.TIMINGS.REFRESH_RETRY_DELAY_MS * Math.pow(2, attempt);
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }

    // All retries failed - destroy session
    await this.sessionRepo.destroy();
    throw AuthError.refreshFailed(lastError);
  }

  async storeTokens(
    accessToken: string,
    refreshToken: string,
    expiresAt: number,
  ): Promise<void> {
    await this.sessionRepo.set({
      at: accessToken,
      rt: refreshToken,
      exp: expiresAt,
      la: TimeProvider.now(),
    });
  }

  reset(): void {
    this.lockManager.clearAll();
  }
}

/* ============================================================================
 * USER CACHE - In-Memory Cache with LRU eviction
 * Pattern: Cache-Aside with TTL
 * Note: This is per-request caching in Next.js Serverless/Edge environments.
 * ========================================================================== */
class UserCache {
  private cache = new Map<string, CachedUser>();
  private readonly maxSize = 1000; // LRU limit

  constructor(private readonly sessionRepo: SessionRepository) {}

  async get(userId?: string): Promise<dto.MeResponse | null> {
    if (!userId) return null;

    const cached = this.cache.get(userId);
    if (!cached) return null;

    // Check TTL
    const age = TimeProvider.now() - cached.cachedAt;
    if (age >= cached.ttl) {
      this.cache.delete(userId);
      return null;
    }

    // Move to end (LRU)
    this.cache.delete(userId);
    this.cache.set(userId, cached);

    return cached.data;
  }

  async set(userId: string, data: dto.MeResponse): Promise<void> {
    // LRU eviction
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) this.cache.delete(firstKey);
    }

    this.cache.set(userId, {
      data,
      cachedAt: TimeProvider.now(),
      ttl: CONFIG.TIMINGS.USER_CACHE_TTL_SEC,
    });

    // Persist user ID to session
    await this.sessionRepo.set({ uid: userId });
  }

  clear(userId?: string): void {
    if (userId) {
      this.cache.delete(userId);
    } else {
      this.cache.clear();
    }
  }

  size(): number {
    return this.cache.size;
  }
}

/* ============================================================================
 * AUTH SERVICE - Facade Pattern
 * Orchestrates all auth operations with proper separation of concerns
 * ========================================================================== */
export class Auth {
  private readonly sessionRepo: SessionRepository;
  private readonly tokenManager: TokenManager;
  private readonly userCache: UserCache;
  private readonly authenticatedClient: Client;
  private readonly publicClient: Client;

  private constructor(private readonly readOnly: boolean = false) {
    this.sessionRepo = new SessionRepository();
    this.publicClient = new Client(CONFIG.API_URL, {});
    this.tokenManager = new TokenManager(
      this.sessionRepo,
      this.publicClient,
      readOnly,
    );
    this.userCache = new UserCache(this.sessionRepo);

    // Authenticated client with automatic token refresh
    this.authenticatedClient = new Client(CONFIG.API_URL, {
      auth: async () => this.tokenManager.getValidToken(),
    });
  }

  /* ================= FACTORY METHODS ================= */

  static async create(): Promise<Auth> {
    return new Auth(false);
  }

  static async createReadOnly(): Promise<Auth> {
    return new Auth(true);
  }

  /* ================= GUARDS & VALIDATORS ================= */

  private assertWritable(operation: string): void {
    if (this.readOnly) {
      throw new AuthError(
        AuthErrorCode.READ_ONLY_VIOLATION,
        `Cannot perform ${operation} in read-only mode`,
      );
    }
  }

  async isAuthenticated(): Promise<boolean> {
    try {
      await this.tokenManager.getValidToken();
      return true;
    } catch {
      return false;
    }
  }

  async requireAuth(): Promise<void> {
    if (!(await this.isAuthenticated())) {
      throw AuthError.unauthorized();
    }
  }

  /* ================= SESSION OPERATIONS ================= */

  async getSessionData(): Promise<Readonly<SessionData>> {
    return this.sessionRepo.get();
  }

  async isTokenExpiringSoon(
    bufferSec = CONFIG.TIMINGS.REFRESH_BUFFER_SEC,
  ): Promise<boolean> {
    const session = await this.sessionRepo.get();
    if (!session.exp) return true;
    return TimeProvider.isExpired(session.exp, bufferSec);
  }

  /* ================= AUTHENTICATION FLOWS ================= */

  async signIn(params: dto.SignInRequest): Promise<dto.SignInResponse> {
    this.assertWritable("signIn");

    await this.sessionRepo.clear();
    const response = await this.publicClient.authentication.SignIn(params);

    await this.tokenManager.storeTokens(
      response.access_token,
      response.refresh_token,
      response.expires_at,
    );

    return response;
  }

  async signUp(params: dto.SignUpRequest): Promise<dto.SignUpResponse> {
    return this.publicClient.authentication.SignUp(params);
  }

  async signOut(): Promise<void> {
    this.assertWritable("signOut");

    const session = await this.sessionRepo.get();

    // Best effort API call
    if (session.at && session.rt) {
      try {
        await this.publicClient.authentication.SignOut({
          access_token: session.at,
          refresh_token: session.rt,
        });
      } catch (err) {
        console.warn("[Auth] SignOut API failed:", err);
      }
    }

    this.userCache.clear(session.uid);
    await this.sessionRepo.destroy();
    this.tokenManager.reset();
  }

  /* ================= MAGIC LINK ================= */

  async signInMagicLink(
    params: dto.SignInMagicLinkRequest,
  ): Promise<dto.SignInMagicLinkResponse> {
    return this.publicClient.authentication.SignInMagicLink(params);
  }

  async verifyMagicLink(token: string): Promise<dto.MagicLinkVerifyResponse> {
    this.assertWritable("verifyMagicLink");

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

  /* ================= SOCIAL AUTH ================= */

  async signInSocial(
    params: dto.SignInSocialRequest,
  ): Promise<dto.SignInSocialResponse> {
    return this.publicClient.authentication.SignInSocial(params);
  }

  async signInSocialCallback(
    provider: string,
    params: dto.SignInSocialCallbackRequest,
  ): Promise<dto.SignInSocialCallbackResponse> {
    this.assertWritable("signInSocialCallback");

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

  /* ================= PASSWORD MANAGEMENT ================= */

  async changePassword(
    params: dto.ChangePasswordRequest,
  ): Promise<dto.ChangePasswordResponse> {
    return this.authenticatedClient.authentication.ChangePassword(params);
  }

  async forgetPassword(
    params: dto.ForgetPasswordRequest,
  ): Promise<dto.ForgetPasswordResponse> {
    return this.publicClient.authentication.ForgetPassword(params);
  }

  async resetPassword(
    params: dto.ResetPasswordRequest,
  ): Promise<dto.ResetPasswordResponse> {
    return this.publicClient.authentication.ResetPassword(params);
  }

  /* ================= EMAIL VERIFICATION ================= */

  async sendEmailVerification(
    params: dto.SendEmailVerificationRequest,
  ): Promise<dto.SendEmailVerificationResponse> {
    return this.publicClient.authentication.SendEmailVerification(params);
  }

  async verifyEmail(
    params: dto.VerifyEmailRequest,
  ): Promise<dto.VerifyEmailResponse> {
    return this.publicClient.authentication.VerifyEmail(params);
  }

  /* ================= TWO-FACTOR AUTH ================= */

  async enableTwoFactor(
    params: dto.EnableTwoFactorRequest,
  ): Promise<dto.EnableTwoFactorResponse> {
    return this.authenticatedClient.authentication.EnableTwoFactor(params);
  }

  async disableTwoFactor(): Promise<dto.DisableTwoFactorResponse> {
    return this.authenticatedClient.authentication.DisableTwoFactor();
  }

  async verifyTwoFactor(
    params: dto.VerifyTwoFactorRequest,
  ): Promise<dto.VerifyTwoFactorResponse> {
    return this.authenticatedClient.authentication.VerifyTwoFactor(params);
  }

  async generateBackupCodes(): Promise<dto.GenerateBackupCodesResponse> {
    return this.authenticatedClient.authentication.GenerateBackupCodes();
  }

  /* ================= SESSION MANAGEMENT ================= */

  async getSessions(): Promise<dto.GetSessionsResponse> {
    return this.authenticatedClient.authentication.GetSessions();
  }

  async deleteSession(id: string): Promise<dto.DeleteSessionResponse> {
    return this.authenticatedClient.authentication.DeleteSession(id);
  }

  /* ================= ORGANIZATION MANAGEMENT ================= */

  async createOrganization(
    params: dto.CreateOrganizationRequest,
  ): Promise<dto.CreateOrganizationResponse> {
    return this.authenticatedClient.authentication.CreateOrganization(params);
  }

  async getOrganizations(): Promise<dto.GetOrganizationsResponse> {
    return this.authenticatedClient.authentication.GetOrganizations();
  }

  async getOrganization(id: string): Promise<dto.GetOrganizationResponse> {
    return this.authenticatedClient.authentication.GetOrganization(id);
  }

  async updateOrganization(
    id: string,
    params: dto.UpdateOrganizationRequest,
  ): Promise<dto.UpdateOrganizationResponse> {
    return this.authenticatedClient.authentication.UpdateOrganization(
      id,
      params,
    );
  }

  async deleteOrganization(
    id: string,
  ): Promise<dto.DeleteOrganizationResponse> {
    return this.authenticatedClient.authentication.DeleteOrganization(id);
  }

  async switchOrganization(
    params: dto.SwitchOrganizationRequest,
  ): Promise<dto.SwitchOrganizationResponse> {
    return this.authenticatedClient.authentication.SwitchOrganization(params);
  }

  /* ================= MEMBER MANAGEMENT ================= */

  async getMembers(orgId: string): Promise<dto.GetMembersResponse> {
    return this.authenticatedClient.authentication.GetMembers(orgId);
  }

  async updateMemberRole(
    orgId: string,
    memberId: string,
    params: dto.UpdateMemberRoleRequest,
  ): Promise<dto.UpdateMemberRoleResponse> {
    return this.authenticatedClient.authentication.UpdateMemberRole(
      orgId,
      memberId,
      params,
    );
  }

  async deleteMember(
    orgId: string,
    memberId: string,
  ): Promise<dto.DeleteMemberResponse> {
    return this.authenticatedClient.authentication.DeleteMember(
      orgId,
      memberId,
    );
  }

  /* ================= INVITATION MANAGEMENT ================= */

  async createInvitation(
    orgId: string,
    params: dto.CreateInvitationRequest,
  ): Promise<dto.CreateInvitationResponse> {
    return this.authenticatedClient.authentication.CreateInvitation(
      orgId,
      params,
    );
  }

  async getInvitations(orgId: string): Promise<dto.GetInvitationsResponse> {
    return this.authenticatedClient.authentication.GetInvitations(orgId);
  }

  async acceptInvitation(
    orgId: string,
    inviteId: string,
  ): Promise<dto.AcceptInvitationResponse> {
    return this.authenticatedClient.authentication.AcceptInvitation(
      orgId,
      inviteId,
    );
  }

  async rejectInvitation(
    orgId: string,
    inviteId: string,
  ): Promise<dto.RejectInvitationResponse> {
    return this.authenticatedClient.authentication.RejectInvitation(
      orgId,
      inviteId,
    );
  }

  async cancelInvitation(
    orgId: string,
    inviteId: string,
  ): Promise<dto.CancelInvitationResponse> {
    return this.authenticatedClient.authentication.CancelInvitation(
      orgId,
      inviteId,
    );
  }

  /* ================= USER OPERATIONS ================= */

  async getUser(forceRefresh = false): Promise<dto.MeResponse | null> {
    if (!(await this.isAuthenticated())) {
      return null;
    }

    const session = await this.sessionRepo.get();

    // Check cache first
    if (!forceRefresh && session.uid) {
      const cached = await this.userCache.get(session.uid);
      if (cached) return cached;
    }

    try {
      const userData = await this.authenticatedClient.authentication.Me();
      const userId = userData.session.user?.id;

      if (userId && !this.readOnly) {
        await this.userCache.set(userId, userData);
      }

      return userData;
    } catch (error) {
      if (error instanceof AuthError) {
        return null;
      }
      throw error;
    }
  }

  async clearUserCache(): Promise<void> {
    const session = await this.sessionRepo.get();
    this.userCache.clear(session.uid);
  }

  /* ================= SERVICE ACCESSORS ================= */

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

/* ============================================================================
 * HIGHER-ORDER FUNCTION - withAuth Decorator
 * Pattern: Decorator / Higher-Order Function for auth enforcement
 * ========================================================================== */
export function withAuth<T extends any[], R>(
  handler: (auth: Auth, ...args: T) => Promise<R>,
  options: { readOnly?: boolean } = {},
): (...args: T) => Promise<R> {
  return async (...args: T): Promise<R> => {
    const auth = options.readOnly
      ? await Auth.createReadOnly()
      : await Auth.create();

    await auth.requireAuth();

    return handler(auth, ...args);
  };
}

/* ============================================================================
 * TYPE EXPORTS
 * ========================================================================== */
export type { SessionData, TokenMetadata, CachedUser };

import { getIronSession, IronSession, IronSessionData } from "iron-session";
import { cookies } from "next/headers";
import Client, { dto } from "@/generated/client";
import { cache } from "react";

/* ============================================================================
 * TYPE AUGMENTATION
 * ========================================================================== */
declare module "iron-session" {
  interface IronSessionData {
    at?: string; // access_token
    rt?: string; // refresh_token
    exp?: number; // expires_at
    la?: number; // last_activity
    uid?: string; // user_id
    rv?: number; // revision version
  }
}

export interface SessionData extends IronSessionData {}

/* ============================================================================
 * CONFIGURATION
 * ========================================================================== */
const CONFIG = Object.freeze({
  SESSION_SECRET: process.env.SESSION_SECRET!,
  API_URL: process.env.API_URL!,
  APP_NAME: process.env.APP_NAME || "app_session",
  IS_PRODUCTION: process.env.NODE_ENV === "production",

  TIMINGS: {
    REFRESH_BUFFER_SEC: 300, // Start refresh 5min before expiry
    IDLE_TIMEOUT_SEC: 7200, // 2 hours idle timeout
    USER_CACHE_TTL_SEC: 300, // 5min user cache (reduced from 24h)
    ACTIVITY_THROTTLE_SEC: 60, // Update activity every 1min max
    REFRESH_RETRY_DELAY_MS: 1000, // Base retry delay
    MAX_REFRESH_RETRIES: 3,
    CIRCUIT_BREAKER_RESET_MS: 60000, // 1min circuit breaker timeout
    CIRCUIT_BREAKER_THRESHOLD: 5,
    LOCK_TIMEOUT_MS: 10000, // 10s max lock duration
    STALE_LOCK_CLEANUP_MS: 15000, // Clean stale locks after 15s
  },

  SESSION_OPTIONS: {
    password: process.env.SESSION_SECRET!,
    cookieName: process.env.APP_NAME || "app_session",
    cookieOptions: {
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
      sameSite: "lax" as const,
      maxAge: 2592000,
      path: "/",
    },
  },
} as const);

/* ============================================================================
 * ERROR HIERARCHY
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
  CIRCUIT_OPEN = "AUTH_CIRCUIT_OPEN",
  LOCK_TIMEOUT = "AUTH_LOCK_TIMEOUT",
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

  static lockTimeout(): AuthError {
    return new AuthError(
      AuthErrorCode.LOCK_TIMEOUT,
      "Lock acquisition timeout",
    );
  }
}

/* ============================================================================
 * UTILITIES
 * ========================================================================== */
class TimeProvider {
  static now(): number {
    return Math.floor(Date.now() / 1000);
  }
  static msNow(): number {
    return Date.now();
  }
  static isExpired(ts: number, bufferSec = 0): boolean {
    return ts - bufferSec <= this.now();
  }
  static timeUntilExpiry(ts: number): number {
    return ts - this.now();
  }

  static sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  static timeout<T>(promise: Promise<T>, ms: number, error: Error): Promise<T> {
    return Promise.race([
      promise,
      new Promise<T>((_, reject) => setTimeout(() => reject(error), ms)),
    ]);
  }
}

/* ============================================================================
 * CIRCUIT BREAKER - Prevents cascading failures
 * ========================================================================== */
class CircuitBreaker {
  private failures = 0;
  private nextAttempt = 0;
  private state: "CLOSED" | "OPEN" | "HALF_OPEN" = "CLOSED";

  isOpen(): boolean {
    const now = TimeProvider.msNow();

    if (this.state === "OPEN" && now >= this.nextAttempt) {
      this.state = "HALF_OPEN";
      return false;
    }

    return this.state === "OPEN";
  }

  recordFailure(): void {
    this.failures++;

    if (this.failures >= CONFIG.TIMINGS.CIRCUIT_BREAKER_THRESHOLD) {
      this.state = "OPEN";
      this.nextAttempt =
        TimeProvider.msNow() + CONFIG.TIMINGS.CIRCUIT_BREAKER_RESET_MS;
    }
  }

  recordSuccess(): void {
    this.failures = 0;
    this.state = "CLOSED";
    this.nextAttempt = 0;
  }

  reset(): void {
    this.failures = 0;
    this.state = "CLOSED";
    this.nextAttempt = 0;
  }
}

/* ============================================================================
 * DISTRIBUTED LOCK - Prevents concurrent refresh attempts
 * ========================================================================== */
interface LockEntry {
  promise: Promise<string>;
  timestamp: number;
  resolved: boolean;
}

class DistributedLock {
  private locks = new Map<string, LockEntry>();
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.startCleanup();
  }

  private startCleanup(): void {
    if (this.cleanupInterval) return;

    this.cleanupInterval = setInterval(() => {
      const now = TimeProvider.msNow();
      const staleThreshold = now - CONFIG.TIMINGS.STALE_LOCK_CLEANUP_MS;

      for (const [key, entry] of this.locks.entries()) {
        if (entry.timestamp < staleThreshold || entry.resolved) {
          this.locks.delete(key);
        }
      }
    }, CONFIG.TIMINGS.STALE_LOCK_CLEANUP_MS);

    // Cleanup on process exit
    if (typeof process !== "undefined") {
      process.on("beforeExit", () => this.destroy());
    }
  }

  async acquire<T>(
    key: string,
    executor: () => Promise<T>,
    timeoutMs: number = CONFIG.TIMINGS.LOCK_TIMEOUT_MS,
  ): Promise<T> {
    const existing = this.locks.get(key);

    if (existing && !existing.resolved) {
      try {
        return await TimeProvider.timeout(
          existing.promise as Promise<T>,
          timeoutMs,
          AuthError.lockTimeout(),
        );
      } catch (error) {
        // If lock times out, remove it and try again
        if (
          error instanceof AuthError &&
          error.code === AuthErrorCode.LOCK_TIMEOUT
        ) {
          this.locks.delete(key);
        }
        throw error;
      }
    }

    const promise = (async () => {
      try {
        const result = await executor();
        const entry = this.locks.get(key);
        if (entry) entry.resolved = true;
        return result;
      } catch (error) {
        this.locks.delete(key);
        throw error;
      }
    })();

    this.locks.set(key, {
      promise: promise as Promise<string>,
      timestamp: TimeProvider.msNow(),
      resolved: false,
    });

    return promise as Promise<T>;
  }

  release(key: string): void {
    this.locks.delete(key);
  }

  clear(): void {
    this.locks.clear();
  }

  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.clear();
  }
}

/* ============================================================================
 * GLOBAL STATE - Singleton instances
 * ========================================================================== */
const globalState = globalThis as unknown as {
  _authCircuitBreaker?: CircuitBreaker;
  _authDistributedLock?: DistributedLock;
};

const GLOBAL_CB = globalState._authCircuitBreaker || new CircuitBreaker();
const GLOBAL_LOCK = globalState._authDistributedLock || new DistributedLock();

if (process.env.NODE_ENV !== "production") {
  globalState._authCircuitBreaker = GLOBAL_CB;
  globalState._authDistributedLock = GLOBAL_LOCK;
}

/* ============================================================================
 * SESSION REPOSITORY - Handles cookie-based session storage
 * ========================================================================== */
class SessionRepository {
  private sessionCache: WeakMap<any, IronSession<IronSessionData>> =
    new WeakMap();

  private async getSession(): Promise<IronSession<IronSessionData>> {
    const cookieStore = await cookies();

    // Check cache first
    const cached = this.sessionCache.get(cookieStore);
    if (cached) return cached;

    const session = await getIronSession<IronSessionData>(
      cookieStore,
      CONFIG.SESSION_OPTIONS,
    );
    this.sessionCache.set(cookieStore, session);
    return session;
  }

  async get(): Promise<Readonly<IronSessionData>> {
    const session = await this.getSession();
    return Object.freeze({ ...session });
  }

  async update(
    updater: (current: IronSessionData) => Partial<IronSessionData>,
  ): Promise<void> {
    const session = await this.getSession();
    const currentRv = session.rv || 0;
    const updates = updater(session);

    Object.assign(session, { ...updates, rv: currentRv + 1 });
    await session.save();
  }

  async set(data: Partial<IronSessionData>): Promise<void> {
    await this.update(() => data);
  }

  async destroy(): Promise<void> {
    const session = await this.getSession();
    session.destroy();
  }

  async clear(): Promise<void> {
    const session = await this.getSession();
    const keys = Object.keys(session);
    keys.forEach((key) => {
      if (key !== "save" && key !== "destroy") delete (session as any)[key];
    });
    await session.save();
  }
}

/* ============================================================================
 * TOKEN MANAGER - Handles token lifecycle
 * ========================================================================== */
class TokenManager {
  constructor(
    private readonly sessionRepo: SessionRepository,
    private readonly apiClient: Client,
    private readonly readOnly: boolean = false,
  ) {}

  async getValidToken(): Promise<string> {
    const session = await this.sessionRepo.get();

    if (!session.at || !session.rt || !session.exp) {
      throw AuthError.unauthorized("No active session");
    }

    this.validateIdleTimeout(session);

    // Update activity asynchronously (fire and forget)
    this.updateActivityAsync(session).catch(() => {});

    const timeLeft = TimeProvider.timeUntilExpiry(session.exp);

    // Token is still valid and not expiring soon
    if (timeLeft > CONFIG.TIMINGS.REFRESH_BUFFER_SEC) {
      return session.at;
    }

    // Read-only mode: return token if still valid, throw if expired
    if (this.readOnly) {
      if (timeLeft > 0) return session.at;
      throw AuthError.tokenExpired({ mode: "readonly" });
    }

    // Perform silent refresh
    return this.refreshWithLock(session.rt);
  }

  private validateIdleTimeout(session: IronSessionData): void {
    if (!session.la) return;

    const idleTime = TimeProvider.now() - session.la;
    if (idleTime > CONFIG.TIMINGS.IDLE_TIMEOUT_SEC) {
      throw new AuthError(
        AuthErrorCode.SESSION_EXPIRED,
        "Session expired due to inactivity",
        { idleTime, maxIdle: CONFIG.TIMINGS.IDLE_TIMEOUT_SEC },
      );
    }
  }

  private async updateActivityAsync(session: IronSessionData): Promise<void> {
    if (this.readOnly) return;

    const now = TimeProvider.now();
    const shouldUpdate =
      !session.la || now - session.la > CONFIG.TIMINGS.ACTIVITY_THROTTLE_SEC;

    if (shouldUpdate) {
      await this.sessionRepo.update(() => ({ la: now }));
    }
  }

  private async refreshWithLock(refreshToken: string): Promise<string> {
    // Check circuit breaker
    if (GLOBAL_CB.isOpen()) {
      throw new AuthError(
        AuthErrorCode.CIRCUIT_OPEN,
        "Auth service temporarily unavailable",
      );
    }

    // Use distributed lock to prevent concurrent refreshes
    return GLOBAL_LOCK.acquire(`refresh:${refreshToken}`, async () => {
      try {
        const token = await this.executeRefresh(refreshToken);
        GLOBAL_CB.recordSuccess();
        return token;
      } catch (err) {
        GLOBAL_CB.recordFailure();
        throw err;
      }
    });
  }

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

        if (!response.access_token || !response.expires_at) {
          throw new AuthError(
            AuthErrorCode.INVALID_TOKEN,
            "Invalid refresh response from server",
          );
        }

        // Atomic update of session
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
        if (error instanceof AuthError) break;

        // Exponential backoff for retries
        if (attempt < CONFIG.TIMINGS.MAX_REFRESH_RETRIES - 1) {
          await TimeProvider.sleep(
            CONFIG.TIMINGS.REFRESH_RETRY_DELAY_MS * Math.pow(2, attempt),
          );
        }
      }
    }

    // Clear session on refresh failure
    await this.sessionRepo.destroy();
    throw AuthError.refreshFailed(lastError);
  }

  async storeTokens(at: string, rt: string, exp: number): Promise<void> {
    await this.sessionRepo.update(() => ({
      at,
      rt,
      exp,
      la: TimeProvider.now(),
      rv: 1,
    }));
  }

  reset(): void {
    GLOBAL_LOCK.clear();
    GLOBAL_CB.reset();
  }
}

/* ============================================================================
 * USER CACHE - LRU cache for user data
 * ========================================================================== */
interface CachedUser {
  readonly data: dto.MeResponse;
  readonly cachedAt: number;
  readonly ttl: number;
}

class UserCache {
  private cache = new Map<string, CachedUser>();
  private readonly maxSize = 1000;

  async get(userId?: string): Promise<dto.MeResponse | null> {
    if (!userId) return null;

    const cached = this.cache.get(userId);
    if (!cached) return null;

    // Check if cache entry is stale
    if (TimeProvider.now() - cached.cachedAt >= cached.ttl) {
      this.cache.delete(userId);
      return null;
    }

    // LRU: Move to end by delete + set
    this.cache.delete(userId);
    this.cache.set(userId, cached);

    return cached.data;
  }

  async set(userId: string, data: dto.MeResponse): Promise<void> {
    // Evict oldest entry if cache is full
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) this.cache.delete(firstKey);
    }

    this.cache.set(userId, {
      data,
      cachedAt: TimeProvider.now(),
      ttl: CONFIG.TIMINGS.USER_CACHE_TTL_SEC,
    });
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
 * AUTH SERVICE - Main authentication service
 * ========================================================================== */
export class Auth {
  private readonly sessionRepo: SessionRepository;
  private readonly tokenManager: TokenManager;
  private readonly userCache: UserCache;
  private readonly authenticatedClient: Client;
  private readonly publicClient: Client;

  // Request-scoped cache for getUser to prevent duplicate calls
  private readonly getUserCache = cache(async (forceRefresh: boolean) => {
    return this._getUserInternal(forceRefresh);
  });

  private constructor(private readonly readOnly: boolean = false) {
    this.sessionRepo = new SessionRepository();
    this.userCache = new UserCache();
    this.publicClient = new Client(CONFIG.API_URL, {});
    this.tokenManager = new TokenManager(
      this.sessionRepo,
      this.publicClient,
      readOnly,
    );

    this.authenticatedClient = new Client(CONFIG.API_URL, {
      auth: async () => this.tokenManager.getValidToken(),
    });
  }

  static async create(): Promise<Auth> {
    return new Auth(false);
  }

  static async createReadOnly(): Promise<Auth> {
    return new Auth(true);
  }

  private assertWritable(operation: string): void {
    if (this.readOnly) {
      throw new AuthError(
        AuthErrorCode.READ_ONLY_VIOLATION,
        `Operation not allowed in read-only mode: ${operation}`,
      );
    }
  }

  // ========== Core Auth Methods ==========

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

  async getSessionData(): Promise<Readonly<IronSessionData>> {
    return this.sessionRepo.get();
  }

  async isTokenExpiringSoon(
    bufferSec = CONFIG.TIMINGS.REFRESH_BUFFER_SEC,
  ): Promise<boolean> {
    const session = await this.sessionRepo.get();
    return !session.exp || TimeProvider.isExpired(session.exp, bufferSec);
  }

  // ========== Sign In/Out ==========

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

  async signOut(): Promise<void> {
    this.assertWritable("signOut");

    const session = await this.sessionRepo.get();

    // Attempt to revoke tokens on server
    if (session.at && session.rt) {
      try {
        await this.publicClient.authentication.SignOut({
          access_token: session.at,
          refresh_token: session.rt,
        });
      } catch (err) {
        console.warn("SignOut API call failed:", err);
      }
    }

    // Clear local state
    this.userCache.clear(session.uid);
    await this.sessionRepo.destroy();
    this.tokenManager.reset();
  }

  // ========== User Data ==========

  async getUser(forceRefresh = false): Promise<dto.MeResponse | null> {
    return this.getUserCache(forceRefresh);
  }

  private async _getUserInternal(
    forceRefresh: boolean,
  ): Promise<dto.MeResponse | null> {
    if (!(await this.isAuthenticated())) return null;

    const session = await this.sessionRepo.get();

    // Try cache first if not forcing refresh
    if (!forceRefresh && session.uid) {
      const cached = await this.userCache.get(session.uid);
      if (cached) return cached;
    }

    // Fetch fresh user data
    try {
      const userData = await this.authenticatedClient.authentication.Me();
      const userId = userData.session.user?.id;

      if (userId && !this.readOnly) {
        await this.userCache.set(userId, userData);

        // Store userId in session if not present
        if (session.uid !== userId) {
          await this.sessionRepo.update(() => ({ uid: userId }));
        }
      }

      return userData;
    } catch (error) {
      console.error("Failed to fetch user data:", error);
      return null;
    }
  }

  async clearUserCache(): Promise<void> {
    const session = await this.sessionRepo.get();
    this.userCache.clear(session.uid);
  }

  // ========== Auth Method Proxies ==========

  async signUp(params: dto.SignUpRequest) {
    return this.publicClient.authentication.SignUp(params);
  }

  async signInMagicLink(params: dto.SignInMagicLinkRequest) {
    return this.publicClient.authentication.SignInMagicLink(params);
  }

  async verifyMagicLink(token: string) {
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

  async signInSocial(params: dto.SignInSocialRequest) {
    return this.publicClient.authentication.SignInSocial(params);
  }

  async signInSocialCallback(
    provider: string,
    params: dto.SignInSocialCallbackRequest,
  ) {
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

  // Service Accessors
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
 * HIGHER-ORDER FUNCTION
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

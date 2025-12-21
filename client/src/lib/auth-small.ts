import { getIronSession } from "iron-session";
import Client, { dto } from "@/generated/client";
import { createHash, timingSafeEqual } from "crypto";

/* ============================================================================
 * CONSTANTS & CONFIGURATION
 * ========================================================================== */

const ENV = {
  SECRET: process.env.SESSION_SECRET!,
  API_URL: process.env.API_URL!,
  APP_NAME: process.env.APP_NAME || "app_session",
  NODE_ENV: process.env.NODE_ENV,
} as const;

const TIMEOUTS = {
  REFRESH_WINDOW_MS: 300000, // 5 minutes before expiry
  INACTIVITY_MS: 7200000, // 2 hours
  CACHE_TTL_MS: 86400000, // 24 hours
  LOCK_TIMEOUT_MS: 30000, // 30 seconds
  ACTIVITY_UPDATE_THRESHOLD_MS: 60000, // Only update activity every 1 minute
} as const;

// Validation
if (!ENV.SECRET || ENV.SECRET.length < 32) {
  throw new Error("SESSION_SECRET must be >= 32 chars");
}
if (!ENV.API_URL) {
  throw new Error("API_URL required");
}

const SESSION_CONFIG = {
  password: ENV.SECRET,
  cookieName: ENV.APP_NAME,
  cookieOptions: {
    secure: ENV.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax" as const,
    maxAge: 2592000,
    path: "/",
  },
} as const;

/* ============================================================================
 * TYPE DEFINITIONS
 * ========================================================================== */

interface ISession {
  at?: string; // access_token
  rt?: string; // refresh_token
  exp?: number; // expires_at (seconds)
  la?: number; // last_activity (ms)
  v?: number; // version
  uid?: string; // user_id
  me?: { d: dto.MeResponse; t: number }; // cached user
}

type AuthResponse =
  | dto.SignInResponse
  | dto.MagicLinkVerifyResponse
  | dto.SignInSocialCallbackResponse;

interface ITokenData {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

/* ============================================================================
 * UTILITY: Crypto Operations
 * ========================================================================== */

class CryptoUtil {
  static hash(data: string): string {
    return createHash("sha256").update(data).digest("hex");
  }

  static secureEquals(a: string, b: string): boolean {
    if (a.length !== b.length) return false;
    try {
      return timingSafeEqual(Buffer.from(a), Buffer.from(b));
    } catch {
      return false;
    }
  }
}

/* ============================================================================
 * PATTERN: Singleton - Refresh Lock Manager
 * Ensures only one refresh happens per token globally
 * ========================================================================== */

class RefreshLockRegistry {
  private static instance: RefreshLockRegistry;
  private locks = new Map<string, Promise<ITokenData>>();
  private timestamps = new Map<string, number>();

  private constructor() {
    // Cleanup stale locks every minute
    if (typeof setInterval !== "undefined") {
      setInterval(() => this.cleanup(), 60000);
    }
  }

  static getInstance(): RefreshLockRegistry {
    if (!this.instance) {
      this.instance = new RefreshLockRegistry();
    }
    return this.instance;
  }

  async execute(
    key: string,
    operation: () => Promise<ITokenData>,
  ): Promise<ITokenData> {
    // Return existing promise if already refreshing
    const existing = this.locks.get(key);
    if (existing) {
      return existing;
    }

    // Create new refresh promise
    const promise = (async () => {
      this.timestamps.set(key, Date.now());
      try {
        return await operation();
      } finally {
        this.locks.delete(key);
        this.timestamps.delete(key);
      }
    })();

    this.locks.set(key, promise);
    return promise;
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [key, timestamp] of this.timestamps.entries()) {
      if (now - timestamp > TIMEOUTS.LOCK_TIMEOUT_MS) {
        this.locks.delete(key);
        this.timestamps.delete(key);
      }
    }
  }
}

/* ============================================================================
 * PATTERN: Strategy - Token Refresh Strategy
 * Implements the token refresh algorithm
 * ========================================================================== */

interface IRefreshStrategy {
  shouldRefresh(expiresAt: number): boolean;
  refresh(refreshToken: string, apiUrl: string): Promise<ITokenData>;
}

class ProactiveRefreshStrategy implements IRefreshStrategy {
  shouldRefresh(expiresAt: number): boolean {
    const now = Date.now();
    const expiryMs = expiresAt * 1000;
    const timeLeft = expiryMs - now;

    // Refresh if expired or within window
    return timeLeft <= TIMEOUTS.REFRESH_WINDOW_MS;
  }

  async refresh(refreshToken: string, apiUrl: string): Promise<ITokenData> {
    const client = new Client(apiUrl, {});
    const response = await client.authentication.RefreshToken({
      refresh_token: refreshToken,
    });

    return {
      accessToken: response.access_token,
      refreshToken: response.refresh_token,
      expiresAt: response.expires_at,
    };
  }
}

/* ============================================================================
 * PATTERN: Repository - Session Repository
 * Handles all session storage operations
 * ========================================================================== */

interface ISessionRepository {
  get(): ISession;
  save(): Promise<void>;
  update(updates: Partial<ISession>): Promise<void>;
  clear(): Promise<void>;
}

class IronSessionRepository implements ISessionRepository {
  private saveQueue = Promise.resolve();

  constructor(
    private session: ISession,
    private saveFn: () => Promise<void>,
  ) {}

  get(): ISession {
    return { ...this.session };
  }

  async save(): Promise<void> {
    this.saveQueue = this.saveQueue.then(() => this.saveFn());
    await this.saveQueue;
  }

  async update(updates: Partial<ISession>): Promise<void> {
    Object.assign(this.session, updates);
    await this.save();
  }

  async clear(): Promise<void> {
    // Secure wipe
    Object.keys(this.session).forEach((k) => {
      delete (this.session as any)[k];
    });
    try {
      await this.save();
    } catch (e) {
      console.error("Session clear error:", e);
    }
  }
}

/* ============================================================================
 * PATTERN: Service - Token Service
 * Core business logic for token management
 * ========================================================================== */

class TokenService {
  constructor(
    private repository: ISessionRepository,
    private strategy: IRefreshStrategy,
    private lockRegistry: RefreshLockRegistry,
    private apiUrl: string,
  ) {}

  async getValidToken(): Promise<string> {
    const session = this.repository.get();

    if (!session.at || !session.rt || !session.exp) {
      throw new Error("NO_AUTH");
    }

    // Check inactivity (read-only, no save)
    if (session.la) {
      const inactive = Date.now() - session.la;
      if (inactive > TIMEOUTS.INACTIVITY_MS) {
        throw new Error("INACTIVE");
      }
    }

    // Check if refresh needed
    if (this.strategy.shouldRefresh(session.exp)) {
      await this.performRefresh(session.rt);
    }

    // Return token WITHOUT updating activity
    // Activity will be updated by mutations only
    return this.repository.get().at!;
  }

  /**
   * Update activity timestamp (only call from Server Actions/Route Handlers)
   */
  async updateActivity(): Promise<void> {
    const session = this.repository.get();
    const now = Date.now();

    // Only update if last activity was more than threshold ago
    if (
      !session.la ||
      now - session.la > TIMEOUTS.ACTIVITY_UPDATE_THRESHOLD_MS
    ) {
      await this.repository.update({ la: now });
    }
  }

  private async performRefresh(currentRefreshToken: string): Promise<void> {
    const lockKey = CryptoUtil.hash(currentRefreshToken);

    const tokenData = await this.lockRegistry.execute(lockKey, async () => {
      // Verify token hasn't changed during lock acquisition
      const current = this.repository.get();
      if (current.rt !== currentRefreshToken) {
        // Another process already refreshed
        return {
          accessToken: current.at!,
          refreshToken: current.rt!,
          expiresAt: current.exp!,
        };
      }

      // Perform refresh
      return await this.strategy.refresh(currentRefreshToken, this.apiUrl);
    });

    // Only update if our token is still current
    const final = this.repository.get();
    if (final.rt === currentRefreshToken) {
      await this.repository.update({
        at: tokenData.accessToken,
        rt: tokenData.refreshToken,
        exp: tokenData.expiresAt,
        la: Date.now(),
        v: (final.v || 0) + 1,
      });
    }
  }

  async saveAuthResponse(response: AuthResponse): Promise<void> {
    await this.repository.update({
      at: response.access_token,
      rt: response.refresh_token,
      exp: response.expires_at,
      la: Date.now(),
      v: (this.repository.get().v || 0) + 1,
    });
  }

  isValid(): boolean {
    const session = this.repository.get();
    if (!session.at || !session.rt || !session.exp) return false;
    return session.exp * 1000 > Date.now();
  }

  getExpiry(): number {
    const session = this.repository.get();
    if (!session.exp) return 0;
    return Math.max(0, session.exp * 1000 - Date.now());
  }
}

/* ============================================================================
 * PATTERN: Facade - Auth Facade
 * Simplified interface for authentication operations
 * ========================================================================== */

export class Auth {
  private repository: ISessionRepository;
  private tokenService: TokenService;
  private client: Client;

  private constructor(
    session: ISession,
    saveFn: () => Promise<void>,
    apiUrl: string,
  ) {
    // Initialize repository
    this.repository = new IronSessionRepository(session, saveFn);

    // Initialize token service
    const strategy = new ProactiveRefreshStrategy();
    const lockRegistry = RefreshLockRegistry.getInstance();
    this.tokenService = new TokenService(
      this.repository,
      strategy,
      lockRegistry,
      apiUrl,
    );

    // Initialize API client with automatic token injection
    this.client = new Client(apiUrl, {
      auth: async () => await this.tokenService.getValidToken(),
    });
  }

  static async create(): Promise<Auth> {
    const { cookies } = await import("next/headers");
    const iron = await getIronSession<ISession>(
      await cookies(),
      SESSION_CONFIG,
    );
    return new Auth(iron, () => iron.save(), ENV.API_URL);
  }

  /* ================= Core Auth Methods ================= */

  async authed(): Promise<boolean> {
    try {
      await this.tokenService.getValidToken();
      return true;
    } catch {
      return false;
    }
  }

  isValid(): boolean {
    return this.tokenService.isValid();
  }

  getVer(): number {
    return this.repository.get().v || 0;
  }

  getExpiry(): number {
    return this.tokenService.getExpiry();
  }

  /**
   * Update activity timestamp - call this from Server Actions/Route Handlers
   * to track user activity without triggering on every read
   */
  async updateActivity(): Promise<void> {
    await this.tokenService.updateActivity();
  }

  /* ================= Authentication ================= */

  async signIn(params: dto.SignInRequest): Promise<dto.SignInResponse> {
    await this.repository.clear();
    const client = new Client(ENV.API_URL, {});
    const response = await client.authentication.SignIn(params);
    await this.tokenService.saveAuthResponse(response);
    return response;
  }

  signUp = (params: dto.SignUpRequest) =>
    new Client(ENV.API_URL, {}).authentication.SignUp(params);

  async signOut(): Promise<void> {
    const session = this.repository.get();
    try {
      if (session.at && session.rt) {
        await this.client.authentication.SignOut({
          access_token: session.at,
          refresh_token: session.rt,
        });
      }
    } catch (e) {
      console.error("SignOut API error:", e);
    } finally {
      await this.repository.clear();
    }
  }

  /* ================= Magic Link ================= */

  signInMagicLink = (params: dto.SignInMagicLinkRequest) =>
    new Client(ENV.API_URL, {}).authentication.SignInMagicLink(params);

  async verifyMagicLink(token: string): Promise<dto.MagicLinkVerifyResponse> {
    await this.repository.clear();
    const client = new Client(ENV.API_URL, {});
    const response = await client.authentication.MagicLinkVerify({ token });
    await this.tokenService.saveAuthResponse(response);
    return response;
  }

  /* ================= Social Auth ================= */

  signInSocial = (params: dto.SignInSocialRequest) =>
    new Client(ENV.API_URL, {}).authentication.SignInSocial(params);

  async signInSocialCallback(
    provider: string,
    params: dto.SignInSocialCallbackRequest,
  ): Promise<dto.SignInSocialCallbackResponse> {
    await this.repository.clear();
    const client = new Client(ENV.API_URL, {});
    const response = await client.authentication.SignInSocialCallback(
      provider,
      params,
    );
    await this.tokenService.saveAuthResponse(response);
    return response;
  }

  /* ================= Password Management ================= */

  changePassword = (params: dto.ChangePasswordRequest) =>
    this.client.authentication.ChangePassword(params);

  forgetPassword = (params: dto.ForgetPasswordRequest) =>
    new Client(ENV.API_URL, {}).authentication.ForgetPassword(params);

  resetPassword = (params: dto.ResetPasswordRequest) =>
    new Client(ENV.API_URL, {}).authentication.ResetPassword(params);

  /* ================= Email Verification ================= */

  sendEmailVerification = (params: dto.SendEmailVerificationRequest) =>
    new Client(ENV.API_URL, {}).authentication.SendEmailVerification(params);

  verifyEmail = (params: dto.VerifyEmailRequest) =>
    new Client(ENV.API_URL, {}).authentication.VerifyEmail(params);

  /* ================= Two-Factor Authentication ================= */

  enableTwoFactor = (params: dto.EnableTwoFactorRequest) =>
    this.client.authentication.EnableTwoFactor(params);

  disableTwoFactor = () => this.client.authentication.DisableTwoFactor();

  verifyTwoFactor = (params: dto.VerifyTwoFactorRequest) =>
    this.client.authentication.VerifyTwoFactor(params);

  generateBackupCodes = () => this.client.authentication.GenerateBackupCodes();

  /* ================= Session Management ================= */

  getSessions = () => this.client.authentication.GetSessions();

  deleteSession = (id: string) => this.client.authentication.DeleteSession(id);

  /* ================= Organization Management ================= */

  createOrganization = (params: dto.CreateOrganizationRequest) =>
    this.client.authentication.CreateOrganization(params);

  getOrganizations = () => this.client.authentication.GetOrganizations();

  getOrganization = (id: string) =>
    this.client.authentication.GetOrganization(id);

  updateOrganization = (id: string, params: dto.UpdateOrganizationRequest) =>
    this.client.authentication.UpdateOrganization(id, params);

  deleteOrganization = (id: string) =>
    this.client.authentication.DeleteOrganization(id);

  switchOrganization = (params: dto.SwitchOrganizationRequest) =>
    this.client.authentication.SwitchOrganization(params);

  /* ================= Member Management ================= */

  getMembers = (orgId: string) => this.client.authentication.GetMembers(orgId);

  updateMemberRole = (
    orgId: string,
    memberId: string,
    params: dto.UpdateMemberRoleRequest,
  ) => this.client.authentication.UpdateMemberRole(orgId, memberId, params);

  deleteMember = (orgId: string, memberId: string) =>
    this.client.authentication.DeleteMember(orgId, memberId);

  /* ================= Invitation Management ================= */

  createInvitation = (orgId: string, params: dto.CreateInvitationRequest) =>
    this.client.authentication.CreateInvitation(orgId, params);

  getInvitations = (orgId: string) =>
    this.client.authentication.GetInvitations(orgId);

  acceptInvitation = (orgId: string, inviteId: string) =>
    this.client.authentication.AcceptInvitation(orgId, inviteId);

  rejectInvitation = (orgId: string, inviteId: string) =>
    this.client.authentication.RejectInvitation(orgId, inviteId);

  cancelInvitation = (orgId: string, inviteId: string) =>
    this.client.authentication.CancelInvitation(orgId, inviteId);

  /* ================= User Management ================= */

  async getUser(force = false): Promise<dto.MeResponse | null> {
    if (!(await this.authed())) return null;

    const session = this.repository.get();

    // Return cache if valid
    if (
      !force &&
      session.me &&
      Date.now() - session.me.t < TIMEOUTS.CACHE_TTL_MS
    ) {
      return session.me.d;
    }

    try {
      const me = await this.client.authentication.Me();
      await this.repository.update({
        me: { d: me, t: Date.now() },
        uid: me.session.user?.id,
      });
      return me;
    } catch {
      await this.repository.clear();
      return null;
    }
  }

  async clearUserCache(): Promise<void> {
    await this.repository.update({ me: undefined });
  }

  /* ================= Service Access (Preserved) ================= */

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

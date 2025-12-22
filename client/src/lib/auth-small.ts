import { getIronSession } from "iron-session";
import Client, { dto } from "@/generated/client";
import { createHash } from "crypto";

/* ============================================================================
 * CONFIG
 * ========================================================================== */
const CFG = {
  SECRET: process.env.SESSION_SECRET!,
  API_URL: process.env.API_URL!,
  APP: process.env.APP_NAME || "app",
  PROD: process.env.NODE_ENV === "production",
} as const;

const TIME = {
  REFRESH: 300, // Refresh 5min before expiry
  IDLE: 7200, // 2hr idle timeout
  CACHE: 86400, // 24hr user cache
  TOUCH: 60, // 1min activity throttle
  LOCK_CACHE: 3000, // 3s lock result cache
} as const;

if (!CFG.SECRET || CFG.SECRET.length < 32) {
  throw new Error("SESSION_SECRET must be ≥32 chars");
}

const SESSION_CFG = {
  password: CFG.SECRET,
  cookieName: CFG.APP,
  cookieOptions: {
    secure: CFG.PROD,
    httpOnly: true,
    sameSite: "lax" as const,
    maxAge: 2592000,
    path: "/",
  },
} as const;

/* ============================================================================
 * TYPES
 * ========================================================================== */
interface Session {
  at?: string; // access_token
  rt?: string; // refresh_token
  exp?: number; // expires_at (unix sec)
  la?: number; // last_activity (unix sec)
  v?: number; // version
  uid?: string; // user_id
  me?: { d: dto.MeResponse; t: number }; // user cache
}

// ✅ Type-safe token response - ensures all auth endpoints return consistent structure
interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

// ✅ Structured error handling for better observability and debugging
enum AuthErrorCode {
  NO_AUTH = "NO_AUTH",
  IDLE_TIMEOUT = "IDLE_TIMEOUT",
  REFRESH_FAILED = "REFRESH_FAILED",
  NETWORK_ERROR = "NETWORK_ERROR",
  INVALID_SESSION = "INVALID_SESSION",
}

class AuthError extends Error {
  constructor(
    public code: AuthErrorCode,
    message: string,
    public cause?: unknown,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

// ✅ Logger interface for dependency injection and testability
interface Logger {
  error(msg: string, meta?: Record<string, unknown>): void;
  warn(msg: string, meta?: Record<string, unknown>): void;
  info(msg: string, meta?: Record<string, unknown>): void;
}

// Default console logger
const defaultLogger: Logger = {
  error: (msg, meta) => console.error(`[Auth Error] ${msg}`, meta),
  warn: (msg, meta) => console.warn(`[Auth Warn] ${msg}`, meta),
  info: (msg, meta) => console.info(`[Auth Info] ${msg}`, meta),
};

/* ============================================================================
 * GLOBAL REFRESH LOCK - Prevents duplicate refresh across all instances
 * ========================================================================== */
const RefreshLock = (() => {
  const locks = new Map<
    string,
    { promise: Promise<TokenResponse>; result?: TokenResponse }
  >();

  return {
    async run(
      key: string,
      fn: () => Promise<TokenResponse>,
    ): Promise<TokenResponse> {
      const existing = locks.get(key);
      if (existing) {
        // If result is cached, return immediately
        if (existing.result) return existing.result;
        // Otherwise wait for the promise
        return existing.promise;
      }

      // Create new lock entry
      const entry: { promise: Promise<TokenResponse>; result?: TokenResponse } =
        {
          promise: Promise.resolve().then(() => fn()),
        };

      locks.set(key, entry);

      try {
        const result = await entry.promise;
        entry.result = result;

        // Keep result cached to prevent immediate duplicates
        setTimeout(() => locks.delete(key), TIME.LOCK_CACHE);

        return result;
      } catch (err) {
        // Remove lock immediately on error to allow retry
        locks.delete(key);
        throw err;
      }
    },
  };
})();

/* ============================================================================
 * AUTH CLASS
 * ========================================================================== */
export class Auth {
  private s: Session;
  private save: () => Promise<void>;
  private api: Client;
  private pub: Client;
  private logger: Logger;

  private constructor(
    s: Session,
    save: () => Promise<void>,
    url: string,
    logger: Logger = defaultLogger,
  ) {
    this.s = s;
    this.save = save;
    this.logger = logger;
    this.api = new Client(url, { auth: async () => this.getToken() });
    this.pub = new Client(url, {});
  }

  private now = () => Math.floor(Date.now() / 1000);
  private hash = (s: string) => createHash("sha256").update(s).digest("hex");

  static async create(logger?: Logger): Promise<Auth> {
    const { cookies } = await import("next/headers");
    const session = await getIronSession<Session>(await cookies(), SESSION_CFG);
    return new Auth(session, () => session.save(), CFG.API_URL, logger);
  }

  /* ================= CORE: Token Management ================= */

  /**
   * Get valid access token - refreshes automatically if needed
   * This is called before EVERY authenticated request
   */
  private async getToken(): Promise<string> {
    const { at, rt, exp, la } = this.s;

    // Guard: No auth
    if (!at || !rt || !exp) {
      this.logger.warn("getToken: No authentication credentials");
      throw new AuthError(AuthErrorCode.NO_AUTH, "Not authenticated");
    }

    const now = this.now();

    // Guard: Idle timeout
    if (la && now - la > TIME.IDLE) {
      this.logger.info("getToken: Idle timeout exceeded", {
        lastActivity: la,
        idleTime: now - la,
      });
      await this.wipe();
      throw new AuthError(AuthErrorCode.IDLE_TIMEOUT, "Session timed out");
    }

    // Check if token needs refresh (5min before expiry)
    if (exp - now <= TIME.REFRESH) {
      try {
        await this.refresh(rt);
      } catch (err) {
        this.logger.error("getToken: Refresh failed", {
          error: err instanceof Error ? err.message : String(err),
          tokenExpiry: exp,
        });

        // Refresh failed - wipe session and throw
        await this.wipe();
        throw new AuthError(
          AuthErrorCode.REFRESH_FAILED,
          "Failed to refresh authentication",
          err,
        );
      }
    }

    // Update activity timestamp (throttled to avoid excessive writes)
    const currentTime = this.now();
    if (!this.s.la || currentTime - this.s.la >= TIME.TOUCH) {
      await this.set({ la: currentTime });
    }

    return this.s.at!;
  }

  /**
   * Refresh token with global lock (prevents race conditions)
   *
   * ✅ FIXED: Now properly handles the case where another instance refreshes
   * the token while this instance is waiting for the lock.
   */
  private async refresh(originalRt: string): Promise<void> {
    const now = this.now();

    // IMPORTANT: Pre-check BEFORE acquiring lock
    // Another instance might have already refreshed
    const preCheckRt = this.s.rt;
    const preCheckExp = this.s.exp;

    // Token already changed - another instance refreshed it
    if (preCheckRt !== originalRt) {
      this.logger.info("refresh: Token already refreshed by another instance", {
        version: this.s.v,
      });
      return;
    }

    // Token is fresh now - no need to refresh
    if (preCheckExp && preCheckExp - now > TIME.REFRESH) {
      this.logger.info("refresh: Token is still fresh", {
        ttl: preCheckExp - now,
      });
      return;
    }

    const key = this.hash(originalRt);

    // ✅ FIX: Lock now returns the actual refreshed tokens
    const freshTokens = await RefreshLock.run(key, async () => {
      // Double-check after acquiring lock
      const currentRt = this.s.rt;
      const currentExp = this.s.exp;
      const now = this.now();

      // Check 1: Token already changed (another instance refreshed it)
      if (currentRt !== originalRt) {
        this.logger.info(
          "refresh: Inside lock - token already changed, returning current tokens",
          { version: this.s.v },
        );

        // ✅ Return current valid tokens instead of making API call
        return {
          access_token: this.s.at!,
          refresh_token: this.s.rt!,
          expires_at: this.s.exp!,
        };
      }

      // Check 2: Token is fresh now (another instance just refreshed)
      if (currentExp && currentExp - now > TIME.REFRESH) {
        this.logger.info(
          "refresh: Inside lock - token is fresh, returning current tokens",
          { ttl: currentExp - now },
        );

        return {
          access_token: this.s.at!,
          refresh_token: this.s.rt!,
          expires_at: this.s.exp!,
        };
      }

      // Perform actual API call to refresh
      this.logger.info("refresh: Performing token refresh API call");

      try {
        const response = await this.pub.authentication.RefreshToken({
          refresh_token: originalRt,
        });

        // ✅ Type assertion with validation
        if (
          !response.access_token ||
          !response.refresh_token ||
          !response.expires_at
        ) {
          throw new Error("Invalid token response structure");
        }

        return {
          access_token: response.access_token,
          refresh_token: response.refresh_token,
          expires_at: response.expires_at,
        };
      } catch (err) {
        this.logger.error("refresh: API call failed", {
          error: err instanceof Error ? err.message : String(err),
        });
        throw new AuthError(
          AuthErrorCode.NETWORK_ERROR,
          "Token refresh API call failed",
          err,
        );
      }
    });

    // ✅ FIX: Always update with fresh tokens from lock
    // This ensures that even if another instance did the refresh,
    // we still get and store the latest tokens
    await this.set({
      at: freshTokens.access_token,
      rt: freshTokens.refresh_token,
      exp: freshTokens.expires_at,
      la: this.now(),
      v: (this.s.v || 0) + 1,
    });

    this.logger.info("refresh: Successfully updated session", {
      version: this.s.v,
      newExpiry: freshTokens.expires_at,
    });
  }

  /* ================= Helpers ================= */

  private async set(d: Partial<Session>): Promise<void> {
    Object.assign(this.s, d);
    await this.save();
  }

  private async wipe(): Promise<void> {
    this.logger.info("wipe: Clearing session", { version: this.s.v });
    Object.keys(this.s).forEach((k) => delete (this.s as any)[k]);
    try {
      await this.save();
    } catch (err) {
      this.logger.error("wipe: Failed to save cleared session", { error: err });
    }
  }

  /**
   * ✅ Type-safe token storage with validation
   */
  private async store(res: TokenResponse): Promise<void> {
    if (!res.access_token || !res.refresh_token || !res.expires_at) {
      throw new AuthError(
        AuthErrorCode.INVALID_SESSION,
        "Invalid token response structure",
      );
    }

    await this.set({
      at: res.access_token,
      rt: res.refresh_token,
      exp: res.expires_at,
      la: this.now(),
      v: (this.s.v || 0) + 1,
    });
  }

  /**
   * ✅ Helper to extract tokens from various auth response types
   */
  private extractTokens(
    res:
      | dto.SignInResponse
      | dto.MagicLinkVerifyResponse
      | dto.SignInSocialCallbackResponse,
  ): TokenResponse {
    if (!res.access_token || !res.refresh_token || !res.expires_at) {
      throw new AuthError(
        AuthErrorCode.INVALID_SESSION,
        "Auth response missing required token fields",
      );
    }

    return {
      access_token: res.access_token,
      refresh_token: res.refresh_token,
      expires_at: res.expires_at,
    };
  }

  /* ================= Public API ================= */

  async authed(): Promise<boolean> {
    try {
      await this.getToken();
      return true;
    } catch (err) {
      // Don't log here - getToken already logs
      return false;
    }
  }

  valid(): boolean {
    return !!(this.s.at && this.s.rt && this.s.exp && this.s.exp > this.now());
  }

  ver(): number {
    return this.s.v || 0;
  }

  ttl(): number {
    return this.s.exp ? Math.max(0, this.s.exp - this.now()) : 0;
  }

  async touch(): Promise<void> {
    const now = this.now();
    if (!this.s.la || now - this.s.la >= TIME.TOUCH) {
      await this.set({ la: now });
    }
  }

  /* ================= Auth ================= */

  async signIn(p: dto.SignInRequest): Promise<dto.SignInResponse> {
    await this.wipe();
    const res = await this.pub.authentication.SignIn(p);
    await this.store(this.extractTokens(res));
    return res;
  }

  signUp = (p: dto.SignUpRequest) => this.pub.authentication.SignUp(p);

  async signOut(): Promise<void> {
    const { at, rt } = this.s;
    try {
      if (at && rt) {
        await this.api.authentication.SignOut({
          access_token: at,
          refresh_token: rt,
        });
      }
    } catch (err) {
      this.logger.warn("signOut: API call failed", { error: err });
    }
    await this.wipe();
  }

  /* ================= Magic Link ================= */

  signInMagicLink = (p: dto.SignInMagicLinkRequest) =>
    this.pub.authentication.SignInMagicLink(p);

  async verifyMagicLink(token: string): Promise<dto.MagicLinkVerifyResponse> {
    await this.wipe();
    const res = await this.pub.authentication.MagicLinkVerify({ token });
    await this.store(this.extractTokens(res));
    return res;
  }

  /* ================= Social ================= */

  signInSocial = (p: dto.SignInSocialRequest) =>
    this.pub.authentication.SignInSocial(p);

  async signInSocialCallback(
    provider: string,
    p: dto.SignInSocialCallbackRequest,
  ): Promise<dto.SignInSocialCallbackResponse> {
    await this.wipe();
    const res = await this.pub.authentication.SignInSocialCallback(provider, p);
    await this.store(this.extractTokens(res));
    return res;
  }

  /* ================= Password ================= */

  changePassword = (p: dto.ChangePasswordRequest) =>
    this.api.authentication.ChangePassword(p);

  forgetPassword = (p: dto.ForgetPasswordRequest) =>
    this.pub.authentication.ForgetPassword(p);

  resetPassword = (p: dto.ResetPasswordRequest) =>
    this.pub.authentication.ResetPassword(p);

  /* ================= Email ================= */

  sendEmailVerification = (p: dto.SendEmailVerificationRequest) =>
    this.pub.authentication.SendEmailVerification(p);

  verifyEmail = (p: dto.VerifyEmailRequest) =>
    this.pub.authentication.VerifyEmail(p);

  /* ================= 2FA ================= */

  enableTwoFactor = (p: dto.EnableTwoFactorRequest) =>
    this.api.authentication.EnableTwoFactor(p);

  disableTwoFactor = () => this.api.authentication.DisableTwoFactor();

  verifyTwoFactor = (p: dto.VerifyTwoFactorRequest) =>
    this.api.authentication.VerifyTwoFactor(p);

  generateBackupCodes = () => this.api.authentication.GenerateBackupCodes();

  /* ================= Sessions ================= */

  getSessions = () => this.api.authentication.GetSessions();

  deleteSession = (id: string) => this.api.authentication.DeleteSession(id);

  /* ================= Organization ================= */

  createOrganization = (p: dto.CreateOrganizationRequest) =>
    this.api.authentication.CreateOrganization(p);

  getOrganizations = () => this.api.authentication.GetOrganizations();

  getOrganization = (id: string) => this.api.authentication.GetOrganization(id);

  updateOrganization = (id: string, p: dto.UpdateOrganizationRequest) =>
    this.api.authentication.UpdateOrganization(id, p);

  deleteOrganization = (id: string) =>
    this.api.authentication.DeleteOrganization(id);

  switchOrganization = (p: dto.SwitchOrganizationRequest) =>
    this.api.authentication.SwitchOrganization(p);

  /* ================= Members ================= */

  getMembers = (orgId: string) => this.api.authentication.GetMembers(orgId);

  updateMemberRole = (
    orgId: string,
    memberId: string,
    p: dto.UpdateMemberRoleRequest,
  ) => this.api.authentication.UpdateMemberRole(orgId, memberId, p);

  deleteMember = (orgId: string, memberId: string) =>
    this.api.authentication.DeleteMember(orgId, memberId);

  /* ================= Invitations ================= */

  createInvitation = (orgId: string, p: dto.CreateInvitationRequest) =>
    this.api.authentication.CreateInvitation(orgId, p);

  getInvitations = (orgId: string) =>
    this.api.authentication.GetInvitations(orgId);

  acceptInvitation = (orgId: string, inviteId: string) =>
    this.api.authentication.AcceptInvitation(orgId, inviteId);

  rejectInvitation = (orgId: string, inviteId: string) =>
    this.api.authentication.RejectInvitation(orgId, inviteId);

  cancelInvitation = (orgId: string, inviteId: string) =>
    this.api.authentication.CancelInvitation(orgId, inviteId);

  /* ================= User ================= */

  async getUser(force = false): Promise<dto.MeResponse | null> {
    if (!(await this.authed())) return null;

    const now = this.now();

    if (!force && this.s.me && now - this.s.me.t < TIME.CACHE) {
      return this.s.me.d;
    }

    try {
      const me = await this.api.authentication.Me();
      await this.set({
        me: { d: me, t: now },
        uid: me.session.user?.id,
      });
      return me;
    } catch (err) {
      this.logger.error("getUser: Failed to fetch user data", { error: err });
      await this.wipe();
      return null;
    }
  }

  async clearUserCache(): Promise<void> {
    await this.set({ me: undefined });
  }

  /* ================= Services ================= */

  get agents() {
    return this.api.agents;
  }

  get authentication() {
    return this.api.authentication;
  }

  get invoicing() {
    return this.api.invoicing;
  }

  get messaging() {
    return this.api.messaging;
  }

  get notifications() {
    return this.api.notifications;
  }

  get payments() {
    return this.api.payments;
  }

  get reviews() {
    return this.api.reviews;
  }

  get scheduling() {
    return this.api.scheduling;
  }

  get subscriptions() {
    return this.api.subscriptions;
  }

  get usage() {
    return this.api.usage;
  }
}

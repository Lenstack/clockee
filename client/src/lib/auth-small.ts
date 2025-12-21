import { getIronSession } from "iron-session";
import Client, { dto } from "@/generated/client";
import { createHash, timingSafeEqual } from "crypto";

/* ============================================================================
 * CONFIGURATION
 * ========================================================================== */
const ENV = {
  SECRET: process.env.SESSION_SECRET!,
  API_URL: process.env.API_URL!,
  APP_NAME: process.env.APP_NAME || "app_session",
  NODE_ENV: process.env.NODE_ENV,
} as const;

const TIMING = {
  REFRESH_WINDOW: 300, // 5min before expiry (seconds)
  INACTIVITY: 7200, // 2hr (seconds)
  CACHE_TTL: 86400, // 24hr (seconds)
  LOCK_TTL: 30, // 30s lock timeout
  ACTIVITY_THROTTLE: 60, // 1min between activity updates
} as const;

// Validation
if (!ENV.SECRET?.length || ENV.SECRET.length < 32) {
  throw new Error("SESSION_SECRET must be ≥32 chars");
}
if (!ENV.API_URL) throw new Error("API_URL required");

const SESSION_CONFIG = {
  password: ENV.SECRET,
  cookieName: ENV.APP_NAME,
  cookieOptions: {
    secure: ENV.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax" as const,
    maxAge: 2592000, // 30 days
    path: "/",
  },
} as const;

/* ============================================================================
 * TYPES
 * ========================================================================== */
interface ISession {
  at?: string; // access_token
  rt?: string; // refresh_token
  exp?: number; // expires_at (unix seconds)
  la?: number; // last_activity (unix seconds)
  v?: number; // version
  uid?: string; // user_id
  me?: { d: dto.MeResponse; t: number }; // cached user (unix seconds)
}

type AuthResponse =
  | dto.SignInResponse
  | dto.MagicLinkVerifyResponse
  | dto.SignInSocialCallbackResponse;

/* ============================================================================
 * CRYPTO UTILS - Constant Time Operations
 * ========================================================================== */
const hash = (s: string): string =>
  createHash("sha256").update(s).digest("hex");

const safeCompare = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  try {
    return timingSafeEqual(Buffer.from(a), Buffer.from(b));
  } catch {
    return false;
  }
};

/* ============================================================================
 * GLOBAL REFRESH LOCK - Singleton Pattern
 * Prevents duplicate refresh requests across all instances
 * ========================================================================== */
class RefreshLock {
  private static locks = new Map<string, Promise<AuthResponse>>();
  private static ts = new Map<string, number>();

  static async exec(
    key: string,
    fn: () => Promise<AuthResponse>,
  ): Promise<AuthResponse> {
    // Return existing promise if already refreshing
    const existing = this.locks.get(key);
    if (existing) return existing;

    // Create new refresh operation
    const promise = (async () => {
      this.ts.set(key, Date.now());
      try {
        return await fn();
      } finally {
        this.locks.delete(key);
        this.ts.delete(key);
      }
    })();

    this.locks.set(key, promise);
    return promise;
  }

  // Cleanup stale locks (called periodically)
  static cleanup(): void {
    const now = Date.now();
    for (const [k, t] of this.ts.entries()) {
      if (now - t > TIMING.LOCK_TTL * 1000) {
        this.locks.delete(k);
        this.ts.delete(k);
      }
    }
  }
}

// Cleanup stale locks every minute (only in Node.js environment)
if (typeof setInterval !== "undefined") {
  setInterval(() => RefreshLock.cleanup(), 60000);
}

/* ============================================================================
 * AUTH FACADE - Main Entry Point
 * ========================================================================== */
export class Auth {
  private s: ISession; // session reference
  private save: () => Promise<void>;
  private client: Client;
  private publicClient: Client;

  private constructor(
    session: ISession,
    saveFn: () => Promise<void>,
    apiUrl: string,
  ) {
    this.s = session;
    this.save = saveFn;

    // Authenticated client with auto-refresh
    this.client = new Client(apiUrl, {
      auth: async () => await this.token(),
    });

    // Public client (no auth)
    this.publicClient = new Client(apiUrl, {});
  }

  // Helper: Get current Unix timestamp in seconds
  private now(): number {
    return Math.floor(Date.now() / 1000);
  }

  static async create(): Promise<Auth> {
    const { cookies } = await import("next/headers");
    const iron = await getIronSession<ISession>(
      await cookies(),
      SESSION_CONFIG,
    );
    return new Auth(iron, () => iron.save(), ENV.API_URL);
  }

  /* ================= CORE TOKEN LOGIC ================= */

  /**
   * Get valid access token - handles refresh automatically
   * Silent operation: never throws user-facing errors
   */
  private async token(): Promise<string> {
    const { at, rt, exp, la } = this.s;

    // Guard: No session
    if (!at || !rt || !exp) throw new Error("NO_AUTH");

    const now = this.now();

    // Guard: Inactivity timeout (silent check, no save)
    if (la && now - la > TIMING.INACTIVITY) {
      await this.clear(); // Clear and throw
      throw new Error("INACTIVE");
    }

    // Refresh if needed (within window or expired)
    if (exp - now <= TIMING.REFRESH_WINDOW) {
      await this.refresh(rt);
    }

    // Return current token (refresh may have updated it)
    return this.s.at!;
  }

  /**
   * Refresh token with global lock (prevents race conditions)
   */
  private async refresh(currentRt: string): Promise<void> {
    const lockKey = hash(currentRt);

    try {
      // Execute refresh with global lock
      const res = await RefreshLock.exec(lockKey, async () => {
        // Double-check: another process may have refreshed
        if (this.s.rt !== currentRt) {
          // Token changed, return current state as response
          return {
            access_token: this.s.at!,
            refresh_token: this.s.rt!,
            expires_at: this.s.exp!,
          } as AuthResponse;
        }

        // Perform actual refresh
        return await this.publicClient.authentication.RefreshToken({
          refresh_token: currentRt,
        });
      });

      // Only update if token hasn't changed (prevents overwrite)
      if (this.s.rt === currentRt) {
        await this.update({
          at: res.access_token,
          rt: res.refresh_token,
          exp: res.expires_at,
          la: this.now(),
          v: (this.s.v || 0) + 1,
        });
      }
    } catch (err) {
      // Silent failure: clear session on refresh error
      //await this.clear();
      //throw new Error("REFRESH_FAILED");
      //
      //if request failed in second attempt
      if (err instanceof Error && err.message === "REFRESH_FAILED") {
        await this.clear();
        throw err;
      }
    }
  }

  /**
   * Update activity timestamp (throttled)
   * Call from Server Actions/Route Handlers
   */
  async touch(): Promise<void> {
    const now = this.now();
    if (!this.s.la || now - this.s.la >= TIMING.ACTIVITY_THROTTLE) {
      await this.update({ la: now });
    }
  }

  /* ================= SESSION HELPERS ================= */

  private async update(data: Partial<ISession>): Promise<void> {
    Object.assign(this.s, data);
    await this.save();
  }

  private async clear(): Promise<void> {
    Object.keys(this.s).forEach((k) => delete (this.s as any)[k]);
    try {
      await this.save();
    } catch {}
  }

  private async auth(res: AuthResponse): Promise<void> {
    await this.update({
      at: res.access_token,
      rt: res.refresh_token,
      exp: res.expires_at,
      la: this.now(),
      v: (this.s.v || 0) + 1,
    });
  }

  /* ================= PUBLIC API ================= */

  async authed(): Promise<boolean> {
    try {
      await this.token();
      return true;
    } catch {
      return false;
    }
  }

  isValid(): boolean {
    return !!(this.s.at && this.s.rt && this.s.exp && this.s.exp > this.now());
  }

  ver(): number {
    return this.s.v || 0;
  }

  ttl(): number {
    if (!this.s.exp) return 0;
    return Math.max(0, this.s.exp - this.now());
  }

  /* ================= AUTHENTICATION ================= */

  async signIn(p: dto.SignInRequest): Promise<dto.SignInResponse> {
    await this.clear();
    const res = await this.publicClient.authentication.SignIn(p);
    await this.auth(res);
    return res;
  }

  signUp = (p: dto.SignUpRequest) => this.publicClient.authentication.SignUp(p);

  async signOut(): Promise<void> {
    const { at, rt } = this.s;
    try {
      if (at && rt) {
        await this.client.authentication.SignOut({
          access_token: at,
          refresh_token: rt,
        });
      }
    } catch {
      // Silent failure on signout
    } finally {
      await this.clear();
    }
  }

  /* ================= MAGIC LINK ================= */

  signInMagicLink = (p: dto.SignInMagicLinkRequest) =>
    this.publicClient.authentication.SignInMagicLink(p);

  async verifyMagicLink(token: string): Promise<dto.MagicLinkVerifyResponse> {
    await this.clear();
    const res = await this.publicClient.authentication.MagicLinkVerify({
      token,
    });
    await this.auth(res);
    return res;
  }

  /* ================= SOCIAL AUTH ================= */

  signInSocial = (p: dto.SignInSocialRequest) =>
    this.publicClient.authentication.SignInSocial(p);

  async signInSocialCallback(
    provider: string,
    p: dto.SignInSocialCallbackRequest,
  ): Promise<dto.SignInSocialCallbackResponse> {
    await this.clear();
    const res = await this.publicClient.authentication.SignInSocialCallback(
      provider,
      p,
    );
    await this.auth(res);
    return res;
  }

  /* ================= PASSWORD ================= */

  changePassword = (p: dto.ChangePasswordRequest) =>
    this.client.authentication.ChangePassword(p);

  forgetPassword = (p: dto.ForgetPasswordRequest) =>
    this.publicClient.authentication.ForgetPassword(p);

  resetPassword = (p: dto.ResetPasswordRequest) =>
    this.publicClient.authentication.ResetPassword(p);

  /* ================= EMAIL VERIFICATION ================= */

  sendEmailVerification = (p: dto.SendEmailVerificationRequest) =>
    this.publicClient.authentication.SendEmailVerification(p);

  verifyEmail = (p: dto.VerifyEmailRequest) =>
    this.publicClient.authentication.VerifyEmail(p);

  /* ================= TWO-FACTOR ================= */

  enableTwoFactor = (p: dto.EnableTwoFactorRequest) =>
    this.client.authentication.EnableTwoFactor(p);

  disableTwoFactor = () => this.client.authentication.DisableTwoFactor();

  verifyTwoFactor = (p: dto.VerifyTwoFactorRequest) =>
    this.client.authentication.VerifyTwoFactor(p);

  generateBackupCodes = () => this.client.authentication.GenerateBackupCodes();

  /* ================= SESSION MANAGEMENT ================= */

  getSessions = () => this.client.authentication.GetSessions();

  deleteSession = (id: string) => this.client.authentication.DeleteSession(id);

  /* ================= ORGANIZATION ================= */

  createOrganization = (p: dto.CreateOrganizationRequest) =>
    this.client.authentication.CreateOrganization(p);

  getOrganizations = () => this.client.authentication.GetOrganizations();

  getOrganization = (id: string) =>
    this.client.authentication.GetOrganization(id);

  updateOrganization = (id: string, p: dto.UpdateOrganizationRequest) =>
    this.client.authentication.UpdateOrganization(id, p);

  deleteOrganization = (id: string) =>
    this.client.authentication.DeleteOrganization(id);

  switchOrganization = (p: dto.SwitchOrganizationRequest) =>
    this.client.authentication.SwitchOrganization(p);

  /* ================= MEMBERS ================= */

  getMembers = (orgId: string) => this.client.authentication.GetMembers(orgId);

  updateMemberRole = (
    orgId: string,
    memberId: string,
    p: dto.UpdateMemberRoleRequest,
  ) => this.client.authentication.UpdateMemberRole(orgId, memberId, p);

  deleteMember = (orgId: string, memberId: string) =>
    this.client.authentication.DeleteMember(orgId, memberId);

  /* ================= INVITATIONS ================= */

  createInvitation = (orgId: string, p: dto.CreateInvitationRequest) =>
    this.client.authentication.CreateInvitation(orgId, p);

  getInvitations = (orgId: string) =>
    this.client.authentication.GetInvitations(orgId);

  acceptInvitation = (orgId: string, inviteId: string) =>
    this.client.authentication.AcceptInvitation(orgId, inviteId);

  rejectInvitation = (orgId: string, inviteId: string) =>
    this.client.authentication.RejectInvitation(orgId, inviteId);

  cancelInvitation = (orgId: string, inviteId: string) =>
    this.client.authentication.CancelInvitation(orgId, inviteId);

  /* ================= USER ================= */

  async getUser(force = false): Promise<dto.MeResponse | null> {
    if (!(await this.authed())) return null;

    const now = this.now();

    // Return cached user if valid
    if (!force && this.s.me && now - this.s.me.t < TIMING.CACHE_TTL) {
      return this.s.me.d;
    }

    try {
      const me = await this.client.authentication.Me();
      await this.update({
        me: { d: me, t: now },
        uid: me.session.user?.id,
      });
      return me;
    } catch {
      await this.clear();
      return null;
    }
  }

  async clearUserCache(): Promise<void> {
    await this.update({ me: undefined });
  }

  /* ================= SERVICE ACCESS ================= */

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

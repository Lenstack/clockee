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

type AuthRes =
  | dto.SignInResponse
  | dto.MagicLinkVerifyResponse
  | dto.SignInSocialCallbackResponse;

/* ============================================================================
 * GLOBAL REFRESH LOCK - Prevents duplicate refresh across all instances
 * ========================================================================== */
const RefreshLock = (() => {
  const locks = new Map<
    string,
    { promise: Promise<AuthRes>; result?: AuthRes }
  >();

  return {
    async run(key: string, fn: () => Promise<AuthRes>): Promise<AuthRes> {
      // Check if lock exists
      const existing = locks.get(key);
      if (existing) {
        // If result is cached, return immediately
        if (existing.result) return existing.result;
        // Otherwise wait for the promise
        return existing.promise;
      }

      // Create new lock entry
      const entry: { promise: Promise<AuthRes>; result?: AuthRes } = {
        promise: Promise.resolve().then(() => fn()),
      };

      locks.set(key, entry);

      try {
        // Execute and cache result
        const result = await entry.promise;
        entry.result = result;

        // Keep result cached for 3 seconds to prevent immediate duplicates
        setTimeout(() => locks.delete(key), 3000);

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

  private constructor(s: Session, save: () => Promise<void>, url: string) {
    this.s = s;
    this.save = save;
    this.api = new Client(url, { auth: async () => this.getToken() });
    this.pub = new Client(url, {});
  }

  private now = () => Math.floor(Date.now() / 1000);
  private hash = (s: string) => createHash("sha256").update(s).digest("hex");

  static async create(): Promise<Auth> {
    const { cookies } = await import("next/headers");
    const session = await getIronSession<Session>(await cookies(), SESSION_CFG);
    return new Auth(session, () => session.save(), CFG.API_URL);
  }

  /* ================= CORE: Token Management ================= */

  /**
   * Get valid access token - refreshes automatically if needed
   * This is called before EVERY authenticated request
   */
  private async getToken(): Promise<string> {
    const { at, rt, exp, la } = this.s;

    // Guard: No auth
    if (!at || !rt || !exp) throw new Error("NO_AUTH");

    const now = this.now();

    // Guard: Idle timeout
    if (la && now - la > TIME.IDLE) {
      await this.wipe();
      throw new Error("IDLE_TIMEOUT");
    }

    // Check if token needs refresh
    if (exp - now <= TIME.REFRESH) {
      try {
        await this.refresh(rt);
        // Re-read session after refresh - it may have been updated
        if (!this.s.at || !this.s.rt || !this.s.exp) {
          throw new Error("REFRESH_FAILED");
        }
        // Verify the refreshed token is valid
        if (this.s.exp <= this.now()) {
          await this.wipe();
          throw new Error("TOKEN_EXPIRED");
        }
      } catch (error) {
        // Refresh failed, check if original token is still usable
        const currentExp = this.s.exp;
        if (
          !this.s.at ||
          !this.s.rt ||
          !currentExp ||
          currentExp <= this.now()
        ) {
          await this.wipe();
          throw new Error("TOKEN_EXPIRED");
        }
        // Original token still valid, continue with it
      }
    }

    // Update activity timestamp (throttled)
    const currentTime = this.now();
    if (!this.s.la || currentTime - this.s.la >= TIME.TOUCH) {
      await this.set({ la: currentTime });
    }

    // Return current token (may be refreshed or original)
    return this.s.at!;
  }

  /**
   * Refresh token with global lock (prevents race conditions)
   */
  private async refresh(rt: string): Promise<void> {
    const key = this.hash(rt);

    const res = await RefreshLock.run(key, async () => {
      // Triple-check after lock acquisition: token may have changed
      const currentRt = this.s.rt;
      const currentExp = this.s.exp;
      const now = this.now();

      // Check 1: Token changed by another instance
      if (currentRt !== rt) {
        // Verify the new token is valid
        if (!this.s.at || !currentExp || currentExp <= now) {
          // New token is invalid, try refreshing anyway
          return await this.pub.authentication.RefreshToken({
            refresh_token: rt,
          });
        }
        // Return current valid token
        return {
          access_token: this.s.at!,
          refresh_token: this.s.rt!,
          expires_at: this.s.exp!,
        } as AuthRes;
      }

      // Check 2: Token is fresh now (another instance refreshed)
      if (currentExp && currentExp - now > TIME.REFRESH) {
        return {
          access_token: this.s.at!,
          refresh_token: this.s.rt!,
          expires_at: this.s.exp!,
        } as AuthRes;
      }

      // Perform actual API call
      return await this.pub.authentication.RefreshToken({
        refresh_token: rt,
      });
    });

    // Only update if our token hasn't been superseded by a newer version
    const currentVersion = this.s.v || 0;
    const currentRt = this.s.rt;

    // Update if: original token is still current OR session is empty/invalid
    if (currentRt === rt || !currentRt || !this.s.exp) {
      await this.set({
        at: res.access_token,
        rt: res.refresh_token,
        exp: res.expires_at,
        la: this.now(),
        v: currentVersion + 1,
      });
    }
    // If token changed but is older (version check), update anyway
    else if (this.s.exp && this.s.exp < res.expires_at) {
      await this.set({
        at: res.access_token,
        rt: res.refresh_token,
        exp: res.expires_at,
        la: this.now(),
        v: currentVersion + 1,
      });
    }
  }

  /* ================= Helpers ================= */

  private async set(d: Partial<Session>): Promise<void> {
    Object.assign(this.s, d);
    await this.save();
  }

  private async wipe(): Promise<void> {
    Object.keys(this.s).forEach((k) => delete (this.s as any)[k]);
    try {
      await this.save();
    } catch {}
  }

  private async store(res: AuthRes): Promise<void> {
    await this.set({
      at: res.access_token,
      rt: res.refresh_token,
      exp: res.expires_at,
      la: this.now(),
      v: (this.s.v || 0) + 1,
    });
  }

  /* ================= Public API ================= */

  async authed(): Promise<boolean> {
    try {
      await this.getToken();
      return true;
    } catch {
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
    await this.store(res);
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
    } catch {}
    await this.wipe();
  }

  /* ================= Magic Link ================= */

  signInMagicLink = (p: dto.SignInMagicLinkRequest) =>
    this.pub.authentication.SignInMagicLink(p);

  async verifyMagicLink(token: string): Promise<dto.MagicLinkVerifyResponse> {
    await this.wipe();
    const res = await this.pub.authentication.MagicLinkVerify({ token });
    await this.store(res);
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
    await this.store(res);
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
    } catch {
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

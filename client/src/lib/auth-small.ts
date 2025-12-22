import { getIronSession, IronSession } from "iron-session";
import { cookies } from "next/headers";
import Client, { dto } from "@/generated/client";

/* ============================================================================
 * CONFIG & CONSTANTS
 * ========================================================================== */
const CFG = {
  SECRET: process.env.SESSION_SECRET!,
  API_URL: process.env.API_URL!,
  APP: process.env.APP_NAME || "app_session",
  PROD: process.env.NODE_ENV === "production",
} as const;

const TIME = {
  REFRESH_BUFFER: 300,
  IDLE_TIMEOUT: 7200,
  USER_CACHE: 86400,
  ACTIVITY_THROTTLE: 60,
} as const;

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

interface SessionData {
  at?: string; // access_token
  rt?: string; // refresh_token
  exp?: number; // expires_at (unix)
  la?: number; // last_activity (unix)
  uid?: string; // user_id
  me?: { d: dto.MeResponse; t: number }; // cache
}

let pendingRefreshPromise: Promise<string> | null = null;

/* ============================================================================
 * AUTH CLASS
 * ========================================================================== */
export class Auth {
  private api: Client;
  private pub: Client;
  private _session: IronSession<SessionData> | null = null;

  private constructor(private readonly readOnly: boolean = false) {
    this.api = new Client(CFG.API_URL, { auth: () => this.getToken() });
    this.pub = new Client(CFG.API_URL, {});
  }

  private now = () => Math.floor(Date.now() / 1000);

  /* ================= FACTORIES ================= */

  static async create(): Promise<Auth> {
    return new Auth(false);
  }

  static async createReadOnly(): Promise<Auth> {
    return new Auth(true);
  }

  /* ================= SESSION CORE ================= */

  private async getSession(): Promise<IronSession<SessionData>> {
    if (!this._session) {
      this._session = await getIronSession<SessionData>(
        await cookies(),
        SESSION_CFG,
      );
    }
    return this._session;
  }

  private async getToken(): Promise<string> {
    const session = await this.getSession();
    const { at, rt, exp, la } = session;

    if (!at || !rt || !exp) throw new Error("UNAUTHORIZED");

    const currentTime = this.now();

    // 1.Validate Inactivity (2h)
    if (la && currentTime - la > TIME.IDLE_TIMEOUT) {
      await this.signOut();
      throw new Error("SESSION_EXPIRED_BY_INACTIVITY");
    }

    // 2. Validate Token Validity (with 5min margin)
    if (exp - currentTime > TIME.REFRESH_BUFFER) {
      // Throttle for don't save in cookie every micro-request
      if (
        !this.readOnly &&
        (!la || currentTime - la > TIME.ACTIVITY_THROTTLE)
      ) {
        session.la = currentTime;
        await session.save();
      }
      return at;
    }

    // 3. Refresh Token with concurrency locking
    if (this.readOnly) throw new Error("TOKEN_EXPIRED_READ_ONLY");

    // If already refreshing, all threads wait for the same promise
    if (pendingRefreshPromise) return pendingRefreshPromise;

    pendingRefreshPromise = (async () => {
      try {
        const res = await this.pub.authentication.RefreshToken({
          refresh_token: rt,
        });

        if (!res.access_token || !res.refresh_token)
          throw new Error("INVALID_REFRESH_RESPONSE");

        session.at = res.access_token;
        session.rt = res.refresh_token;
        session.exp = res.expires_at;
        session.la = this.now();
        await session.save();

        return res.access_token;
      } catch (error) {
        await this.signOut();
        throw error;
      } finally {
        pendingRefreshPromise = null;
      }
    })();

    return pendingRefreshPromise;
  }

  /* ================= AUTH METHODS ================= */

  async isAuthenticated(): Promise<boolean> {
    try {
      await this.getToken();
      return true;
    } catch {
      return false;
    }
  }

  async signIn(p: dto.SignInRequest): Promise<dto.SignInResponse> {
    const session = await this.getSession();
    await session.destroy(); // Clear previous trace

    const res = await this.pub.authentication.SignIn(p);

    const newSession = await this.getSession();
    Object.assign(newSession, {
      at: res.access_token,
      rt: res.refresh_token,
      exp: res.expires_at,
      la: this.now(),
    });
    await newSession.save();
    return res;
  }

  async signUp(p: dto.SignUpRequest) {
    return await this.pub.authentication.SignUp(p);
  }

  async signOut(): Promise<void> {
    const session = await this.getSession();
    try {
      if (session.at && session.rt) {
        await this.pub.authentication.SignOut({
          access_token: session.at,
          refresh_token: session.rt,
        });
      }
    } catch {
      /* Fail silent */
    }
    await session.destroy();
    this._session = null;
  }

  /* ================= MAGIC LINK & SOCIAL ================= */

  async signInMagicLink(p: dto.SignInMagicLinkRequest) {
    return await this.pub.authentication.SignInMagicLink(p);
  }

  async verifyMagicLink(token: string): Promise<dto.MagicLinkVerifyResponse> {
    const res = await this.pub.authentication.MagicLinkVerify({ token });
    const session = await this.getSession();
    Object.assign(session, {
      at: res.access_token,
      rt: res.refresh_token,
      exp: res.expires_at,
      la: this.now(),
    });
    await session.save();
    return res;
  }

  async signInSocial(p: dto.SignInSocialRequest) {
    return await this.pub.authentication.SignInSocial(p);
  }

  async signInSocialCallback(
    provider: string,
    p: dto.SignInSocialCallbackRequest,
  ) {
    const res = await this.pub.authentication.SignInSocialCallback(provider, p);
    const session = await this.getSession();
    Object.assign(session, {
      at: res.access_token,
      rt: res.refresh_token,
      exp: res.expires_at,
      la: this.now(),
    });
    await session.save();
    return res;
  }

  /* ================= PASSWORD & EMAIL ================= */

  async changePassword(p: dto.ChangePasswordRequest) {
    await this.api.authentication.ChangePassword(p);
  }
  async forgetPassword(p: dto.ForgetPasswordRequest) {
    await this.pub.authentication.ForgetPassword(p);
  }
  async resetPassword(p: dto.ResetPasswordRequest) {
    await this.pub.authentication.ResetPassword(p);
  }
  async sendEmailVerification(p: dto.SendEmailVerificationRequest) {
    await this.pub.authentication.SendEmailVerification(p);
  }
  async verifyEmail(p: dto.VerifyEmailRequest) {
    await this.pub.authentication.VerifyEmail(p);
  }

  /* ================= 2FA ================= */

  async enableTwoFactor(p: dto.EnableTwoFactorRequest) {
    return await this.api.authentication.EnableTwoFactor(p);
  }
  async disableTwoFactor() {
    await this.api.authentication.DisableTwoFactor();
  }
  async verifyTwoFactor(p: dto.VerifyTwoFactorRequest) {
    await this.api.authentication.VerifyTwoFactor(p);
  }
  async generateBackupCodes() {
    return await this.api.authentication.GenerateBackupCodes();
  }

  /* ================= SESSIONS ================= */

  async getSessions() {
    return await this.api.authentication.GetSessions();
  }
  async deleteSession(id: string) {
    await this.api.authentication.DeleteSession(id);
  }

  /* ================= ORGANIZATION & MEMBERS ================= */

  async createOrganization(p: dto.CreateOrganizationRequest) {
    return await this.api.authentication.CreateOrganization(p);
  }
  async getOrganizations() {
    return await this.api.authentication.GetOrganizations();
  }
  async getOrganization(id: string) {
    return await this.api.authentication.GetOrganization(id);
  }
  async updateOrganization(id: string, p: dto.UpdateOrganizationRequest) {
    return await this.api.authentication.UpdateOrganization(id, p);
  }
  async deleteOrganization(id: string) {
    await this.api.authentication.DeleteOrganization(id);
  }
  async switchOrganization(p: dto.SwitchOrganizationRequest) {
    return await this.api.authentication.SwitchOrganization(p);
  }

  async getMembers(orgId: string) {
    return await this.api.authentication.GetMembers(orgId);
  }
  async updateMemberRole(
    orgId: string,
    memberId: string,
    p: dto.UpdateMemberRoleRequest,
  ) {
    await this.api.authentication.UpdateMemberRole(orgId, memberId, p);
  }
  async deleteMember(orgId: string, memberId: string) {
    await this.api.authentication.DeleteMember(orgId, memberId);
  }

  /* ================= INVITATIONS ================= */

  async createInvitation(orgId: string, p: dto.CreateInvitationRequest) {
    return await this.api.authentication.CreateInvitation(orgId, p);
  }
  async getInvitations(orgId: string) {
    return await this.api.authentication.GetInvitations(orgId);
  }
  async acceptInvitation(orgId: string, inviteId: string) {
    await this.api.authentication.AcceptInvitation(orgId, inviteId);
  }
  async rejectInvitation(orgId: string, inviteId: string) {
    await this.api.authentication.RejectInvitation(orgId, inviteId);
  }
  async cancelInvitation(orgId: string, inviteId: string) {
    await this.api.authentication.CancelInvitation(orgId, inviteId);
  }

  /* ================= USER DATA & CACHE ================= */

  async getUser(force = false): Promise<dto.MeResponse | null> {
    if (!(await this.isAuthenticated())) return null;

    const session = await this.getSession();
    const now = this.now();

    if (!force && session.me && now - session.me.t < TIME.USER_CACHE) {
      return session.me.d;
    }

    try {
      const me = await this.api.authentication.Me();
      if (!this.readOnly) {
        session.me = { d: me, t: now };
        session.uid = me.session.user?.id;
        await session.save();
      }
      return me;
    } catch {
      return null;
    }
  }

  async clearUserCache(): Promise<void> {
    const session = await this.getSession();
    session.me = undefined;
    await session.save();
  }

  /* ================= SERVICES GETTERS ================= */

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

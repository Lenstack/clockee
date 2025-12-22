import { getIronSession, IronSession } from "iron-session";
import Client, { dto } from "@/generated/client";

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
  REFRESH_BUFFER: 300, // Refresh 5min before expiry
  IDLE_TIMEOUT: 7200, // 2hr idle timeout
  USER_CACHE: 86400, // 24hr user cache
  ACTIVITY_THROTTLE: 60, // 1min activity throttle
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
  uid?: string; // user_id
  me?: { d: dto.MeResponse; t: number }; // user cache
}

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

/* ============================================================================
 * AUTH CLASS - Simplified
 * ========================================================================== */
export class Auth {
  private cookieStore: Awaited<
    ReturnType<typeof import("next/headers").cookies>
  >;
  private api: Client;
  private pub: Client;

  private constructor(
    cookieStore: Awaited<ReturnType<typeof import("next/headers").cookies>>,
  ) {
    this.cookieStore = cookieStore;
    this.api = new Client(CFG.API_URL, { auth: async () => this.getToken() });
    this.pub = new Client(CFG.API_URL, {});
  }

  private now = () => Math.floor(Date.now() / 1000);

  static async create(): Promise<Auth> {
    const { cookies } = await import("next/headers");
    return new Auth(await cookies());
  }

  /* ================= CORE: Session Management ================= */

  /**
   * Always get fresh session from cookie
   * Cookie is the single source of truth - no stale in-memory state
   */
  private async getSession(): Promise<IronSession<Session>> {
    return await getIronSession<Session>(this.cookieStore, SESSION_CFG);
  }

  /**
   * Save session to cookie
   */
  private async saveSession(data: Partial<Session>): Promise<void> {
    const session = await this.getSession();
    Object.assign(session, data);
    await session.save();
  }

  /**
   * Clear session completely
   */
  private async clearSession(): Promise<void> {
    const session = await this.getSession();
    const sessionData = session as any;
    Object.keys(sessionData).forEach((k) => {
      if (k !== "save" && k !== "destroy") {
        delete sessionData[k];
      }
    });
    await session.save();
  }

  /* ================= CORE: Token Management ================= */

  /**
   * Get valid access token
   * Simple logic: Check expiry → Refresh if needed → Return token
   */
  private async getToken(): Promise<string> {
    // Always read fresh state from cookie
    const session = await this.getSession();
    const { at, rt, exp, la } = session;

    // Guard: No auth
    if (!at || !rt || !exp) {
      throw new Error("NO_AUTH");
    }

    const now = this.now();

    // Guard: Idle timeout
    if (la && now - la > TIME.IDLE_TIMEOUT) {
      await this.clearSession();
      throw new Error("IDLE_TIMEOUT");
    }

    // Check if needs refresh (5min before expiry)
    const needsRefresh = exp - now <= TIME.REFRESH_BUFFER;

    if (needsRefresh) {
      try {
        // Try to refresh - might fail if another instance already did it
        await this.refreshToken(rt);

        // Re-read session after refresh to get new token
        const refreshedSession = await this.getSession();
        return refreshedSession.at!;
      } catch (err) {
        // Refresh failed - sign out
        await this.clearSession();
        throw new Error("REFRESH_FAILED");
      }
    }

    // Update activity (throttled)
    if (!la || now - la >= TIME.ACTIVITY_THROTTLE) {
      await this.saveSession({ la: now });
    }

    return at;
  }

  /**
   * Refresh token - Simple and idempotent
   * If another instance already refreshed, we'll detect it and skip
   */
  private async refreshToken(originalRt: string): Promise<void> {
    // Re-read session before refresh (another instance might have refreshed)
    const currentSession = await this.getSession();

    // If token changed, another instance already refreshed - we're done
    if (currentSession.rt !== originalRt) {
      return;
    }

    // If token is fresh now, no need to refresh
    const now = this.now();
    if (currentSession.exp && currentSession.exp - now > TIME.REFRESH_BUFFER) {
      return;
    }

    // Make refresh API call
    const response = await this.pub.authentication.RefreshToken({
      refresh_token: originalRt,
    });

    // Validate response
    if (
      !response.access_token ||
      !response.refresh_token ||
      !response.expires_at
    ) {
      throw new Error("INVALID_REFRESH_RESPONSE");
    }

    // Save new tokens
    await this.saveSession({
      at: response.access_token,
      rt: response.refresh_token,
      exp: response.expires_at,
      la: now,
    });
  }

  /* ================= Client Factory ================= */

  /**
   * Get authenticated API client
   */
  private async getAuthClient(): Promise<Client> {
    return new Client(CFG.API_URL, {
      auth: async () => this.getToken(),
    });
  }

  /**
   * Get public API client (no auth)
   */
  private getPublicClient(): Client {
    return new Client(CFG.API_URL, {});
  }

  /* ================= Public API ================= */

  async isAuthenticated(): Promise<boolean> {
    try {
      await this.getToken();
      return true;
    } catch {
      return false;
    }
  }

  async isValid(): Promise<boolean> {
    const session = await this.getSession();
    const { at, rt, exp } = session;
    return !!(at && rt && exp && exp > this.now());
  }

  async getTTL(): Promise<number> {
    const session = await this.getSession();
    return session.exp ? Math.max(0, session.exp - this.now()) : 0;
  }

  /* ================= Auth Methods ================= */

  async signIn(p: dto.SignInRequest): Promise<dto.SignInResponse> {
    await this.clearSession();
    const res = await this.pub.authentication.SignIn(p);

    await this.saveSession({
      at: res.access_token,
      rt: res.refresh_token,
      exp: res.expires_at,
      la: this.now(),
    });

    return res;
  }

  async signUp(p: dto.SignUpRequest): Promise<dto.SignUpResponse> {
    return await this.pub.authentication.SignUp(p);
  }

  async signOut(): Promise<void> {
    const session = await this.getSession();
    const { at, rt } = session;

    try {
      if (at && rt) {
        await this.pub.authentication.SignOut({
          access_token: at,
          refresh_token: rt,
        });
      }
    } catch {
      // Ignore signout errors - still clear session
    }

    await this.clearSession();
  }

  /* ================= Magic Link ================= */

  async signInMagicLink(p: dto.SignInMagicLinkRequest): Promise<void> {
    await this.pub.authentication.SignInMagicLink(p);
  }

  async verifyMagicLink(token: string): Promise<dto.MagicLinkVerifyResponse> {
    await this.clearSession();
    const res = await this.pub.authentication.MagicLinkVerify({ token });

    await this.saveSession({
      at: res.access_token,
      rt: res.refresh_token,
      exp: res.expires_at,
      la: this.now(),
    });

    return res;
  }

  /* ================= Social ================= */

  async signInSocial(
    p: dto.SignInSocialRequest,
  ): Promise<dto.SignInSocialResponse> {
    return await this.pub.authentication.SignInSocial(p);
  }

  async signInSocialCallback(
    provider: string,
    p: dto.SignInSocialCallbackRequest,
  ): Promise<dto.SignInSocialCallbackResponse> {
    await this.clearSession();
    const res = await this.pub.authentication.SignInSocialCallback(provider, p);

    await this.saveSession({
      at: res.access_token,
      rt: res.refresh_token,
      exp: res.expires_at,
      la: this.now(),
    });

    return res;
  }

  /* ================= Password ================= */

  async changePassword(p: dto.ChangePasswordRequest): Promise<void> {
    await this.api.authentication.ChangePassword(p);
  }

  async forgetPassword(p: dto.ForgetPasswordRequest): Promise<void> {
    await this.pub.authentication.ForgetPassword(p);
  }

  async resetPassword(p: dto.ResetPasswordRequest): Promise<void> {
    await this.pub.authentication.ResetPassword(p);
  }

  /* ================= Email ================= */

  async sendEmailVerification(
    p: dto.SendEmailVerificationRequest,
  ): Promise<void> {
    await this.pub.authentication.SendEmailVerification(p);
  }

  async verifyEmail(p: dto.VerifyEmailRequest): Promise<void> {
    await this.pub.authentication.VerifyEmail(p);
  }

  /* ================= 2FA ================= */

  async enableTwoFactor(
    p: dto.EnableTwoFactorRequest,
  ): Promise<dto.EnableTwoFactorResponse> {
    return await this.api.authentication.EnableTwoFactor(p);
  }

  async disableTwoFactor(): Promise<void> {
    await this.api.authentication.DisableTwoFactor();
  }

  async verifyTwoFactor(p: dto.VerifyTwoFactorRequest): Promise<void> {
    await this.api.authentication.VerifyTwoFactor(p);
  }

  async generateBackupCodes(): Promise<dto.GenerateBackupCodesResponse> {
    return await this.api.authentication.GenerateBackupCodes();
  }

  /* ================= Sessions ================= */

  async getSessions(): Promise<dto.GetSessionsResponse> {
    return await this.api.authentication.GetSessions();
  }

  async deleteSession(id: string): Promise<void> {
    await this.api.authentication.DeleteSession(id);
  }

  /* ================= Organization ================= */

  async createOrganization(
    p: dto.CreateOrganizationRequest,
  ): Promise<dto.CreateOrganizationResponse> {
    return await this.api.authentication.CreateOrganization(p);
  }

  async getOrganizations(): Promise<dto.GetOrganizationsResponse> {
    return await this.api.authentication.GetOrganizations();
  }

  async getOrganization(id: string): Promise<dto.GetOrganizationResponse> {
    return await this.api.authentication.GetOrganization(id);
  }

  async updateOrganization(
    id: string,
    p: dto.UpdateOrganizationRequest,
  ): Promise<dto.UpdateOrganizationResponse> {
    return await this.api.authentication.UpdateOrganization(id, p);
  }

  async deleteOrganization(id: string): Promise<void> {
    await this.api.authentication.DeleteOrganization(id);
  }

  async switchOrganization(
    p: dto.SwitchOrganizationRequest,
  ): Promise<dto.SwitchOrganizationResponse> {
    return await this.api.authentication.SwitchOrganization(p);
  }

  /* ================= Members ================= */

  async getMembers(orgId: string): Promise<dto.GetMembersResponse> {
    return await this.api.authentication.GetMembers(orgId);
  }

  async updateMemberRole(
    orgId: string,
    memberId: string,
    p: dto.UpdateMemberRoleRequest,
  ): Promise<void> {
    await this.api.authentication.UpdateMemberRole(orgId, memberId, p);
  }

  async deleteMember(orgId: string, memberId: string): Promise<void> {
    await this.api.authentication.DeleteMember(orgId, memberId);
  }

  /* ================= Invitations ================= */

  async createInvitation(
    orgId: string,
    p: dto.CreateInvitationRequest,
  ): Promise<dto.CreateInvitationResponse> {
    return await this.api.authentication.CreateInvitation(orgId, p);
  }

  async getInvitations(orgId: string): Promise<dto.GetInvitationsResponse> {
    return await this.api.authentication.GetInvitations(orgId);
  }

  async acceptInvitation(orgId: string, inviteId: string): Promise<void> {
    await this.api.authentication.AcceptInvitation(orgId, inviteId);
  }

  async rejectInvitation(orgId: string, inviteId: string): Promise<void> {
    await this.api.authentication.RejectInvitation(orgId, inviteId);
  }

  async cancelInvitation(orgId: string, inviteId: string): Promise<void> {
    await this.api.authentication.CancelInvitation(orgId, inviteId);
  }

  /* ================= User ================= */

  async getUser(force = false): Promise<dto.MeResponse | null> {
    if (!(await this.isAuthenticated())) return null;

    const session = await this.getSession();
    const now = this.now();

    // Use cache if available and not forced
    if (!force && session.me && now - session.me.t < TIME.USER_CACHE) {
      return session.me.d;
    }

    try {
      const me = await this.api.authentication.Me();

      await this.saveSession({
        me: { d: me, t: now },
        uid: me.session.user?.id,
      });

      return me;
    } catch {
      await this.clearSession();
      return null;
    }
  }

  async clearUserCache(): Promise<void> {
    await this.saveSession({ me: undefined });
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

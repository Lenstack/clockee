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
  REFRESH_BUFFER: 300, // 5min antes de expirar
  IDLE_TIMEOUT: 7200, // 2h inactividad
  USER_CACHE: 86400, // 24h cache usuario
  ACTIVITY_THROTTLE: 60, // 1min throttle actividad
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
interface SessionData {
  at?: string; // access_token
  rt?: string; // refresh_token
  exp?: number; // expires_at (unix sec)
  la?: number; // last_activity (unix sec)
  uid?: string; // user_id
  me?: { d: dto.MeResponse; t: number }; // user cache
}

/* ============================================================================
 * REFRESH STATE MANAGER
 * ========================================================================== */
class RefreshStateManager {
  private activeRefresh: Promise<RefreshResult> | null = null;
  private refreshingTokenHash: string | null = null;

  async getOrCreateRefresh(
    tokenHash: string,
    executor: () => Promise<RefreshResult>,
  ): Promise<RefreshResult> {
    if (this.activeRefresh && this.refreshingTokenHash === tokenHash) {
      return await this.activeRefresh;
    }

    if (this.activeRefresh && this.refreshingTokenHash !== tokenHash) {
      try {
        await this.activeRefresh;
      } catch {
        // Ignorar error del refresh anterior
      }
      return { type: "outdated" };
    }

    this.refreshingTokenHash = tokenHash;
    this.activeRefresh = executor();

    try {
      const result = await this.activeRefresh;
      return result;
    } finally {
      this.activeRefresh = null;
      this.refreshingTokenHash = null;
    }
  }

  reset(): void {
    this.activeRefresh = null;
    this.refreshingTokenHash = null;
  }
}

type RefreshResult =
  | { type: "success"; accessToken: string }
  | { type: "outdated" }
  | { type: "failed"; error: string };

/* ============================================================================
 * AUTH CLASS - Production Ready
 * ========================================================================== */
export class Auth {
  private cookieStore: Awaited<
    ReturnType<typeof import("next/headers").cookies>
  >;
  private api: Client;
  private pub: Client;
  private readOnly: boolean;

  // Estado global de refresh (singleton pattern)
  private static refreshManager = new RefreshStateManager();

  private constructor(
    cookieStore: Awaited<ReturnType<typeof import("next/headers").cookies>>,
    readOnly = false,
  ) {
    this.cookieStore = cookieStore;
    this.readOnly = readOnly;
    this.api = new Client(CFG.API_URL, { auth: async () => this.getToken() });
    this.pub = new Client(CFG.API_URL, {});
  }

  private now = () => Math.floor(Date.now() / 1000);

  /**
   * Create Auth instance for Server Actions/Route Handlers (can modify cookies)
   */
  static async create(): Promise<Auth> {
    const { cookies } = await import("next/headers");
    return new Auth(await cookies(), false);
  }

  /**
   * Create read-only Auth instance for React Server Components
   * Will throw error if token refresh is needed
   */
  static async createReadOnly(): Promise<Auth> {
    const { cookies } = await import("next/headers");
    return new Auth(await cookies(), true);
  }

  /* ================= SESSION MANAGEMENT ================= */

  private async getSession(): Promise<IronSession<SessionData>> {
    return await getIronSession<SessionData>(this.cookieStore, SESSION_CFG);
  }

  private async saveSession(data: Partial<SessionData>): Promise<void> {
    if (this.readOnly) {
      throw new Error(
        "Cannot modify session in read-only mode. Use Auth.create() in Server Actions or Route Handlers.",
      );
    }
    const session = await this.getSession();
    Object.assign(session, data);
    await session.save();
  }

  private async clearSession(): Promise<void> {
    if (this.readOnly) {
      throw new Error(
        "Cannot clear session in read-only mode. Use Auth.create() in Server Actions or Route Handlers.",
      );
    }
    const session = await this.getSession();
    const sessionData = session as any;
    Object.keys(sessionData).forEach((k) => {
      if (k !== "save" && k !== "destroy") delete sessionData[k];
    });
    await session.save();
    Auth.refreshManager.reset();
  }

  /* ================= TOKEN VALIDATION ================= */

  private isTokenValid(exp: number | undefined): boolean {
    if (!exp) return false;
    const ttl = exp - this.now();
    return ttl > TIME.REFRESH_BUFFER;
  }

  private hashToken(token: string): string {
    return token.slice(-16);
  }

  /* ================= TOKEN MANAGEMENT - CORE ================= */

  /**
   * Get valid access token (read-only mode will fail if refresh needed)
   */
  private async getToken(): Promise<string> {
    const session = await this.getSession();
    const { at, rt, exp, la } = session;

    // No autenticado
    if (!at || !rt || !exp) {
      throw new Error("NO_AUTH");
    }

    const now = this.now();

    // Timeout por inactividad
    if (la && now - la > TIME.IDLE_TIMEOUT) {
      if (this.readOnly) {
        throw new Error("IDLE_TIMEOUT_READONLY");
      }
      await this.clearSession();
      throw new Error("IDLE_TIMEOUT");
    }

    // Token válido - actualizar actividad y retornar
    if (this.isTokenValid(exp)) {
      if (!this.readOnly && (!la || now - la >= TIME.ACTIVITY_THROTTLE)) {
        // Fire-and-forget: no bloquear el request por actualizar actividad
        this.saveSession({ la: now }).catch(() => {});
      }
      return at;
    }

    // Token necesita refresh - fallar en modo read-only
    if (this.readOnly) {
      throw new Error(
        "TOKEN_REFRESH_REQUIRED: Cannot refresh token in read-only mode. Redirect to login or use Server Action.",
      );
    }

    return await this.performRefresh(rt);
  }

  private async performRefresh(currentRt: string): Promise<string> {
    const tokenHash = this.hashToken(currentRt);

    const result = await Auth.refreshManager.getOrCreateRefresh(tokenHash, () =>
      this.executeRefresh(currentRt),
    );

    if (result.type === "outdated") {
      const session = await this.getSession();

      if (!session.at || !session.rt || !session.exp) {
        await this.clearSession();
        throw new Error(
          "REFRESH_FAILED: No valid session after concurrent refresh",
        );
      }

      return session.at;
    }

    if (result.type === "failed") {
      throw new Error(result.error);
    }

    return result.accessToken;
  }

  private async executeRefresh(originalRt: string): Promise<RefreshResult> {
    try {
      const preCheck = await this.getSession();

      if (preCheck.rt && preCheck.rt !== originalRt) {
        if (this.isTokenValid(preCheck.exp)) {
          return { type: "success", accessToken: preCheck.at! };
        }
        return { type: "failed", error: "INVALID_NEW_TOKEN" };
      }

      if (this.isTokenValid(preCheck.exp)) {
        return { type: "success", accessToken: preCheck.at! };
      }

      const response = await this.pub.authentication.RefreshToken({
        refresh_token: originalRt,
      });

      if (
        !response.access_token ||
        !response.refresh_token ||
        !response.expires_at
      ) {
        return { type: "failed", error: "INVALID_REFRESH_RESPONSE" };
      }

      if (response.expires_at <= this.now()) {
        return { type: "failed", error: "EXPIRED_TOKEN_RECEIVED" };
      }

      await this.saveSession({
        at: response.access_token,
        rt: response.refresh_token,
        exp: response.expires_at,
        la: this.now(),
      });

      return { type: "success", accessToken: response.access_token };
    } catch (error) {
      console.error("[Auth] Refresh failed:", error);
      await this.clearSession();

      return {
        type: "failed",
        error: error instanceof Error ? error.message : "REFRESH_FAILED",
      };
    }
  }

  /* ================= PUBLIC AUTH METHODS ================= */

  async isAuthenticated(): Promise<boolean> {
    try {
      await this.getToken();
      return true;
    } catch (error) {
      // En modo read-only, si necesita refresh consideramos no autenticado
      if (
        this.readOnly &&
        error instanceof Error &&
        error.message.includes("TOKEN_REFRESH_REQUIRED")
      ) {
        return false;
      }
      return false;
    }
  }

  async isValid(): Promise<boolean> {
    const session = await this.getSession();
    const { at, rt, exp } = session;
    return !!(at && rt && exp && this.isTokenValid(exp));
  }

  async getTTL(): Promise<number> {
    const session = await this.getSession();
    return session.exp ? Math.max(0, session.exp - this.now()) : 0;
  }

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
      // Ignorar errores de signout
    }

    await this.clearSession();
  }

  /* ================= MAGIC LINK ================= */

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

  /* ================= SOCIAL ================= */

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

  /* ================= PASSWORD ================= */

  async changePassword(p: dto.ChangePasswordRequest): Promise<void> {
    await this.api.authentication.ChangePassword(p);
  }

  async forgetPassword(p: dto.ForgetPasswordRequest): Promise<void> {
    await this.pub.authentication.ForgetPassword(p);
  }

  async resetPassword(p: dto.ResetPasswordRequest): Promise<void> {
    await this.pub.authentication.ResetPassword(p);
  }

  /* ================= EMAIL ================= */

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

  /* ================= SESSIONS ================= */

  async getSessions(): Promise<dto.GetSessionsResponse> {
    return await this.api.authentication.GetSessions();
  }

  async deleteSession(id: string): Promise<void> {
    await this.api.authentication.DeleteSession(id);
  }

  /* ================= ORGANIZATION ================= */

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

  /* ================= MEMBERS ================= */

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

  /* ================= INVITATIONS ================= */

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

  /* ================= USER ================= */

  async getUser(force = false): Promise<dto.MeResponse | null> {
    if (!(await this.isAuthenticated())) return null;

    const session = await this.getSession();
    const now = this.now();

    if (!force && session.me && now - session.me.t < TIME.USER_CACHE) {
      return session.me.d;
    }

    try {
      const me = await this.api.authentication.Me();

      // Solo guardar cache si no estamos en modo read-only
      if (!this.readOnly) {
        await this.saveSession({
          me: { d: me, t: now },
          uid: me.session.user?.id,
        });
      }

      return me;
    } catch (error) {
      // Solo limpiar sesión si no estamos en modo read-only
      if (!this.readOnly) {
        await this.clearSession();
      }
      return null;
    }
  }

  async clearUserCache(): Promise<void> {
    await this.saveSession({ me: undefined });
  }

  /* ================= SERVICES ================= */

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

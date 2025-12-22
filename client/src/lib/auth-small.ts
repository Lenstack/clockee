import { getIronSession, IronSession } from "iron-session";
import Client, { dto } from "@/generated/client";

/* ============================================================================
 * CONFIG & CONSTANTS
 * ========================================================================== */
const CFG = {
  SECRET: process.env.SESSION_SECRET!,
  API_URL: process.env.API_URL!,
  APP: process.env.APP_NAME || "app",
  PROD: process.env.NODE_ENV === "production",
} as const;

const TIME = {
  REFRESH_BUFFER: 300, // 5 min antes de expirar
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
    maxAge: 2592000, // 30 días
    path: "/",
  },
} as const;

/* ============================================================================
 * TYPES
 * ========================================================================== */
interface SessionData {
  at?: string; // access_token
  rt?: string; // refresh_token
  exp?: number; // expires_at (unix timestamp)
  la?: number; // last_activity
  uid?: string; // user_id
  me?: { d: dto.MeResponse; t: number }; // user cache
}

type RefreshResult =
  | {
      success: true;
      accessToken: string;
      refreshToken: string;
      expiresAt: number;
    }
  | { success: false; error: string };

/* ============================================================================
 * TOKEN ORCHESTRATOR (Singleton)
 * ========================================================================== */
class TokenOrchestrator {
  private static instance: TokenOrchestrator;
  private pendingRefreshes = new Map<string, Promise<RefreshResult>>();

  private constructor() {}

  static getInstance(): TokenOrchestrator {
    if (!TokenOrchestrator.instance) {
      TokenOrchestrator.instance = new TokenOrchestrator();
    }
    return TokenOrchestrator.instance;
  }

  private hashToken(token: string): string {
    return token.slice(-16);
  }

  async refreshTokenOrWait(
    currentRefreshToken: string,
    executor: () => Promise<RefreshResult>,
  ): Promise<RefreshResult> {
    const tokenHash = this.hashToken(currentRefreshToken);
    const existingPromise = this.pendingRefreshes.get(tokenHash);

    if (existingPromise) {
      return existingPromise;
    }

    const refreshPromise = (async () => {
      try {
        return await executor();
      } finally {
        // Importante: Limpiar siempre para permitir futuros refreshes si falla
        this.pendingRefreshes.delete(tokenHash);
      }
    })();

    this.pendingRefreshes.set(tokenHash, refreshPromise);
    return refreshPromise;
  }

  clearAll(): void {
    this.pendingRefreshes.clear();
  }
}

/* ============================================================================
 * AUTH CLASS
 * ========================================================================== */
export class Auth {
  private cookieStore: Awaited<
    ReturnType<typeof import("next/headers").cookies>
  >;
  private api: Client;
  private pub: Client;
  private readOnly: boolean;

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
  private orchestrator = TokenOrchestrator.getInstance();

  /* ================= FACTORIES ================= */

  static async create(): Promise<Auth> {
    const { cookies } = await import("next/headers");
    return new Auth(await cookies(), false);
  }

  static async createReadOnly(): Promise<Auth> {
    const { cookies } = await import("next/headers");
    return new Auth(await cookies(), true);
  }

  /* ================= SESSION HELPERS ================= */

  private async getSession(): Promise<IronSession<SessionData>> {
    return await getIronSession<SessionData>(this.cookieStore, SESSION_CFG);
  }

  private async saveSession(data: Partial<SessionData>): Promise<void> {
    if (this.readOnly) {
      throw new Error("Cannot modify session in read-only mode.");
    }
    const session = await this.getSession();
    Object.assign(session, data);
    await session.save();
  }

  private async clearSession(): Promise<void> {
    if (this.readOnly) {
      // En modo read-only no podemos borrar cookies, pero limpiamos el estado local
      this.orchestrator.clearAll();
      return;
    }

    try {
      const session = await this.getSession();
      // Usar destroy es la forma correcta de eliminar la sesión en iron-session
      // Esto maneja la limpieza de cookies y estado interno de forma segura
      await session.destroy();
    } catch (error) {
      // Si destroy falla (ej. la sesión ya no existe en el store), logueamos pero no rompemos el flujo
      console.warn("[Auth] Failed to destroy session gracefully:", error);
    } finally {
      // Siempre limpiar el orquestador en memoria para evitar loops
      this.orchestrator.clearAll();
    }
  }

  /* ================= TOKEN LOGIC CORE ================= */

  private isTokenValid(exp: number | undefined): boolean {
    if (!exp) return false;
    const ttl = exp - this.now();
    return ttl > TIME.REFRESH_BUFFER;
  }

  private async getToken(): Promise<string> {
    const session = await this.getSession();
    const { at, rt, exp, la } = session;

    if (!at || !rt || !exp) {
      throw new Error("UNAUTHORIZED");
    }

    const currentTime = this.now();
    if (la && currentTime - la > TIME.IDLE_TIMEOUT) {
      if (this.readOnly) throw new Error("SESSION_EXPIRED");
      await this.clearSession();
      throw new Error("SESSION_EXPIRED_IDLE");
    }

    if (this.isTokenValid(exp)) {
      if (
        !this.readOnly &&
        (!la || currentTime - la >= TIME.ACTIVITY_THROTTLE)
      ) {
        this.saveSession({ la: currentTime }).catch(() => {});
      }
      return at;
    }

    if (this.readOnly) {
      throw new Error("TOKEN_REFRESH_REQUIRED_REDIRECT");
    }

    return this.performRefresh(rt);
  }

  private async performRefresh(currentRt: string): Promise<string> {
    try {
      const result = await this.orchestrator.refreshTokenOrWait(currentRt, () =>
        this.executeRefreshNetworkCall(currentRt),
      );

      if (!result.success) {
        await this.clearSession();

        // Normalización del error: Si el backend dice SQL error, lo convertimos en error de sesión
        const isSessionDead =
          result.error.includes("sql") ||
          result.error.includes("not_found") ||
          result.error.includes("UNAUTHORIZED");

        if (isSessionDead) {
          console.log("SESSION_EXPIRED");
        }

        throw new Error(result.error || "REFRESH_FAILED");
      }

      await this.saveSession({
        at: result.accessToken,
        rt: result.refreshToken,
        exp: result.expiresAt,
        la: this.now(),
      });

      return result.accessToken;
    } catch (error) {
      // Si performRefresh lanza error (ej. clearSession falló o el error ya fue normalizado)
      // lo relanzamos para que el cliente API lo maneje
      throw error;
    }
  }

  private async executeRefreshNetworkCall(
    currentRt: string,
  ): Promise<RefreshResult> {
    try {
      const preCheck = await this.getSession();

      if (preCheck.rt !== currentRt) {
        if (this.isTokenValid(preCheck.exp)) {
          return {
            success: true,
            accessToken: preCheck.at!,
            refreshToken: preCheck.rt!,
            expiresAt: preCheck.exp!,
          };
        }
        return { success: false, error: "TOKEN_MISMATCH" };
      }

      const response = await this.pub.authentication.RefreshToken({
        refresh_token: currentRt,
      });

      if (
        !response.access_token ||
        !response.refresh_token ||
        !response.expires_at
      ) {
        return { success: false, error: "INVALID_API_RESPONSE" };
      }

      if (response.expires_at <= this.now()) {
        return { success: false, error: "EXPIRED_TOKEN_RECEIVED" };
      }

      return {
        success: true,
        accessToken: response.access_token,
        refreshToken: response.refresh_token,
        expiresAt: response.expires_at,
      };
    } catch (error) {
      // Capturamos cualquier error de red o del backend (incluido SQL errors)
      console.error("[Auth] Network refresh failed:", error);
      const message = error instanceof Error ? error.message : "NETWORK_ERROR";
      return { success: false, error: message };
    }
  }

  /* ================= PUBLIC METHODS ================= */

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
    return !!(
      session.at &&
      session.rt &&
      session.exp &&
      this.isTokenValid(session.exp)
    );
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
      // Ignorar errores de red al hacer signout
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
    // Este método fue mencionado en el error. Al usar this.api, el token se inyecta automáticamente.
    // Si falla por token inválido, getToken() lanzará error y se propagará aquí.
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

      if (!this.readOnly) {
        await this.saveSession({
          me: { d: me, t: now },
          uid: me.session.user?.id,
        });
      }

      return me;
    } catch (error) {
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

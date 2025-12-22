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
 * Gestiona el estado global de refresh para evitar duplicaciones
 * ========================================================================== */
class RefreshStateManager {
  private activeRefresh: Promise<RefreshResult> | null = null;
  private refreshingTokenHash: string | null = null;

  /**
   * Obtiene o crea un refresh único por token
   * Garantiza que solo existe una Promise de refresh por token específico
   */
  async getOrCreateRefresh(
    tokenHash: string,
    executor: () => Promise<RefreshResult>,
  ): Promise<RefreshResult> {
    // Si hay un refresh activo para ESTE MISMO token, reutilizar
    if (this.activeRefresh && this.refreshingTokenHash === tokenHash) {
      return await this.activeRefresh;
    }

    // Si hay un refresh activo para OTRO token, esperar a que termine
    // y luego retornar sin crear nuevo refresh (el nuevo token ya está listo)
    if (this.activeRefresh && this.refreshingTokenHash !== tokenHash) {
      try {
        await this.activeRefresh;
      } catch {
        // Ignorar error del refresh anterior
      }
      // Señalar que NO se debe usar el resultado, re-verificar sesión
      return { type: "outdated" };
    }

    // Crear nuevo refresh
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
 * AUTH CLASS - Production Ready with Cookie Safety
 * ========================================================================== */
export class Auth {
  private cookieStore: Awaited<
    ReturnType<typeof import("next/headers").cookies>
  >;
  private api: Client;
  private pub: Client;

  // Estado global de refresh (singleton pattern)
  private static refreshManager = new RefreshStateManager();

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

  /* ================= SESSION MANAGEMENT ================= */

  private async getSession(): Promise<IronSession<SessionData>> {
    return await getIronSession<SessionData>(this.cookieStore, SESSION_CFG);
  }

  private async saveSession(data: Partial<SessionData>): Promise<void> {
    const session = await this.getSession();
    Object.assign(session, data);
    await session.save();
  }

  private async clearSession(): Promise<void> {
    const session = await this.getSession();
    const sessionData = session as any;
    Object.keys(sessionData).forEach((k) => {
      if (k !== "save" && k !== "destroy") delete sessionData[k];
    });
    await session.save();
    Auth.refreshManager.reset();
  }

  /* ================= TOKEN VALIDATION ================= */

  /**
   * Verifica si un token es válido (no expirado, con buffer)
   */
  private isTokenValid(exp: number | undefined): boolean {
    if (!exp) return false;
    const ttl = exp - this.now();
    return ttl > TIME.REFRESH_BUFFER;
  }

  /**
   * Hash simple del refresh token para deduplicación
   * No es criptográfico, solo para comparación
   */
  private hashToken(token: string): string {
    return token.slice(-16);
  }

  /* ================= TOKEN MANAGEMENT - CORE ================= */

  /**
   * Obtiene un access token válido - READ ONLY VERSION
   * Solo lee, no modifica cookies durante el render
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
      throw new Error("IDLE_TIMEOUT");
    }

    // Token válido - NO actualizar actividad aquí (solo lectura)
    if (this.isTokenValid(exp)) {
      return at;
    }

    // Token necesita refresh - THROW ERROR instead of refreshing
    // El refresh debe hacerse en un Server Action o Route Handler
    throw new Error("TOKEN_EXPIRED");
  }

  /**
   * Versión WRITE de getToken - solo para Server Actions/Route Handlers
   * Esta versión SÍ puede modificar cookies
   */
  private async getTokenWithRefresh(): Promise<string> {
    const session = await this.getSession();
    const { at, rt, exp, la } = session;

    // No autenticado
    if (!at || !rt || !exp) {
      throw new Error("NO_AUTH");
    }

    const now = this.now();

    // Timeout por inactividad
    if (la && now - la > TIME.IDLE_TIMEOUT) {
      await this.clearSession();
      throw new Error("IDLE_TIMEOUT");
    }

    // Token válido - actualizar actividad y retornar
    if (this.isTokenValid(exp)) {
      if (!la || now - la >= TIME.ACTIVITY_THROTTLE) {
        // Fire-and-forget: no bloquear el request por actualizar actividad
        this.saveSession({ la: now }).catch(() => {});
      }
      return at;
    }

    // Token necesita refresh
    return await this.performRefresh(rt);
  }

  /**
   * Ejecuta refresh con protección total contra race conditions
   */
  private async performRefresh(currentRt: string): Promise<string> {
    const tokenHash = this.hashToken(currentRt);

    const result = await Auth.refreshManager.getOrCreateRefresh(tokenHash, () =>
      this.executeRefresh(currentRt),
    );

    // Si el refresh fue para otro token, re-leer sesión
    if (result.type === "outdated") {
      const session = await this.getSession();

      // Verificar que ahora tengamos un token válido
      if (session.at && this.isTokenValid(session.exp)) {
        return session.at;
      }

      // Si no hay token válido, hacer sign out
      await this.clearSession();
      throw new Error("REFRESH_FAILED");
    }

    if (result.type === "failed") {
      throw new Error(result.error);
    }

    return result.accessToken;
  }

  /**
   * Ejecuta el refresh real con triple verificación
   * 1. Check antes de llamar API (por si otro proceso ya refrescó)
   * 2. Llamada a API
   * 3. Verificación de respuesta y token rotation
   */
  private async executeRefresh(originalRt: string): Promise<RefreshResult> {
    try {
      // TRIPLE CHECK 1: Verificar si otro proceso ya hizo refresh
      const preCheck = await this.getSession();

      // Si el refresh token cambió, otro proceso ya refrescó exitosamente
      if (preCheck.rt && preCheck.rt !== originalRt) {
        // Verificar que el nuevo token sea válido
        if (this.isTokenValid(preCheck.exp)) {
          return { type: "success", accessToken: preCheck.at! };
        }
        // Token nuevo pero inválido = algo salió mal
        return { type: "failed", error: "INVALID_NEW_TOKEN" };
      }

      // TRIPLE CHECK 2: Verificar si el token actual ahora es válido
      // (puede pasar si llegó justo después de otro refresh)
      if (this.isTokenValid(preCheck.exp)) {
        return { type: "success", accessToken: preCheck.at! };
      }

      // EJECUTAR REFRESH
      const response = await this.pub.authentication.RefreshToken({
        refresh_token: originalRt,
      });

      // TRIPLE CHECK 3: Validar respuesta del backend
      if (
        !response.access_token ||
        !response.refresh_token ||
        !response.expires_at
      ) {
        return { type: "failed", error: "INVALID_REFRESH_RESPONSE" };
      }

      // Validar que el token no venga ya expirado
      if (response.expires_at <= this.now()) {
        return { type: "failed", error: "EXPIRED_TOKEN_RECEIVED" };
      }

      // GUARDAR TOKENS (incluye rotation)
      await this.saveSession({
        at: response.access_token,
        rt: response.refresh_token,
        exp: response.expires_at,
        la: this.now(),
      });

      return { type: "success", accessToken: response.access_token };
    } catch (error) {
      // Log error para debugging (en producción usar logging service)
      console.error("[Auth] Refresh failed:", error);

      // Sign out silencioso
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
    } catch {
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
      // Ignorar errores de signout - igual limpiar sesión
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

    // Usar cache si disponible y no forzado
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
    } catch (error) {
      // NO llamar clearSession aquí - solo throw
      throw error;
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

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
  REFRESH_BUFFER: 300, // 5min antes de expiración
  IDLE_TIMEOUT: 7200, // 2h de inactividad
  USER_CACHE: 86400, // 24h cache de usuario
  ACTIVITY_THROTTLE: 60, // 1min entre actualizaciones de actividad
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

/* ============================================================================
 * ERROR HANDLING
 * ========================================================================== */
export enum AuthErrorCode {
  UNAUTHORIZED = "AUTH_UNAUTHORIZED",
  TOKEN_EXPIRED = "AUTH_TOKEN_EXPIRED",
  SESSION_EXPIRED = "AUTH_SESSION_EXPIRED",
  REFRESH_FAILED = "AUTH_REFRESH_FAILED",
  INVALID_TOKEN = "AUTH_INVALID_TOKEN",
  NETWORK_ERROR = "AUTH_NETWORK_ERROR",
  READ_ONLY_VIOLATION = "AUTH_READ_ONLY_VIOLATION",
}

export class AuthError extends Error {
  constructor(
    public readonly code: AuthErrorCode,
    message: string,
    public readonly originalError?: unknown,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

/* ============================================================================
 * TYPE DEFINITIONS
 * ========================================================================== */
interface SessionData {
  at?: string; // access_token
  rt?: string; // refresh_token
  exp?: number; // expires_at (unix timestamp)
  la?: number; // last_activity (unix timestamp)
  uid?: string; // user_id
}

interface UserCache {
  data: dto.MeResponse;
  timestamp: number;
}

/* ============================================================================
 * SESSION MANAGER
 * Responsabilidad: Gestión de sesiones iron-session con refresh automático
 * ========================================================================== */
class SessionManager {
  private session: IronSession<SessionData> | null = null;

  async getSession(): Promise<IronSession<SessionData>> {
    if (!this.session) {
      this.session = await getIronSession<SessionData>(
        await cookies(),
        SESSION_CFG,
      );
    }
    return this.session;
  }

  async getData(): Promise<SessionData> {
    const session = await this.getSession();
    return { ...session };
  }

  async setData(data: Partial<SessionData>): Promise<void> {
    const session = await this.getSession();
    Object.assign(session, data);
    await session.save();
  }

  async destroy(): Promise<void> {
    const session = await this.getSession();
    session.destroy();
    this.session = null;
  }

  async clear(): Promise<void> {
    const session = await this.getSession();
    Object.keys(session).forEach((key) => {
      delete (session as any)[key];
    });
    await session.save();
  }
}

/* ============================================================================
 * TOKEN SERVICE
 * ESTRATEGIA: Refresh automático embebido en getValidToken()
 * - Cada llamada a la API valida el token
 * - Si está próximo a expirar (< 5min), hace refresh transparente
 * - Zero-cost: El overhead es parte del request legítimo del usuario
 * ========================================================================== */
class TokenService {
  // Lock global para prevenir refreshes concurrentes en la misma instancia
  private static refreshLock = new Map<string, Promise<string>>();

  constructor(
    private sessionManager: SessionManager,
    private publicClient: Client,
    private readonly readOnly: boolean = false,
  ) {}

  private now = () => Math.floor(Date.now() / 1000);

  /**
   * CORE METHOD: Obtiene token válido con refresh automático
   * Esta es la única entrada para todas las operaciones autenticadas
   */
  async getValidToken(): Promise<string> {
    const session = await this.sessionManager.getData();
    const { at, rt, exp, la } = session;

    if (!at || !rt || !exp) {
      throw new AuthError(AuthErrorCode.UNAUTHORIZED, "No valid session found");
    }

    const currentTime = this.now();

    // 1. Validar inactividad (2 horas)
    if (la && currentTime - la > TIME.IDLE_TIMEOUT) {
      await this.sessionManager.destroy();
      throw new AuthError(
        AuthErrorCode.SESSION_EXPIRED,
        "Session expired due to inactivity",
      );
    }

    // 2. Actualizar actividad (throttled cada 60s)
    if (!this.readOnly && (!la || currentTime - la > TIME.ACTIVITY_THROTTLE)) {
      // Fire and forget: No bloqueamos el request
      this.sessionManager.setData({ la: currentTime }).catch((err) => {
        console.warn("[TokenService] Failed to update activity:", err);
      });
    }

    // 3. REFRESH AUTOMÁTICO: Si expira en menos de 5min
    const timeUntilExpiry = exp - currentTime;

    if (timeUntilExpiry <= TIME.REFRESH_BUFFER) {
      if (this.readOnly) {
        // En modo read-only, permitimos tokens próximos a expirar
        // El próximo request writable lo refrescará
        if (timeUntilExpiry > 0) {
          return at;
        }
        throw new AuthError(
          AuthErrorCode.TOKEN_EXPIRED,
          "Token expired in read-only mode",
        );
      }

      // Refresh con distributed lock (por refresh_token)
      return await this.refreshTokenWithLock(rt);
    }

    // Token válido y no próximo a expirar
    return at;
  }

  /**
   * Refresh con lock distribuido para prevenir race conditions
   * Múltiples requests simultáneos reutilizan el mismo refresh en progreso
   */
  private async refreshTokenWithLock(refreshToken: string): Promise<string> {
    const lockKey = refreshToken; // El refresh_token es único por sesión

    // Si ya hay un refresh en progreso para este token, esperar
    const existingRefresh = TokenService.refreshLock.get(lockKey);
    if (existingRefresh) {
      console.info("[TokenService] Reusing in-flight refresh");
      return existingRefresh;
    }

    // Crear nuevo refresh y registrarlo en el lock
    const refreshPromise = this.performRefresh(refreshToken).finally(() => {
      // Limpiar lock al completar (éxito o error)
      TokenService.refreshLock.delete(lockKey);
    });

    TokenService.refreshLock.set(lockKey, refreshPromise);
    return refreshPromise;
  }

  /**
   * Ejecuta el refresh contra el backend
   * Si falla, destruye la sesión (forzar re-login)
   */
  private async performRefresh(refreshToken: string): Promise<string> {
    console.info("[TokenService] Executing token refresh");

    try {
      const res = await this.publicClient.authentication.RefreshToken({
        refresh_token: refreshToken,
      });

      if (!res.access_token || !res.refresh_token) {
        throw new AuthError(
          AuthErrorCode.INVALID_TOKEN,
          "Invalid refresh response from server",
        );
      }

      // Persistir nuevos tokens
      await this.sessionManager.setData({
        at: res.access_token,
        rt: res.refresh_token,
        exp: res.expires_at,
        la: this.now(),
      });

      console.info("[TokenService] Token refresh successful", {
        expiresIn: res.expires_at - this.now(),
      });

      return res.access_token;
    } catch (error) {
      console.error("[TokenService] Token refresh failed:", error);

      // Destruir sesión para forzar re-login
      await this.sessionManager.destroy();

      throw new AuthError(
        AuthErrorCode.REFRESH_FAILED,
        "Failed to refresh token",
        error,
      );
    }
  }

  async storeTokens(
    accessToken: string,
    refreshToken: string,
    expiresAt: number,
  ): Promise<void> {
    await this.sessionManager.setData({
      at: accessToken,
      rt: refreshToken,
      exp: expiresAt,
      la: this.now(),
    });
  }
}

/* ============================================================================
 * USER CACHE SERVICE
 * Cache en memoria (se pierde en cold start, pero es acceptable)
 * ========================================================================== */
class UserCacheService {
  private memoryCache = new Map<string, UserCache>();

  constructor(private sessionManager: SessionManager) {}

  private now = () => Math.floor(Date.now() / 1000);

  async get(userId?: string): Promise<dto.MeResponse | null> {
    if (!userId) return null;

    const cached = this.memoryCache.get(userId);
    if (cached && this.now() - cached.timestamp < TIME.USER_CACHE) {
      return cached.data;
    }

    return null;
  }

  async set(userId: string, data: dto.MeResponse): Promise<void> {
    this.memoryCache.set(userId, {
      data,
      timestamp: this.now(),
    });

    await this.sessionManager.setData({ uid: userId });
  }

  async clear(userId?: string): Promise<void> {
    if (userId) {
      this.memoryCache.delete(userId);
    } else {
      this.memoryCache.clear();
    }
  }
}

/* ============================================================================
 * AUTH CLASS - Main Facade
 * ARQUITECTURA:
 * - Todos los métodos autenticados usan this.api (con auth callback)
 * - El callback invoca getValidToken() que hace refresh automático si necesario
 * - Zero-cost: El refresh es overhead del request legítimo, no una invocación extra
 * ========================================================================== */
export class Auth {
  private api: Client;
  private pub: Client;
  private sessionManager: SessionManager;
  private tokenService: TokenService;
  private userCache: UserCacheService;

  private constructor(private readonly readOnly: boolean = false) {
    this.sessionManager = new SessionManager();
    this.pub = new Client(CFG.API_URL, {});
    this.tokenService = new TokenService(
      this.sessionManager,
      this.pub,
      readOnly,
    );
    this.userCache = new UserCacheService(this.sessionManager);

    // CLAVE: El cliente autenticado invoca getValidToken() antes de cada request
    // Esto garantiza refresh automático transparente
    this.api = new Client(CFG.API_URL, {
      auth: () => this.tokenService.getValidToken(),
    });
  }

  /* ================= FACTORIES ================= */

  static async create(): Promise<Auth> {
    return new Auth(false);
  }

  static async createReadOnly(): Promise<Auth> {
    return new Auth(true);
  }

  /* ================= CORE AUTH METHODS ================= */

  async isAuthenticated(): Promise<boolean> {
    try {
      await this.tokenService.getValidToken();
      return true;
    } catch (error) {
      if (error instanceof AuthError) {
        return false;
      }
      throw error;
    }
  }

  /**
   * Obtiene datos de sesión sin modificarlos (safe para read-only)
   */
  async getSessionData(): Promise<Readonly<SessionData>> {
    const data = await this.sessionManager.getData();
    return Object.freeze(data);
  }

  /**
   * Verifica si el token está próximo a expirar
   * Útil para UI que quiera mostrar warnings
   */
  async isTokenExpiringSoon(
    bufferSeconds: number = TIME.REFRESH_BUFFER,
  ): Promise<boolean> {
    const session = await this.sessionManager.getData();
    if (!session.exp) return true;

    const now = Math.floor(Date.now() / 1000);
    return session.exp - now <= bufferSeconds;
  }

  private assertWritable(operation: string): void {
    if (this.readOnly) {
      throw new AuthError(
        AuthErrorCode.READ_ONLY_VIOLATION,
        `Cannot perform ${operation} in read-only mode`,
      );
    }
  }

  /* ================= AUTHENTICATION FLOWS ================= */

  async signIn(p: dto.SignInRequest): Promise<dto.SignInResponse> {
    this.assertWritable("signIn");
    await this.sessionManager.clear();

    const res = await this.pub.authentication.SignIn(p);

    await this.tokenService.storeTokens(
      res.access_token,
      res.refresh_token,
      res.expires_at,
    );

    return res;
  }

  async signUp(p: dto.SignUpRequest) {
    return await this.pub.authentication.SignUp(p);
  }

  async signOut(): Promise<void> {
    this.assertWritable("signOut");
    const session = await this.sessionManager.getData();

    try {
      if (session.at && session.rt) {
        await this.pub.authentication.SignOut({
          access_token: session.at,
          refresh_token: session.rt,
        });
      }
    } catch (error) {
      console.warn("[Auth] SignOut API call failed:", error);
    }

    await this.userCache.clear(session.uid);
    await this.sessionManager.destroy();
  }

  /* ================= MAGIC LINK & SOCIAL ================= */

  async signInMagicLink(p: dto.SignInMagicLinkRequest) {
    return await this.pub.authentication.SignInMagicLink(p);
  }

  async verifyMagicLink(token: string): Promise<dto.MagicLinkVerifyResponse> {
    this.assertWritable("verifyMagicLink");
    const res = await this.pub.authentication.MagicLinkVerify({ token });

    await this.tokenService.storeTokens(
      res.access_token,
      res.refresh_token,
      res.expires_at,
    );

    return res;
  }

  async signInSocial(p: dto.SignInSocialRequest) {
    return await this.pub.authentication.SignInSocial(p);
  }

  async signInSocialCallback(
    provider: string,
    p: dto.SignInSocialCallbackRequest,
  ) {
    this.assertWritable("signInSocialCallback");
    const res = await this.pub.authentication.SignInSocialCallback(provider, p);

    await this.tokenService.storeTokens(
      res.access_token,
      res.refresh_token,
      res.expires_at,
    );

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

    const session = await this.sessionManager.getData();

    if (!force && session.uid) {
      const cached = await this.userCache.get(session.uid);
      if (cached) return cached;
    }

    try {
      const me = await this.api.authentication.Me();
      const userId = me.session.user?.id;

      if (userId && !this.readOnly) {
        await this.userCache.set(userId, me);
      }

      return me;
    } catch (error) {
      if (error instanceof AuthError) {
        return null;
      }
      throw error;
    }
  }

  async clearUserCache(): Promise<void> {
    const session = await this.sessionManager.getData();
    await this.userCache.clear(session.uid);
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

/* ============================================================================
 * HELPER: withAuth Higher-Order Function
 * Pattern usado en Server Actions para garantizar autenticación
 * ========================================================================== */
export function withAuth<T extends any[], R>(
  action: (auth: Auth, ...args: T) => Promise<R>,
) {
  return async (...args: T): Promise<R> => {
    const auth = await Auth.create();

    // isAuthenticated() internamente llama getValidToken()
    // que hace refresh automático si es necesario
    if (!(await auth.isAuthenticated())) {
      throw new AuthError(
        AuthErrorCode.UNAUTHORIZED,
        "Authentication required for this action",
      );
    }

    return action(auth, ...args);
  };
}

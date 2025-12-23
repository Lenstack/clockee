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
  exp?: number; // expires_at (unix)
  la?: number; // last_activity (unix)
  uid?: string; // user_id
  cacheKey?: string; // Reference to external cache
}

interface UserCache {
  data: dto.MeResponse;
  timestamp: number;
}

/* ============================================================================
 * SESSION MANAGER
 * Responsabilidad: Gestión de sesiones iron-session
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
 * Responsabilidad: Ciclo de vida de tokens y refresh logic
 * ========================================================================== */
class TokenService {
  private pendingRefresh: Promise<string> | null = null;

  constructor(
    private sessionManager: SessionManager,
    private publicClient: Client,
    private readonly readOnly: boolean = false,
  ) {}

  private now = () => Math.floor(Date.now() / 1000);

  async getValidToken(): Promise<string> {
    const session = await this.sessionManager.getData();
    const { at, rt, exp, la } = session;

    if (!at || !rt || !exp) {
      throw new AuthError(AuthErrorCode.UNAUTHORIZED, "No valid session found");
    }

    const currentTime = this.now();

    // 1. Validate Inactivity (2h)
    if (la && currentTime - la > TIME.IDLE_TIMEOUT) {
      await this.sessionManager.destroy();
      throw new AuthError(
        AuthErrorCode.SESSION_EXPIRED,
        "Session expired due to inactivity",
      );
    }

    // 2. Validate Token Validity (with 5min margin)
    if (exp - currentTime > TIME.REFRESH_BUFFER) {
      // Throttle activity updates
      if (
        !this.readOnly &&
        (!la || currentTime - la > TIME.ACTIVITY_THROTTLE)
      ) {
        await this.sessionManager.setData({ la: currentTime });
      }
      return at;
    }

    // 3. Refresh Token with concurrency locking (per-instance)
    if (this.readOnly) {
      throw new AuthError(
        AuthErrorCode.READ_ONLY_VIOLATION,
        "Cannot refresh token in read-only mode",
      );
    }

    // If already refreshing in this instance, wait for it
    if (this.pendingRefresh) {
      return this.pendingRefresh;
    }

    this.pendingRefresh = this.performRefresh(rt);

    try {
      return await this.pendingRefresh;
    } finally {
      this.pendingRefresh = null;
    }
  }

  private async performRefresh(refreshToken: string): Promise<string> {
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

      await this.sessionManager.setData({
        at: res.access_token,
        rt: res.refresh_token,
        exp: res.expires_at,
        la: this.now(),
      });

      return res.access_token;
    } catch (error) {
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
 * Responsabilidad: Gestión de cache de usuario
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

    // Update session with user ID
    await this.sessionManager.setData({ uid: userId });
  }

  async clear(userId?: string): Promise<void> {
    if (userId) {
      this.memoryCache.delete(userId);
    } else {
      this.memoryCache.clear();
    }
  }

  // Cleanup old entries (optional, can be called periodically)
  cleanup(): void {
    const now = this.now();
    for (const [key, value] of this.memoryCache.entries()) {
      if (now - value.timestamp > TIME.USER_CACHE) {
        this.memoryCache.delete(key);
      }
    }
  }
}

/* ============================================================================
 * AUTH CLASS - Main Facade
 * Responsabilidad: Orquestación de autenticación y API client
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

  private assertWritable(operation: string): void {
    if (this.readOnly) {
      throw new AuthError(
        AuthErrorCode.READ_ONLY_VIOLATION,
        `Cannot perform ${operation} in read-only mode`,
      );
    }
  }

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
      // Log but don't throw - best effort cleanup
      console.warn("SignOut API call failed:", error);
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

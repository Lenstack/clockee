import { getIronSession, IronSession } from "iron-session";
import Client, { dto } from "@/generated/client";
import crypto from "crypto";

/* ============================================================================
 * Configuration
 * ========================================================================== */

const SESSION_SECRET = process.env.SESSION_SECRET;
const API_URL = process.env.API_URL;

if (!SESSION_SECRET || SESSION_SECRET.length < 32) {
  throw new Error("SESSION_SECRET must be at least 32 characters");
}
if (!API_URL) {
  throw new Error("API_URL is required");
}

const SESSION_OPTIONS = {
  password: SESSION_SECRET,
  cookieName: process.env.APP_NAME || "app_session",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax" as const,
    maxAge: 30 * 24 * 60 * 60,
    path: "/",
  },
} as const;

const CONFIG = {
  REFRESH_THRESHOLD_MS: 2 * 60 * 1000,
  ME_CACHE_TTL_MS: 24 * 60 * 60 * 1000,
  INACTIVITY_TIMEOUT_MS: 2 * 60 * 60 * 1000,
} as const;

/* ============================================================================
 * Types
 * ========================================================================== */

type SessionData = {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  userId?: string;
  lastActivity?: number;
  sessionVersion?: number;
  meCache?: { data: dto.MeResponse; timestamp: number };
};

type AuthResponse =
  | dto.SignInResponse
  | dto.MagicLinkVerifyResponse
  | dto.SignInSocialCallbackResponse;

/* ============================================================================
 * Refresh Dedupe (idempotent per refresh token)
 * ========================================================================== */

class RefreshDedupe {
  private static inflight = new Map<string, Promise<void>>();

  static key(token: string): string {
    return crypto.createHash("sha256").update(token).digest("hex");
  }

  static get(key: string): Promise<void> | undefined {
    return this.inflight.get(key);
  }

  static set(key: string, promise: Promise<void>): void {
    this.inflight.set(key, promise);
    promise.finally(() => this.inflight.delete(key));
  }
}

/* ============================================================================
 * Token Manager
 * ========================================================================== */

class TokenManager {
  private saveQueue: Promise<void> = Promise.resolve();

  constructor(private session: IronSession<SessionData>) {}

  private async saveSerialized(): Promise<void> {
    this.saveQueue = this.saveQueue.then(() => this.session.save());
    await this.saveQueue;
  }

  private async refreshIdempotent(): Promise<void> {
    const refreshToken = this.session.refreshToken;
    if (!refreshToken) throw new Error("No refresh token");

    const key = RefreshDedupe.key(refreshToken);
    const inflight = RefreshDedupe.get(key);
    if (inflight) {
      await inflight;
      return;
    }

    const promise = (async () => {
      const client = new Client(API_URL!, {});
      const res = await client.authentication.RefreshToken({
        refresh_token: refreshToken,
      });

      // Rotation safety: never overwrite newer tokens
      if (this.session.refreshToken !== refreshToken) return;

      this.session.accessToken = res.access_token;
      this.session.refreshToken = res.refresh_token;
      this.session.expiresAt = res.expires_at * 1000;
      this.session.lastActivity = Date.now();
      this.session.sessionVersion = (this.session.sessionVersion || 0) + 1;

      await this.saveSerialized();
    })();

    RefreshDedupe.set(key, promise);
    await promise;
  }

  async getValidToken(): Promise<string> {
    const { accessToken, refreshToken, expiresAt, lastActivity } = this.session;

    if (!accessToken || !refreshToken || !expiresAt) {
      throw new Error("Not authenticated");
    }

    const now = Date.now();
    const timeLeft = expiresAt - now;

    // Enforce inactivity ONLY when a refresh is needed
    if (
      timeLeft <= CONFIG.REFRESH_THRESHOLD_MS &&
      lastActivity &&
      now - lastActivity > CONFIG.INACTIVITY_TIMEOUT_MS
    ) {
      await this.destroy();
      throw new Error("Session expired");
    }

    if (timeLeft <= 0 || timeLeft <= CONFIG.REFRESH_THRESHOLD_MS) {
      await this.refreshIdempotent();
    }

    return this.session.accessToken!;
  }

  async saveTokens(response: AuthResponse): Promise<void> {
    this.session.accessToken = response.access_token;
    this.session.refreshToken = response.refresh_token;
    this.session.expiresAt = response.expires_at * 1000;
    this.session.lastActivity = Date.now();
    this.session.sessionVersion = (this.session.sessionVersion || 0) + 1;
    await this.saveSerialized();
  }

  async destroy(): Promise<void> {
    this.session.accessToken = undefined;
    this.session.refreshToken = undefined;
    this.session.expiresAt = undefined;
    this.session.userId = undefined;
    this.session.lastActivity = undefined;
    this.session.sessionVersion = undefined;
    this.session.meCache = undefined;
    try {
      this.session.destroy();
    } catch {}
  }

  isMeCacheValid(): boolean {
    return (
      !!this.session.meCache &&
      Date.now() - this.session.meCache.timestamp < CONFIG.ME_CACHE_TTL_MS
    );
  }

  async updateMeCache(data: dto.MeResponse): Promise<void> {
    this.session.meCache = { data, timestamp: Date.now() };
    this.session.userId = data.session.user?.id;
    await this.saveSerialized();
  }

  getCachedMe(): dto.MeResponse | null {
    return this.session.meCache?.data ?? null;
  }

  async clearMeCache(): Promise<void> {
    this.session.meCache = undefined;
    await this.saveSerialized();
  }

  getSession(): IronSession<SessionData> {
    return this.session;
  }

  getSessionVersion(): number {
    return this.session.sessionVersion || 0;
  }
}

/* ============================================================================
 * Auth Class (ALL METHODS PRESERVED)
 * ========================================================================== */

export class Auth {
  private client: Client;
  private tokenManager: TokenManager;

  private constructor(session: IronSession<SessionData>) {
    this.tokenManager = new TokenManager(session);
    this.client = new Client(API_URL!, {
      auth: async () => this.tokenManager.getValidToken(),
    });
  }

  static async create(): Promise<Auth> {
    const { cookies } = await import("next/headers");
    const session = await getIronSession<SessionData>(
      await cookies(),
      SESSION_OPTIONS,
    );
    return new Auth(session);
  }

  /* ================= Authentication ================= */

  async isAuthenticated(): Promise<boolean> {
    try {
      await this.tokenManager.getValidToken();
      return true;
    } catch {
      return false;
    }
  }

  async ensureFreshSession(): Promise<void> {
    try {
      await this.tokenManager.getValidToken();
    } catch {
      await this.tokenManager.destroy();
    }
  }

  async signIn(params: dto.SignInRequest) {
    await this.tokenManager.destroy();
    const res = await new Client(API_URL!, {}).authentication.SignIn(params);
    await this.tokenManager.saveTokens(res);
    return res;
  }

  async signUp(params: dto.SignUpRequest) {
    return new Client(API_URL!, {}).authentication.SignUp(params);
  }

  async signOut(): Promise<void> {
    try {
      const s = this.tokenManager.getSession();
      if (s.accessToken && s.refreshToken) {
        await this.client.authentication.SignOut({
          access_token: s.accessToken,
          refresh_token: s.refreshToken,
        });
      }
    } finally {
      await this.tokenManager.destroy();
    }
  }

  async verifyMagicLink(token: string) {
    await this.tokenManager.destroy();
    const res = await new Client(API_URL!, {}).authentication.MagicLinkVerify({
      token,
    });
    await this.tokenManager.saveTokens(res);
    return res;
  }

  async signInSocial(params: dto.SignInSocialRequest) {
    return new Client(API_URL!, {}).authentication.SignInSocial(params);
  }

  async signInSocialCallback(
    provider: string,
    request: dto.SignInSocialCallbackRequest,
  ) {
    await this.tokenManager.destroy();
    const res = await new Client(
      API_URL!,
      {},
    ).authentication.SignInSocialCallback(provider, request);
    await this.tokenManager.saveTokens(res);
    return res;
  }

  async signInMagicLink(request: dto.SignInMagicLinkRequest) {
    return new Client(API_URL!, {}).authentication.SignInMagicLink(request);
  }

  /* ================= Password / Email / 2FA ================= */

  changePassword = (r: dto.ChangePasswordRequest) =>
    this.client.authentication.ChangePassword(r);

  forgetPassword = (r: dto.ForgetPasswordRequest) =>
    new Client(API_URL!, {}).authentication.ForgetPassword(r);

  resetPassword = (r: dto.ResetPasswordRequest) =>
    new Client(API_URL!, {}).authentication.ResetPassword(r);

  sendEmailVerification = (r: dto.SendEmailVerificationRequest) =>
    new Client(API_URL!, {}).authentication.SendEmailVerification(r);

  verifyEmail = (r: dto.VerifyEmailRequest) =>
    new Client(API_URL!, {}).authentication.VerifyEmail(r);

  enableTwoFactor = (r: dto.EnableTwoFactorRequest) =>
    this.client.authentication.EnableTwoFactor(r);

  disableTwoFactor = () => this.client.authentication.DisableTwoFactor();

  verifyTwoFactor = (r: dto.VerifyTwoFactorRequest) =>
    this.client.authentication.VerifyTwoFactor(r);

  generateBackupCodes = () => this.client.authentication.GenerateBackupCodes();

  /* ================= Sessions ================= */

  getSessions = () => this.client.authentication.GetSessions();

  deleteSession = (sessionId: string) =>
    this.client.authentication.DeleteSession(sessionId);

  /* ================= Organizations ================= */

  createOrganization = (r: dto.CreateOrganizationRequest) =>
    this.client.authentication.CreateOrganization(r);

  getOrganizations = () => this.client.authentication.GetOrganizations();

  getOrganization = (id: string) =>
    this.client.authentication.GetOrganization(id);

  updateOrganization = (id: string, r: dto.UpdateOrganizationRequest) =>
    this.client.authentication.UpdateOrganization(id, r);

  deleteOrganization = (id: string) =>
    this.client.authentication.DeleteOrganization(id);

  switchOrganization = (r: dto.SwitchOrganizationRequest) =>
    this.client.authentication.SwitchOrganization(r);

  /* ================= Members ================= */

  getMembers = (orgId: string) => this.client.authentication.GetMembers(orgId);

  updateMemberRole = (
    orgId: string,
    memberId: string,
    r: dto.UpdateMemberRoleRequest,
  ) => this.client.authentication.UpdateMemberRole(orgId, memberId, r);

  deleteMember = (orgId: string, memberId: string) =>
    this.client.authentication.DeleteMember(orgId, memberId);

  /* ================= Invitations ================= */

  createInvitation = (orgId: string, r: dto.CreateInvitationRequest) =>
    this.client.authentication.CreateInvitation(orgId, r);

  getInvitations = (orgId: string) =>
    this.client.authentication.GetInvitations(orgId);

  acceptInvitation = (orgId: string, inviteId: string) =>
    this.client.authentication.AcceptInvitation(orgId, inviteId);

  rejectInvitation = (orgId: string, inviteId: string) =>
    this.client.authentication.RejectInvitation(orgId, inviteId);

  cancelInvitation = (orgId: string, inviteId: string) =>
    this.client.authentication.CancelInvitation(orgId, inviteId);

  /* ================= User ================= */

  async getUser(forceRefresh = false): Promise<dto.MeResponse | null> {
    if (!(await this.isAuthenticated())) return null;

    if (!forceRefresh && this.tokenManager.isMeCacheValid()) {
      return this.tokenManager.getCachedMe();
    }

    try {
      const me = await this.client.authentication.Me();
      await this.tokenManager.updateMeCache(me);
      return me;
    } catch {
      await this.tokenManager.destroy();
      return null;
    }
  }

  clearUserCache = () => this.tokenManager.clearMeCache();

  getSessionVersion = () => this.tokenManager.getSessionVersion();

  getTimeUntilExpiry(): number {
    const s = this.tokenManager.getSession();
    return s.expiresAt ? Math.max(0, s.expiresAt - Date.now()) : 0;
  }

  isSessionValid(): boolean {
    const s = this.tokenManager.getSession();
    return !!(
      s.accessToken &&
      s.refreshToken &&
      s.expiresAt &&
      s.expiresAt > Date.now()
    );
  }

  /* ================= Services ================= */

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

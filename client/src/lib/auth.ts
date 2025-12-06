// lib/auth/zero-cost-wrapper.ts
// ============================================================================
// NEXT.JS AUTH WRAPPER PARA BACKEND ENCORE GO - COSTO $0 - VERSIÓN COMPLETA
// ============================================================================

import { getIronSession, IronSession, SessionOptions } from "iron-session";
import { NextRequest, NextResponse } from "next/server";
import Client, { dto } from "@/generated/client";

// ============================================================================
// VALIDACIÓN DE ENTORNO
// ============================================================================

const validateEnvironment = () => {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error(
      "SESSION_SECRET environment variable is required. Generate one with: openssl rand -base64 32",
    );
  }
  if (secret.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters long");
  }
  if (!process.env.API_URL) {
    throw new Error("API_URL environment variable is required");
  }
};

validateEnvironment();

// ============================================================================
// CONFIGURACIÓN OPTIMIZADA PARA COSTO $0
// ============================================================================

const CONFIG = {
  TOKEN_EXPIRY_DAYS: 7,
  REFRESH_TOKEN_EXPIRY_DAYS: 30,
  REFRESH_THRESHOLD_MS: 10 * 60 * 1000, // 10 minutos
  ME_CACHE_TTL_MS: 24 * 60 * 60 * 1000, // 24 horas
  ENABLE_AUTO_SYNC: false,
  SYNC_ON_TAB_FOCUS: true,
  SYNC_ON_ACTION: true,
  SESSION_MAX_AGE: 30 * 24 * 60 * 60, // 30 días
  API_TIMEOUT_MS: 10_000,
} as const;

export const SESSION_CONFIG: SessionOptions = {
  password: process.env.SESSION_SECRET!,
  cookieName: process.env.APP_NAME || "app_session",
  cookieOptions: {
    secure: process.env.ENVIRONMENT === "production",
    httpOnly: true,
    sameSite: "strict" as const,
    maxAge: CONFIG.SESSION_MAX_AGE,
    path: "/",
  },
};

export type SessionData = {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  sessionVersion?: number;
  meCache?: {
    data: dto.MeResponse;
    timestamp: number;
  };
  userId?: string;
  lastActivity?: number;
};

type AuthContext = "server" | "client" | "action" | "middleware";

type SessionStateSnapshot = {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  sessionVersion?: number;
  userId?: string;
  lastActivity?: number;
  timestamp: number;
};

// ============================================================================
// SHARED STATE - COORDINACIÓN SIN POLLING
// ============================================================================

class MinimalSharedState {
  private refreshPromise: Promise<dto.RefreshTokenResponse> | null = null;
  private clientInstance: AuthClient | null = null;
  private currentState: SessionStateSnapshot | null = null;
  private stateListeners = new Set<
    (state: SessionStateSnapshot | null) => void
  >();
  private manualSyncCallbacks = new Set<() => Promise<void>>();

  getRefreshPromise() {
    return this.refreshPromise;
  }

  setRefreshPromise(promise: Promise<dto.RefreshTokenResponse> | null) {
    this.refreshPromise = promise;
  }

  getClientInstance() {
    return this.clientInstance;
  }

  setClientInstance(client: AuthClient) {
    this.clientInstance = client;
  }

  updateState(snapshot: SessionStateSnapshot | null) {
    const hasChanged =
      JSON.stringify(this.currentState) !== JSON.stringify(snapshot);

    if (hasChanged) {
      this.currentState = snapshot;
      this.notifyListeners();
      logger.debug("Session state updated", {
        version: snapshot?.sessionVersion,
      });
    }
  }

  getState(): SessionStateSnapshot | null {
    return this.currentState;
  }

  subscribe(listener: (state: SessionStateSnapshot | null) => void) {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  }

  private notifyListeners() {
    this.stateListeners.forEach((listener) => {
      try {
        listener(this.currentState);
      } catch (error) {
        logger.error("Error in state listener", error);
      }
    });
  }

  setupManualSync(syncFn: () => Promise<void>) {
    if (typeof window === "undefined") return;

    this.manualSyncCallbacks.add(syncFn);

    if (CONFIG.SYNC_ON_TAB_FOCUS) {
      const handleVisibilityChange = () => {
        if (!document.hidden) {
          logger.info("Tab focused - triggering manual sync");
          syncFn().catch((error) => {
            logger.error("Manual sync failed", error);
          });
        }
      };

      document.addEventListener("visibilitychange", handleVisibilityChange);
    }

    logger.info("Manual sync triggers configured (no polling)", {
      onTabFocus: CONFIG.SYNC_ON_TAB_FOCUS,
      onAction: CONFIG.SYNC_ON_ACTION,
    });
  }

  async triggerManualSync() {
    if (!CONFIG.SYNC_ON_ACTION) return;

    const promises = Array.from(this.manualSyncCallbacks).map((fn) =>
      fn().catch((error) => {
        logger.error("Manual sync callback failed", error);
      }),
    );

    await Promise.all(promises);
  }

  reset() {
    this.refreshPromise = null;
    this.clientInstance = null;
    this.currentState = null;
    this.stateListeners.clear();
    this.manualSyncCallbacks.clear();
  }
}

const sharedState = new MinimalSharedState();

// ============================================================================
// LOGGER
// ============================================================================

const logger = {
  info: (message: string, meta?: Record<string, unknown>) => {
    if (process.env.NODE_ENV === "development") {
      console.log(`ℹ️ [AUTH] ${message}`, meta ? JSON.stringify(meta) : "");
    }
  },
  warn: (message: string, meta?: Record<string, unknown>) => {
    console.warn(`⚠️ [AUTH] ${message}`, meta ? JSON.stringify(meta) : "");
  },
  error: (message: string, error?: unknown) => {
    console.error(
      `❌ [AUTH] ${message}`,
      error instanceof Error ? error.message : error,
    );
  },
  debug: (message: string, meta?: Record<string, unknown>) => {
    if (process.env.NODE_ENV === "development") {
      console.debug(`🐛 [AUTH] ${message}`, meta ? JSON.stringify(meta) : "");
    }
  },
};

// ============================================================================
// ERRORES TIPADOS
// ============================================================================

export class AuthError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode: number = 500,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

export class TokenExpiredError extends AuthError {
  constructor() {
    super("Token has expired", "TOKEN_EXPIRED", 401);
  }
}

export class InvalidTokenError extends AuthError {
  constructor() {
    super("Invalid token", "INVALID_TOKEN", 401);
  }
}

export class RefreshFailedError extends AuthError {
  constructor(originalError?: Error) {
    super(
      `Token refresh failed: ${originalError?.message || "Unknown error"}`,
      "REFRESH_FAILED",
      401,
    );
  }
}

// ============================================================================
// TOKEN MANAGER
// ============================================================================

class TokenManager {
  constructor(private session?: IronSession<SessionData>) {}

  hasValidTokens(): boolean {
    return !!(
      this.session?.accessToken &&
      this.session?.refreshToken &&
      this.session?.expiresAt
    );
  }

  isTokenExpired(): boolean {
    if (!this.session?.expiresAt) return true;
    return this.session.expiresAt <= Date.now();
  }

  needsRefresh(): boolean {
    if (!this.session?.expiresAt) return false;
    const expiresIn = this.session.expiresAt - Date.now();
    return expiresIn > 0 && expiresIn <= CONFIG.REFRESH_THRESHOLD_MS;
  }

  getSessionSnapshot(): SessionStateSnapshot | null {
    if (!this.session) return null;

    return {
      accessToken: this.session.accessToken,
      refreshToken: this.session.refreshToken,
      expiresAt: this.session.expiresAt,
      sessionVersion: this.session.sessionVersion,
      userId: this.session.userId,
      lastActivity: this.session.lastActivity,
      timestamp: Date.now(),
    };
  }

  syncFromSnapshot(snapshot: SessionStateSnapshot) {
    if (!this.session) return;

    const currentVersion = this.session.sessionVersion || 0;
    const snapshotVersion = snapshot.sessionVersion || 0;

    if (snapshotVersion >= currentVersion) {
      this.session.accessToken = snapshot.accessToken;
      this.session.refreshToken = snapshot.refreshToken;
      this.session.expiresAt = snapshot.expiresAt;
      this.session.sessionVersion = snapshot.sessionVersion;
      this.session.userId = snapshot.userId;
      this.session.lastActivity = snapshot.lastActivity;

      logger.debug("Session synced from shared state", {
        version: snapshot.sessionVersion,
      });
    }
  }

  async ensureValidToken(): Promise<string> {
    const sharedSnapshot = sharedState.getState();
    if (sharedSnapshot && this.session) {
      this.syncFromSnapshot(sharedSnapshot);
    }

    if (!this.hasValidTokens()) {
      logger.debug("Missing required session data");
      return "";
    }

    if (this.isTokenExpired()) {
      logger.warn("Token already expired");
      return await this.refresh();
    }

    const now = Date.now();
    if (this.session) {
      this.session.lastActivity = now;
    }

    if (!this.needsRefresh()) {
      logger.debug("Token still valid");
      return this.session!.accessToken!;
    }

    logger.info("Token needs refresh");

    const existingPromise = sharedState.getRefreshPromise();
    if (existingPromise) {
      logger.debug("Reusing existing refresh promise");
      const result = await existingPromise;

      const snapshot = sharedState.getState();
      if (snapshot && this.session) {
        this.syncFromSnapshot(snapshot);
      }

      return result.access_token;
    }

    return await this.refresh();
  }

  private async refresh(): Promise<string> {
    if (!this.session?.refreshToken) {
      logger.warn("Cannot refresh: no refresh token");
      throw new InvalidTokenError();
    }

    const refreshPromise = this.performRefresh();
    sharedState.setRefreshPromise(refreshPromise);

    try {
      const result = await refreshPromise;
      return result.access_token;
    } finally {
      sharedState.setRefreshPromise(null);
    }
  }

  private async performRefresh(): Promise<dto.RefreshTokenResponse> {
    try {
      logger.info("Starting token refresh");

      const directClient = new Client(process.env.API_URL!, {});
      const response = await directClient.authentication.RefreshToken({
        refresh_token: this.session!.refreshToken!,
      });

      logger.info("Token refresh successful");

      this.updateSessionTokens(response);
      await this.session!.save();

      sharedState.updateState(this.getSessionSnapshot());

      return response;
    } catch (error) {
      logger.error("Token refresh failed", error);
      this.clearSession();
      sharedState.updateState(null);
      throw new RefreshFailedError(error instanceof Error ? error : undefined);
    }
  }

  updateSessionTokens(response: dto.RefreshTokenResponse | dto.SignInResponse) {
    if (!this.session) return;

    this.session.accessToken = response.access_token;
    this.session.refreshToken = response.refresh_token;
    this.session.expiresAt = response.expires_at * 1000;
    this.session.lastActivity = Date.now();
    this.session.sessionVersion = (this.session.sessionVersion || 0) + 1;

    sharedState.updateState(this.getSessionSnapshot());
  }

  clearSession() {
    if (!this.session) return;
    this.session.accessToken = undefined;
    this.session.refreshToken = undefined;
    this.session.expiresAt = undefined;
    this.session.sessionVersion = undefined;
    this.session.meCache = undefined;
    this.session.userId = undefined;
    this.session.lastActivity = undefined;
    this.session.destroy();

    sharedState.updateState(null);
  }

  isMeCacheValid(): boolean {
    if (!this.session?.meCache) return false;
    const cacheAge = Date.now() - this.session.meCache.timestamp;
    return cacheAge < CONFIG.ME_CACHE_TTL_MS;
  }

  async updateMeCache(data: dto.MeResponse) {
    if (!this.session) return;
    this.session.meCache = {
      data,
      timestamp: Date.now(),
    };
    this.session.userId = data.user?.Id;
    await this.session.save();

    sharedState.updateState(this.getSessionSnapshot());
  }

  getCachedMe(): dto.MeResponse | null {
    return this.session?.meCache?.data || null;
  }
}

// ============================================================================
// AUTH SERVER
// ============================================================================

export class AuthServer {
  private client: Client;
  private tokenManager: TokenManager;

  constructor(
    private context: AuthContext,
    private session?: IronSession<SessionData>,
  ) {
    this.tokenManager = new TokenManager(session);

    this.client = new Client(process.env.API_URL!, {
      auth: async () => this.tokenManager.ensureValidToken(),
    });

    if (session) {
      const snapshot = this.tokenManager.getSessionSnapshot();
      if (snapshot) {
        sharedState.updateState(snapshot);
      }
    }
  }

  async acceptInvitation(
    organizationId: string,
    invitationId: string,
  ): Promise<dto.AcceptInvitationResponse> {
    try {
      logger.info("Accept invitation attempt");
      const response = await this.client.authentication.AcceptInvitation(
        organizationId,
        invitationId,
      );
      logger.info("Accept invitation successful");
      return response;
    } catch (error) {
      logger.error("Accept invitation failed", error);
      throw error;
    }
  }

  async cancelInvitation(
    organizationId: string,
    invitationId: string,
  ): Promise<dto.CancelInvitationResponse> {
    try {
      logger.info("Cancel invitation attempt");
      const response = await this.client.authentication.CancelInvitation(
        organizationId,
        invitationId,
      );
      logger.info("Cancel invitation successful");
      return response;
    } catch (error) {
      logger.error("Cancel invitation failed", error);
      throw error;
    }
  }

  async changePassword(
    request: dto.ChangePasswordRequest,
  ): Promise<dto.ChangePasswordResponse> {
    try {
      logger.info("Change password attempt");
      const response = await this.client.authentication.ChangePassword(request);
      logger.info("Change password successful");
      return response;
    } catch (error) {
      logger.error("Change password failed", error);
      throw error;
    }
  }

  async createInvitation(
    organizationId: string,
    request: dto.CreateInvitationRequest,
  ): Promise<dto.CreateInvitationResponse> {
    try {
      logger.info("Create invitation attempt");
      const response = await this.client.authentication.CreateInvitation(
        organizationId,
        request,
      );
      logger.info("Create invitation successful");
      return response;
    } catch (error) {
      logger.error("Create invitation failed", error);
      throw error;
    }
  }

  async createOrganization(
    request: dto.CreateOrganizationRequest,
  ): Promise<dto.CreateOrganizationResponse> {
    try {
      logger.info("Create organization attempt");
      const response =
        await this.client.authentication.CreateOrganization(request);
      logger.info("Create organization successful");
      return response;
    } catch (error) {
      logger.error("Create organization failed", error);
      throw error;
    }
  }

  async deleteMember(
    organizationId: string,
    memberId: string,
  ): Promise<dto.DeleteMemberResponse> {
    try {
      logger.info("Delete member attempt");
      const response = await this.client.authentication.DeleteMember(
        organizationId,
        memberId,
      );
      logger.info("Delete member successful");
      return response;
    } catch (error) {
      logger.error("Delete member failed", error);
      throw error;
    }
  }

  async deleteOrganization(
    organizationId: string,
  ): Promise<dto.DeleteOrganizationResponse> {
    try {
      logger.info("Delete organization attempt");
      const response =
        await this.client.authentication.DeleteOrganization(organizationId);
      logger.info("Delete organization successful");
      return response;
    } catch (error) {
      logger.error("Delete organization failed", error);
      throw error;
    }
  }

  async deleteSession(sessionId: string): Promise<dto.DeleteSessionResponse> {
    try {
      logger.info("Delete session attempt");
      const response =
        await this.client.authentication.DeleteSession(sessionId);
      logger.info("Delete session successful");
      return response;
    } catch (error) {
      logger.error("Delete session failed", error);
      throw error;
    }
  }

  async disableTwoFactor(): Promise<dto.DisableTwoFactorResponse> {
    try {
      logger.info("Disable two factor attempt");
      const response = await this.client.authentication.DisableTwoFactor();
      logger.info("Disable two factor successful");
      return response;
    } catch (error) {
      logger.error("Disable two factor failed", error);
      throw error;
    }
  }

  async enableTwoFactor(
    request: dto.EnableTwoFactorRequest,
  ): Promise<dto.EnableTwoFactorResponse> {
    try {
      logger.info("Enable two factor attempt");
      const response =
        await this.client.authentication.EnableTwoFactor(request);
      logger.info("Enable two factor successful");
      return response;
    } catch (error) {
      logger.error("Enable two factor failed", error);
      throw error;
    }
  }

  async forgetPassword(
    request: dto.ForgetPasswordRequest,
  ): Promise<dto.ForgetPasswordResponse> {
    try {
      logger.info("Forget password attempt");
      const directClient = new Client(process.env.API_URL!, {});
      const response =
        await directClient.authentication.ForgetPassword(request);
      logger.info("Forget password successful");
      return response;
    } catch (error) {
      logger.error("Forget password failed", error);
      throw error;
    }
  }

  async generateBackupCodes(): Promise<dto.GenerateBackupCodesResponse> {
    try {
      logger.info("Generate backup codes attempt");
      const response = await this.client.authentication.GenerateBackupCodes();
      logger.info("Generate backup codes successful");
      return response;
    } catch (error) {
      logger.error("Generate backup codes failed", error);
      throw error;
    }
  }

  async getInvitations(
    organizationId: string,
  ): Promise<dto.GetInvitationsResponse> {
    try {
      logger.info("Get invitations attempt");
      const response =
        await this.client.authentication.GetInvitations(organizationId);
      logger.info("Get invitations successful");
      return response;
    } catch (error) {
      logger.error("Get invitations failed", error);
      throw error;
    }
  }

  async getMembers(organizationId: string): Promise<dto.GetMembersResponse> {
    try {
      logger.info("Get members attempt");
      const response =
        await this.client.authentication.GetMembers(organizationId);
      logger.info("Get members successful");
      return response;
    } catch (error) {
      logger.error("Get members failed", error);
      throw error;
    }
  }

  async getOrganization(
    organizationId: string,
  ): Promise<dto.GetOrganizationResponse> {
    try {
      logger.info("Get organization attempt");
      const response =
        await this.client.authentication.GetOrganization(organizationId);
      logger.info("Get organization successful");
      return response;
    } catch (error) {
      logger.error("Get organization failed", error);
      throw error;
    }
  }

  async getOrganizations(): Promise<dto.GetOrganizationsResponse> {
    try {
      logger.info("Get organizations attempt");
      const response = await this.client.authentication.GetOrganizations();
      logger.info("Get organizations successful");
      return response;
    } catch (error) {
      logger.error("Get organizations failed", error);
      throw error;
    }
  }

  async getSessions(): Promise<dto.GetSessionsResponse> {
    try {
      logger.info("Get sessions attempt");
      const response = await this.client.authentication.GetSessions();
      logger.info("Get sessions successful");
      return response;
    } catch (error) {
      logger.error("Get sessions failed", error);
      throw error;
    }
  }

  async magicLinkVerify(
    request: dto.MagicLinkVerifyRequest,
  ): Promise<dto.MagicLinkVerifyResponse> {
    try {
      logger.info("Magic link verify attempt");
      const directClient = new Client(process.env.API_URL!, {});
      const response =
        await directClient.authentication.MagicLinkVerify(request);
      logger.info("Magic link verify successful");
      if (this.session) {
        this.tokenManager.updateSessionTokens(response);
        await this.session.save();
      }
      return response;
    } catch (error) {
      logger.error("Magic link verify failed", error);
      throw error;
    }
  }

  async rejectInvitation(
    organizationId: string,
    invitationId: string,
  ): Promise<dto.RejectInvitationResponse> {
    try {
      logger.info("Reject invitation attempt");
      const response = await this.client.authentication.RejectInvitation(
        organizationId,
        invitationId,
      );
      logger.info("Reject invitation successful");
      return response;
    } catch (error) {
      logger.error("Reject invitation failed", error);
      throw error;
    }
  }

  async resetPassword(
    request: dto.ResetPasswordRequest,
  ): Promise<dto.ResetPasswordResponse> {
    try {
      logger.info("Reset password attempt");
      const directClient = new Client(process.env.API_URL!, {});
      const response = await directClient.authentication.ResetPassword(request);
      logger.info("Reset password successful");
      return response;
    } catch (error) {
      logger.error("Reset password failed", error);
      throw error;
    }
  }

  async sendEmailVerification(
    request: dto.SendEmailVerificationRequest,
  ): Promise<dto.SendEmailVerificationResponse> {
    try {
      logger.info("Send email verification attempt");
      const directClient = new Client(process.env.API_URL!, {});
      const response =
        await directClient.authentication.SendEmailVerification(request);
      logger.info("Send email verification successful");
      return response;
    } catch (error) {
      logger.error("Send email verification failed", error);
      throw error;
    }
  }

  async signInMagicLink(
    request: dto.SignInMagicLinkRequest,
  ): Promise<dto.SignInMagicLinkResponse> {
    try {
      logger.info("Sign in magic link attempt");
      const directClient = new Client(process.env.API_URL!, {});
      const response =
        await directClient.authentication.SignInMagicLink(request);
      logger.info("Sign in magic link successful");
      return response;
    } catch (error) {
      logger.error("Sign in magic link failed", error);
      throw error;
    }
  }

  async signInSocial(
    request: dto.SignInSocialRequest,
  ): Promise<dto.SignInSocialResponse> {
    try {
      logger.info("Sign in social attempt");
      const directClient = new Client(process.env.API_URL!, {});
      const response = await directClient.authentication.SignInSocial(request);
      logger.info("Sign in social successful");
      return response;
    } catch (error) {
      logger.error("Sign in social failed", error);
      throw error;
    }
  }

  async signInSocialCallback(
    provider: string,
    request: dto.SignInSocialCallbackRequest,
  ): Promise<dto.SignInSocialCallbackResponse> {
    try {
      logger.info("Sign in social callback attempt");
      const directClient = new Client(process.env.API_URL!, {});
      const response = await directClient.authentication.SignInSocialCallback(
        provider,
        request,
      );
      logger.info("Sign in social callback successful");
      if (this.session) {
        this.tokenManager.updateSessionTokens(response);
        await this.session.save();
      }
      return response;
    } catch (error) {
      logger.error("Sign in social callback failed", error);
      throw error;
    }
  }

  async switchOrganization(
    request: dto.SwitchOrganizationRequest,
  ): Promise<dto.SwitchOrganizationResponse> {
    try {
      logger.info("Switch organization attempt");
      const response =
        await this.client.authentication.SwitchOrganization(request);
      logger.info("Switch organization successful");
      return response;
    } catch (error) {
      logger.error("Switch organization failed", error);
      throw error;
    }
  }

  async updateMemberRole(
    organizationId: string,
    memberId: string,
    request: dto.UpdateMemberRoleRequest,
  ): Promise<dto.UpdateMemberRoleResponse> {
    try {
      logger.info("Update member role attempt");
      const response = await this.client.authentication.UpdateMemberRole(
        organizationId,
        memberId,
        request,
      );
      logger.info("Update member role successful");
      return response;
    } catch (error) {
      logger.error("Update member role failed", error);
      throw error;
    }
  }

  async updateOrganization(
    organizationId: string,
    request: dto.UpdateOrganizationRequest,
  ): Promise<dto.UpdateOrganizationResponse> {
    try {
      logger.info("Update organization attempt");
      const response = await this.client.authentication.UpdateOrganization(
        organizationId,
        request,
      );
      logger.info("Update organization successful");
      return response;
    } catch (error) {
      logger.error("Update organization failed", error);
      throw error;
    }
  }

  async verifyEmail(
    request: dto.VerifyEmailRequest,
  ): Promise<dto.VerifyEmailResponse> {
    try {
      logger.info("Verify email attempt");
      const directClient = new Client(process.env.API_URL!, {});
      const response = await directClient.authentication.VerifyEmail(request);
      logger.info("Verify email successful");
      return response;
    } catch (error) {
      logger.error("Verify email failed", error);
      throw error;
    }
  }

  async verifyTwoFactor(
    request: dto.VerifyTwoFactorRequest,
  ): Promise<dto.VerifyTwoFactorResponse> {
    try {
      logger.info("Verify two factor attempt");
      const response =
        await this.client.authentication.VerifyTwoFactor(request);
      logger.info("Verify two factor successful");
      return response;
    } catch (error) {
      logger.error("Verify two factor failed", error);
      throw error;
    }
  }

  async signUp(request: dto.SignUpRequest): Promise<dto.SignUpResponse> {
    try {
      logger.info("Sign up attempt");
      const directClient = new Client(process.env.API_URL!, {});
      const response = await directClient.authentication.SignUp(request);
      logger.info("Sign up successful");
      return response;
    } catch (error) {
      logger.error("Sign up failed", error);
      throw error;
    }
  }

  async signIn(request: dto.SignInRequest): Promise<dto.SignInResponse> {
    try {
      logger.info("Sign in attempt");
      const directClient = new Client(process.env.API_URL!, {});
      const response = await directClient.authentication.SignIn(request);

      if (this.session) {
        this.tokenManager.updateSessionTokens(response);
        await this.session.save();
        logger.info("Sign in successful, session created");
      }

      return response;
    } catch (error) {
      logger.error("Sign in failed", error);
      throw error;
    }
  }

  async signOut(request?: dto.SignOutRequest): Promise<dto.SignOutResponse> {
    try {
      logger.info("Sign out attempt");

      const signOutRequest: dto.SignOutRequest = request || {
        access_token: this.session?.accessToken || "",
        refresh_token: this.session?.refreshToken || "",
      };

      const response = await this.client.authentication.SignOut(signOutRequest);
      this.tokenManager.clearSession();
      logger.info("Session destroyed");

      return response;
    } catch (error) {
      logger.error("Sign out failed", error);
      this.tokenManager.clearSession();
      throw error;
    }
  }

  async refreshToken(
    request: dto.RefreshTokenRequest,
  ): Promise<dto.RefreshTokenResponse> {
    try {
      logger.info("Manual token refresh");
      const response = await this.client.authentication.RefreshToken(request);

      if (this.session) {
        this.tokenManager.updateSessionTokens(response);
        await this.session.save();
      }

      return response;
    } catch (error) {
      logger.error("Manual token refresh failed", error);
      throw error;
    }
  }

  async isAuthenticated(): Promise<boolean> {
    try {
      if (!this.tokenManager.hasValidTokens()) {
        logger.debug("Not authenticated: missing tokens");
        return false;
      }

      const token = await this.tokenManager.ensureValidToken();
      const isAuth = !!token;
      logger.debug("Authentication check", { isAuthenticated: isAuth });

      return isAuth;
    } catch (error) {
      logger.error("Authentication check failed", error);
      return false;
    }
  }

  async getMe(forceRefresh = false): Promise<dto.MeResponse | null> {
    try {
      if (!(await this.isAuthenticated())) {
        return null;
      }

      if (!forceRefresh && this.tokenManager.isMeCacheValid()) {
        logger.debug("Returning cached /me data (24h cache)");
        return this.tokenManager.getCachedMe();
      }

      logger.debug("Fetching fresh /me from Encore Go");
      const meData = await this.client.authentication.Me();
      await this.tokenManager.updateMeCache(meData);

      return meData;
    } catch (error) {
      logger.error("Failed to get user data", error);
      return null;
    }
  }

  getClient(): Client {
    return this.client;
  }

  isSessionValid(): boolean {
    return (
      this.tokenManager.hasValidTokens() && !this.tokenManager.isTokenExpired()
    );
  }

  getTimeUntilExpiry(): number {
    if (!this.session?.expiresAt) return 0;
    return Math.max(0, this.session.expiresAt - Date.now());
  }

  async clearMeCache(): Promise<void> {
    if (this.session) {
      this.session.meCache = undefined;
      await this.session.save();
    }
  }

  getSessionSnapshot(): SessionStateSnapshot | null {
    return this.tokenManager.getSessionSnapshot();
  }
}

// ============================================================================
// AUTH CLIENT
// ============================================================================

export class AuthClient {
  private readonly baseUrl = "/api/auth";
  private abortControllers = new Map<string, AbortController>();
  private client: Client;
  private currentAccessToken: string = "";
  private unsubscribe?: () => void;

  constructor() {
    const apiUrl = process.env.API_URL || "/api";
    this.client = new Client(apiUrl, {
      auth: async () => {
        const state = sharedState.getState();
        if (state?.accessToken) {
          this.currentAccessToken = state.accessToken;
        }
        return this.currentAccessToken;
      },
    });

    if (typeof window !== "undefined") {
      this.unsubscribe = sharedState.subscribe((state) => {
        if (state?.accessToken) {
          this.currentAccessToken = state.accessToken;
          logger.debug("Client access token synced from shared state");
        } else {
          this.currentAccessToken = "";
        }
      });

      sharedState.setupManualSync(async () => {
        try {
          const result = await this.fetchAPI<{
            authenticated: boolean;
            state?: SessionStateSnapshot;
          }>("/session-state", { method: "GET" });

          if (result.state) {
            sharedState.updateState(result.state);
          }
        } catch (error) {
          logger.debug("Background sync failed", { error });
        }
      });
    }
  }

  setAccessToken(token: string): void {
    this.currentAccessToken = token;
  }

  clearAccessToken(): void {
    this.currentAccessToken = "";
  }

  getAccessToken(): string {
    const state = sharedState.getState();
    return state?.accessToken || this.currentAccessToken;
  }

  private async fetchAPI<T>(
    endpoint: string,
    options: RequestInit = {},
  ): Promise<T> {
    const requestId = `${endpoint}-${Date.now()}`;
    const controller = new AbortController();

    this.abortControllers.set(requestId, controller);

    const timeoutId = setTimeout(
      () => controller.abort(),
      CONFIG.API_TIMEOUT_MS,
    );

    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...options.headers,
        },
        credentials: "include",
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const error = await response
          .json()
          .catch(() => ({ message: "Request failed", code: "UNKNOWN_ERROR" }));

        throw new AuthError(
          error.message || "Request failed",
          error.code || "API_ERROR",
          response.status,
        );
      }

      return response.json();
    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof Error && error.name === "AbortError") {
        throw new AuthError("Request timeout", "TIMEOUT", 408);
      }

      throw error;
    } finally {
      this.abortControllers.delete(requestId);
    }
  }

  acceptInvitation = async (
    organizationId: string,
    invitationId: string,
  ): Promise<dto.AcceptInvitationResponse> => {
    return this.fetchAPI(
      `/accept-invitation?organization_id=${encodeURIComponent(organizationId)}&invitation_id=${encodeURIComponent(invitationId)}`,
      {
        method: "POST",
      },
    );
  };

  cancelInvitation = async (
    organizationId: string,
    invitationId: string,
  ): Promise<dto.CancelInvitationResponse> => {
    return this.fetchAPI(
      `/cancel-invitation?organization_id=${encodeURIComponent(organizationId)}&invitation_id=${encodeURIComponent(invitationId)}`,
      {
        method: "POST",
      },
    );
  };

  changePassword = async (
    request: dto.ChangePasswordRequest,
  ): Promise<dto.ChangePasswordResponse> => {
    return this.fetchAPI("/change-password", {
      method: "POST",
      body: JSON.stringify(request),
    });
  };

  createInvitation = async (
    organizationId: string,
    request: dto.CreateInvitationRequest,
  ): Promise<dto.CreateInvitationResponse> => {
    return this.fetchAPI(
      `/create-invitation?organization_id=${encodeURIComponent(organizationId)}`,
      {
        method: "POST",
        body: JSON.stringify(request),
      },
    );
  };

  createOrganization = async (
    request: dto.CreateOrganizationRequest,
  ): Promise<dto.CreateOrganizationResponse> => {
    return this.fetchAPI("/create-organization", {
      method: "POST",
      body: JSON.stringify(request),
    });
  };

  deleteMember = async (
    organizationId: string,
    memberId: string,
  ): Promise<dto.DeleteMemberResponse> => {
    return this.fetchAPI(
      `/delete-member?organization_id=${encodeURIComponent(organizationId)}&member_id=${encodeURIComponent(memberId)}`,
      {
        method: "DELETE",
      },
    );
  };

  deleteOrganization = async (
    organizationId: string,
  ): Promise<dto.DeleteOrganizationResponse> => {
    return this.fetchAPI(
      `/delete-organization?organization_id=${encodeURIComponent(organizationId)}`,
      {
        method: "DELETE",
      },
    );
  };

  deleteSession = async (
    sessionId: string,
  ): Promise<dto.DeleteSessionResponse> => {
    return this.fetchAPI(
      `/delete-session?session_id=${encodeURIComponent(sessionId)}`,
      {
        method: "DELETE",
      },
    );
  };

  disableTwoFactor = async (): Promise<dto.DisableTwoFactorResponse> => {
    return this.fetchAPI("/disable-two-factor", {
      method: "POST",
    });
  };

  enableTwoFactor = async (
    request: dto.EnableTwoFactorRequest,
  ): Promise<dto.EnableTwoFactorResponse> => {
    return this.fetchAPI("/enable-two-factor", {
      method: "POST",
      body: JSON.stringify(request),
    });
  };

  forgetPassword = async (
    request: dto.ForgetPasswordRequest,
  ): Promise<dto.ForgetPasswordResponse> => {
    return this.fetchAPI("/forget-password", {
      method: "POST",
      body: JSON.stringify(request),
    });
  };

  generateBackupCodes = async (): Promise<dto.GenerateBackupCodesResponse> => {
    return this.fetchAPI("/generate-backup-codes", {
      method: "POST",
    });
  };

  getInvitations = async (
    organizationId: string,
  ): Promise<dto.GetInvitationsResponse> => {
    return this.fetchAPI(
      `/get-invitations?organization_id=${encodeURIComponent(organizationId)}`,
      {
        method: "GET",
      },
    );
  };

  getMembers = async (
    organizationId: string,
  ): Promise<dto.GetMembersResponse> => {
    return this.fetchAPI(
      `/get-members?organization_id=${encodeURIComponent(organizationId)}`,
      {
        method: "GET",
      },
    );
  };

  getOrganization = async (
    organizationId: string,
  ): Promise<dto.GetOrganizationResponse> => {
    return this.fetchAPI(
      `/get-organization?organization_id=${encodeURIComponent(organizationId)}`,
      {
        method: "GET",
      },
    );
  };

  getOrganizations = async (): Promise<dto.GetOrganizationsResponse> => {
    return this.fetchAPI("/get-organizations", {
      method: "GET",
    });
  };

  getSessions = async (): Promise<dto.GetSessionsResponse> => {
    return this.fetchAPI("/get-sessions", {
      method: "GET",
    });
  };

  magicLinkVerify = async (
    request: dto.MagicLinkVerifyRequest,
  ): Promise<dto.MagicLinkVerifyResponse> => {
    const response = await this.fetchAPI<dto.MagicLinkVerifyResponse>(
      "/magic-link-verify",
      {
        method: "POST",
        body: JSON.stringify(request),
      },
    );

    if (response.access_token) {
      this.setAccessToken(response.access_token);

      sharedState.updateState({
        accessToken: response.access_token,
        refreshToken: response.refresh_token,
        expiresAt: response.expires_at * 1000,
        sessionVersion: 1,
        lastActivity: Date.now(),
        timestamp: Date.now(),
      });
    }

    return response;
  };

  rejectInvitation = async (
    organizationId: string,
    invitationId: string,
  ): Promise<dto.RejectInvitationResponse> => {
    return this.fetchAPI(
      `/reject-invitation?organization_id=${encodeURIComponent(organizationId)}&invitation_id=${encodeURIComponent(invitationId)}`,
      {
        method: "POST",
      },
    );
  };

  resetPassword = async (
    request: dto.ResetPasswordRequest,
  ): Promise<dto.ResetPasswordResponse> => {
    return this.fetchAPI("/reset-password", {
      method: "POST",
      body: JSON.stringify(request),
    });
  };

  sendEmailVerification = async (
    request: dto.SendEmailVerificationRequest,
  ): Promise<dto.SendEmailVerificationResponse> => {
    return this.fetchAPI("/send-email-verification", {
      method: "POST",
      body: JSON.stringify(request),
    });
  };

  signInMagicLink = async (
    request: dto.SignInMagicLinkRequest,
  ): Promise<dto.SignInMagicLinkResponse> => {
    return this.fetchAPI("/sign-in-magic-link", {
      method: "POST",
      body: JSON.stringify(request),
    });
  };

  signInSocial = async (
    request: dto.SignInSocialRequest,
  ): Promise<dto.SignInSocialResponse> => {
    return this.fetchAPI("/sign-in-social", {
      method: "POST",
      body: JSON.stringify(request),
    });
  };

  signInSocialCallback = async (
    provider: string,
    request: dto.SignInSocialCallbackRequest,
  ): Promise<dto.SignInSocialCallbackResponse> => {
    const queryParams = new URLSearchParams({
      provider: provider,
      code: request.code || "",
      state: request.state || "",
      error: request.error || "",
    }).toString();
    const response = await this.fetchAPI<dto.SignInSocialCallbackResponse>(
      `/sign-in-social-callback?${queryParams}`,
      {
        method: "GET",
      },
    );

    if (response.access_token) {
      this.setAccessToken(response.access_token);

      sharedState.updateState({
        accessToken: response.access_token,
        refreshToken: response.refresh_token,
        expiresAt: response.expires_at * 1000,
        sessionVersion: 1,
        lastActivity: Date.now(),
        timestamp: Date.now(),
      });
    }

    return response;
  };

  switchOrganization = async (
    request: dto.SwitchOrganizationRequest,
  ): Promise<dto.SwitchOrganizationResponse> => {
    return this.fetchAPI("/switch-organization", {
      method: "POST",
      body: JSON.stringify(request),
    });
  };

  updateMemberRole = async (
    organizationId: string,
    memberId: string,
    request: dto.UpdateMemberRoleRequest,
  ): Promise<dto.UpdateMemberRoleResponse> => {
    return this.fetchAPI(
      `/update-member-role?organization_id=${encodeURIComponent(organizationId)}&member_id=${encodeURIComponent(memberId)}`,
      {
        method: "PATCH",
        body: JSON.stringify(request),
      },
    );
  };

  updateOrganization = async (
    organizationId: string,
    request: dto.UpdateOrganizationRequest,
  ): Promise<dto.UpdateOrganizationResponse> => {
    return this.fetchAPI(
      `/update-organization?organization_id=${encodeURIComponent(organizationId)}`,
      {
        method: "PUT",
        body: JSON.stringify(request),
      },
    );
  };

  verifyEmail = async (
    request: dto.VerifyEmailRequest,
  ): Promise<dto.VerifyEmailResponse> => {
    return this.fetchAPI("/verify-email", {
      method: "POST",
      body: JSON.stringify(request),
    });
  };

  verifyTwoFactor = async (
    request: dto.VerifyTwoFactorRequest,
  ): Promise<dto.VerifyTwoFactorResponse> => {
    return this.fetchAPI("/verify-two-factor", {
      method: "POST",
      body: JSON.stringify(request),
    });
  };

  signUp = async (request: dto.SignUpRequest): Promise<dto.SignUpResponse> => {
    return this.fetchAPI<dto.SignUpResponse>("/sign-up", {
      method: "POST",
      body: JSON.stringify(request),
    });
  };

  signIn = async (request: dto.SignInRequest): Promise<dto.SignInResponse> => {
    const response = await this.fetchAPI<dto.SignInResponse>("/sign-in", {
      method: "POST",
      body: JSON.stringify(request),
    });

    if (response.access_token) {
      this.setAccessToken(response.access_token);

      sharedState.updateState({
        accessToken: response.access_token,
        refreshToken: response.refresh_token,
        expiresAt: response.expires_at * 1000,
        sessionVersion: 1,
        lastActivity: Date.now(),
        timestamp: Date.now(),
      });
    }

    return response;
  };

  signOut = async (): Promise<dto.SignOutResponse> => {
    const response = await this.fetchAPI<dto.SignOutResponse>("/sign-out", {
      method: "POST",
      body: JSON.stringify({}),
    });

    this.clearAccessToken();
    sharedState.updateState(null);

    return response;
  };

  me = async (): Promise<dto.MeResponse> => {
    return this.fetchAPI<dto.MeResponse>("/me", {
      method: "GET",
    });
  };

  refreshToken = async (
    request: dto.RefreshTokenRequest,
  ): Promise<dto.RefreshTokenResponse> => {
    return this.fetchAPI<dto.RefreshTokenResponse>("/refresh-token", {
      method: "POST",
      body: JSON.stringify(request),
    });
  };

  isAuthenticated = async (): Promise<boolean> => {
    try {
      const result = await this.fetchAPI<{ authenticated: boolean }>(
        "/is-authenticated",
        { method: "GET" },
      );
      return result.authenticated;
    } catch {
      return false;
    }
  };

  getClient(): Client {
    return this.client;
  }

  getSessionState(): SessionStateSnapshot | null {
    return sharedState.getState();
  }

  subscribeToState(listener: (state: SessionStateSnapshot | null) => void) {
    return sharedState.subscribe(listener);
  }

  async syncSession(): Promise<void> {
    await sharedState.triggerManualSync();
  }

  cancelAllRequests = (): void => {
    this.abortControllers.forEach((controller) => controller.abort());
    this.abortControllers.clear();
  };

  destroy = (): void => {
    this.unsubscribe?.();
    this.cancelAllRequests();
  };
}

// ============================================================================
// PUBLIC API
// ============================================================================

export const getSession = async (): Promise<IronSession<SessionData>> => {
  if (typeof window !== "undefined") {
    throw new Error("getSession can only be called on the server side");
  }

  const { cookies } = await import("next/headers");
  return getIronSession<SessionData>(await cookies(), SESSION_CONFIG);
};

export async function useAuthServer(): Promise<AuthServer> {
  if (typeof window !== "undefined") {
    throw new Error(
      "useAuthServer can only be called on the server side. Use useAuthClient() for client-side operations.",
    );
  }

  const session = await getSession();
  return new AuthServer("server", session);
}

export async function getAuthenticatedClient(): Promise<Client> {
  if (typeof window !== "undefined") {
    throw new Error(
      "getAuthenticatedClient can only be called on the server side",
    );
  }

  const auth = await useAuthServer();
  return auth.getClient();
}

export async function getServiceClient<K extends keyof Client>(
  service: K,
): Promise<Client[K]> {
  if (typeof window !== "undefined") {
    throw new Error("getServiceClient can only be called on the server side");
  }

  const client = await getAuthenticatedClient();
  return client[service];
}

export async function requireAuth(request: NextRequest): Promise<{
  authenticated: boolean;
  session: IronSession<SessionData>;
  response?: NextResponse;
}> {
  const session = await getSession();
  const auth = new AuthServer("middleware", session);

  const authenticated = await auth.isAuthenticated();

  if (!authenticated) {
    return {
      authenticated: false,
      session,
      response: NextResponse.json(
        { error: "Unauthorized", code: "UNAUTHORIZED" },
        { status: 401 },
      ),
    };
  }

  return { authenticated: true, session };
}

export function useAuthClient(): AuthClient {
  if (typeof window === "undefined") {
    return new AuthClient();
  }

  let client = sharedState.getClientInstance();
  if (!client) {
    client = new AuthClient();
    sharedState.setClientInstance(client);
  }

  return client;
}

export async function useAuthMiddleware(request: NextRequest): Promise<{
  authServer: AuthServer;
  session: IronSession<SessionData>;
  response: NextResponse;
}> {
  const response = NextResponse.next();
  const session = await getSession();
  const authServer = new AuthServer("middleware", session);

  return { authServer, session, response };
}

export function useAuthHandler() {
  const handler = async (request: NextRequest): Promise<NextResponse> => {
    try {
      const url = new URL(request.url);
      const action = url.pathname.split("/").pop();

      logger.debug(`API request: ${action}`, { method: request.method });

      const session = await getSession();
      const auth = new AuthServer("server", session);

      const queryMap = Object.fromEntries(url.searchParams.entries());
      const bodyJson = request.method !== "GET" ? await request.json() : null;
      const body = bodyJson || {};
      const params = { ...queryMap, ...body };
      let result: unknown;

      switch (action) {
        case "accept-invitation":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.acceptInvitation(
            params.organization_id,
            params.invitation_id,
          );
          break;

        case "cancel-invitation":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.cancelInvitation(
            params.organization_id,
            params.invitation_id,
          );
          break;

        case "change-password":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.changePassword(body);
          break;

        case "create-invitation":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.createInvitation(params.organization_id, body);
          break;

        case "create-organization":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.createOrganization(body);
          break;

        case "delete-member":
          if (request.method !== "DELETE") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.deleteMember(
            params.organization_id,
            params.member_id,
          );
          break;

        case "delete-organization":
          if (request.method !== "DELETE") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.deleteOrganization(params.organization_id);
          break;

        case "delete-session":
          if (request.method !== "DELETE") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.deleteSession(params.session_id);
          break;

        case "disable-two-factor":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.disableTwoFactor();
          break;

        case "enable-two-factor":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.enableTwoFactor(body);
          break;

        case "forget-password":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.forgetPassword(body);
          break;

        case "generate-backup-codes":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.generateBackupCodes();
          break;

        case "get-invitations":
          if (request.method !== "GET") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.getInvitations(params.organization_id);
          break;

        case "get-members":
          if (request.method !== "GET") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.getMembers(params.organization_id);
          break;

        case "get-organization":
          if (request.method !== "GET") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.getOrganization(params.organization_id);
          break;

        case "get-organizations":
          if (request.method !== "GET") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.getOrganizations();
          break;

        case "get-sessions":
          if (request.method !== "GET") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.getSessions();
          break;

        case "magic-link-verify":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.magicLinkVerify(body);
          break;

        case "reject-invitation":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.rejectInvitation(
            params.organization_id,
            params.invitation_id,
          );
          break;

        case "reset-password":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.resetPassword(body);
          break;

        case "send-email-verification":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.sendEmailVerification(body);
          break;

        case "sign-in-magic-link":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.signInMagicLink(body);
          break;

        case "sign-in-social":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.signInSocial(body);
          break;

        case "sign-in-social-callback":
          if (request.method !== "GET") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.signInSocialCallback(params.provider, {
            code: params.code,
            state: params.state,
            error: params.error,
          });
          break;

        case "switch-organization":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.switchOrganization(body);
          break;

        case "update-member-role":
          if (request.method !== "PATCH") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.updateMemberRole(
            params.organization_id,
            params.member_id,
            body,
          );
          break;

        case "update-organization":
          if (request.method !== "PUT") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.updateOrganization(params.organization_id, body);
          break;

        case "verify-email":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.verifyEmail(body);
          break;

        case "verify-two-factor":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.verifyTwoFactor(body);
          break;

        case "sign-up":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.signUp(body);
          break;

        case "sign-in":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.signIn(body);
          break;

        case "sign-out":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.signOut();
          break;

        case "refresh-token":
          if (request.method !== "POST") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.refreshToken(body);
          break;

        case "is-authenticated":
          if (request.method !== "GET") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = { authenticated: await auth.isAuthenticated() };
          break;

        case "me":
          if (request.method !== "GET") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = await auth.getMe();
          break;

        case "session-state":
          if (request.method !== "GET") {
            return NextResponse.json(
              { error: "Method not allowed" },
              { status: 405 },
            );
          }
          result = {
            authenticated: await auth.isAuthenticated(),
            state: auth.getSessionSnapshot(),
          };
          break;

        default:
          return NextResponse.json(
            { error: "Invalid action", code: "INVALID_ACTION" },
            { status: 400 },
          );
      }

      return NextResponse.json(result);
    } catch (error) {
      const sanitized =
        error instanceof AuthError
          ? { message: error.message, code: error.code }
          : { message: "An error occurred", code: "INTERNAL_ERROR" };

      const statusCode = error instanceof AuthError ? error.statusCode : 500;

      logger.error("Auth handler error", error);

      return NextResponse.json(
        { error: sanitized.message, code: sanitized.code },
        { status: statusCode },
      );
    }
  };

  return {
    GET: handler,
    POST: handler,
    DELETE: handler,
    PATCH: handler,
    PUT: handler,
  };
}

export function getSharedAuthState(): SessionStateSnapshot | null {
  return sharedState.getState();
}

export function subscribeToAuthState(
  listener: (state: SessionStateSnapshot | null) => void,
): () => void {
  return sharedState.subscribe(listener);
}

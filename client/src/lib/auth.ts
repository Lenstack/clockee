import Client, { dto } from "@/generated/client";
import { getIronSession, IronSession, SessionOptions } from "iron-session";
import { NextRequest, NextResponse } from "next/server";

export const sessionOptions: SessionOptions = {
  password: process.env.SESSION_SECRET!,
  cookieName: process.env.APP_NAME!,
  cookieOptions: {
    secure: process.env.ENVIRONMENT === "production",
    httpOnly: true,
    sameSite: "strict",
    maxAge: 60 * 60 * 24, // 24 hours
    path: "/",
    domain: process.env.APP_DOMAIN,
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
};

const ME_CACHE_TTL = 10 * 1000; // 10 seconds
const TOKEN_EXPIRY_TOLERANCE = 5 * 1000; // 5 seconds

export const getSession = async () => {
  const { cookies } = await import("next/headers");
  return getIronSession<SessionData>(await cookies(), sessionOptions);
};

type AuthContext = "server" | "client" | "action" | "middleware";

interface AuthInterface {
  acceptInvitation(
    organizationId: string,
    invitationId: string,
  ): Promise<dto.AcceptInvitationResponse>;
  cancelInvitation(
    organizationId: string,
    invitationId: string,
  ): Promise<dto.CancelInvitationResponse>;
  changePassword(
    params: dto.ChangePasswordRequest,
  ): Promise<dto.ChangePasswordResponse>;
  createInvitation(
    organizationId: string,
    params: dto.CreateInvitationRequest,
  ): Promise<dto.CreateInvitationResponse>;
  createOrganization(
    params: dto.CreateOrganizationRequest,
  ): Promise<dto.CreateOrganizationResponse>;
  deleteMember(
    organizationId: string,
    memberId: string,
  ): Promise<dto.DeleteMemberResponse>;
  deleteOrganization(
    organizationId: string,
  ): Promise<dto.DeleteOrganizationResponse>;
  deleteSession(sessionId: string): Promise<dto.DeleteSessionResponse>;
  disableTwoFactor(): Promise<dto.DisableTwoFactorResponse>;
  enableTwoFactor(
    params: dto.EnableTwoFactorRequest,
  ): Promise<dto.EnableTwoFactorResponse>;
  forgetPassword(
    params: dto.ForgetPasswordRequest,
  ): Promise<dto.ForgetPasswordResponse>;
  generateBackupCodes(): Promise<dto.GenerateBackupCodesResponse>;
  getInvitations(organizationId: string): Promise<dto.GetInvitationsResponse>;
  getMembers(organizationId: string): Promise<dto.GetMembersResponse>;
  getOrganization(organizationId: string): Promise<dto.GetOrganizationResponse>;
  getOrganizations(): Promise<dto.GetOrganizationsResponse>;
  getSessions(): Promise<dto.GetSessionsResponse>;
  magicLinkVerify(
    params: dto.MagicLinkVerifyRequest,
  ): Promise<dto.MagicLinkVerifyResponse>;
  me(): Promise<dto.MeResponse | null>;
  refreshToken(
    params: dto.RefreshTokenRequest,
  ): Promise<dto.RefreshTokenResponse>;
  rejectInvitation(
    organizationId: string,
    invitationId: string,
  ): Promise<dto.RejectInvitationResponse>;
  resetPassword(
    params: dto.ResetPasswordRequest,
  ): Promise<dto.ResetPasswordResponse>;
  sendEmailVerification(
    params: dto.SendEmailVerificationRequest,
  ): Promise<dto.SendEmailVerificationResponse>;
  signIn(params: dto.SignInRequest): Promise<dto.SignInResponse>;
  signInMagicLink(
    params: dto.SignInMagicLinkRequest,
  ): Promise<dto.SignInMagicLinkResponse>;
  signInSocial(
    params: dto.SignInSocialRequest,
  ): Promise<dto.SignInSocialResponse>;
  signInSocialCallback(
    provider: string,
    params: dto.SignInSocialCallbackRequest,
  ): Promise<dto.SignInSocialCallbackResponse>;
  signOut(params: dto.SignOutRequest): Promise<dto.SignOutResponse>;
  signUp(params: dto.SignUpRequest): Promise<dto.SignUpResponse>;
  switchOrganization(
    params: dto.SwitchOrganizationRequest,
  ): Promise<dto.SwitchOrganizationResponse>;
  updateMemberRole(
    organizationId: string,
    memberId: string,
    params: dto.UpdateMemberRoleRequest,
  ): Promise<dto.UpdateMemberRoleResponse>;
  updateOrganization(
    organizationId: string,
    params: dto.UpdateOrganizationRequest,
  ): Promise<dto.UpdateOrganizationResponse>;
  verifyEmail(params: dto.VerifyEmailRequest): Promise<dto.VerifyEmailResponse>;
  verifyTwoFactor(
    params: dto.VerifyTwoFactorRequest,
  ): Promise<dto.VerifyTwoFactorResponse>;
  isAuthenticated(): Promise<boolean>;
  apiClient: Client;
}

class Auth implements AuthInterface {
  private client: Client;
  private context: AuthContext;
  private session?: IronSession<SessionData>;
  private refreshPromise: Promise<dto.RefreshTokenResponse> | null = null;
  constructor(context: AuthContext, session?: IronSession<SessionData>) {
    const baseUrl = process.env.API_URL || "http://localhost:4000";
    this.context = context;
    this.session = session;
    const self = this;
    this.client = new Client(baseUrl, {
      auth: async () => {
        if (!self.session) {
          return undefined;
        }
        if (!self.session.accessToken) {
          return undefined;
        }
        if (self.isTokenExpired()) {
          if (self.session.refreshToken) {
            await self.handleRefresh();
          } else {
            return undefined; // Cannot refresh, treat as unauthenticated
          }
        }
        return self.session.accessToken;
      },
    });
  }
  private isTokenExpired(): boolean {
    if (!this.session?.expiresAt) return true;
    return Date.now() > this.session.expiresAt - TOKEN_EXPIRY_TOLERANCE;
  }
  private async handleRefresh(): Promise<void> {
    if (this.refreshPromise) return this.refreshPromise.then(() => {});
    this.refreshPromise = this.refreshToken({
      refresh_token: this.session?.refreshToken || "",
    })
      .then((resp) => {
        this.refreshPromise = null;
        return resp;
      })
      .catch((err) => {
        this.refreshPromise = null;
        throw err;
      });
    return this.refreshPromise.then(() => {});
  }
  private async saveSession(data: Partial<SessionData>): Promise<void> {
    if (this.session) {
      Object.assign(this.session, data);
      this.session.meCache = undefined;
      await this.session.save();
    }
  }
  private async destroySession(): Promise<void> {
    if (this.session) {
      this.session.meCache = undefined;
      this.session.destroy();
    }
  }
  private invalidateMeCache(): void {
    if (this.session) {
      this.session.meCache = undefined;
    }
  }
  async acceptInvitation(
    organizationId: string,
    invitationId: string,
  ): Promise<dto.AcceptInvitationResponse> {
    const response = await this.client.authentication.AcceptInvitation(
      organizationId,
      invitationId,
    );
    this.invalidateMeCache();
    await this.session?.save();
    return response;
  }
  async cancelInvitation(
    organizationId: string,
    invitationId: string,
  ): Promise<dto.CancelInvitationResponse> {
    const response = await this.client.authentication.CancelInvitation(
      organizationId,
      invitationId,
    );
    this.invalidateMeCache();
    return response;
  }
  async changePassword(
    params: dto.ChangePasswordRequest,
  ): Promise<dto.ChangePasswordResponse> {
    const response = await this.client.authentication.ChangePassword(params);
    this.invalidateMeCache();
    return response;
  }
  async createInvitation(
    organizationId: string,
    params: dto.CreateInvitationRequest,
  ): Promise<dto.CreateInvitationResponse> {
    const response = await this.client.authentication.CreateInvitation(
      organizationId,
      params,
    );
    this.invalidateMeCache();
    return response;
  }
  async createOrganization(
    params: dto.CreateOrganizationRequest,
  ): Promise<dto.CreateOrganizationResponse> {
    const response =
      await this.client.authentication.CreateOrganization(params);
    this.invalidateMeCache();
    return response;
  }
  async deleteMember(
    organizationId: string,
    memberId: string,
  ): Promise<dto.DeleteMemberResponse> {
    const response = await this.client.authentication.DeleteMember(
      organizationId,
      memberId,
    );
    this.invalidateMeCache();
    return response;
  }
  async deleteOrganization(
    organizationId: string,
  ): Promise<dto.DeleteOrganizationResponse> {
    const response =
      await this.client.authentication.DeleteOrganization(organizationId);
    this.invalidateMeCache();
    return response;
  }
  async deleteSession(sessionId: string): Promise<dto.DeleteSessionResponse> {
    const response = await this.client.authentication.DeleteSession(sessionId);
    this.invalidateMeCache();
    return response;
  }
  async disableTwoFactor(): Promise<dto.DisableTwoFactorResponse> {
    const response = await this.client.authentication.DisableTwoFactor();
    this.invalidateMeCache();
    return response;
  }
  async enableTwoFactor(
    params: dto.EnableTwoFactorRequest,
  ): Promise<dto.EnableTwoFactorResponse> {
    const response = await this.client.authentication.EnableTwoFactor(params);
    this.invalidateMeCache();
    return response;
  }
  async forgetPassword(
    params: dto.ForgetPasswordRequest,
  ): Promise<dto.ForgetPasswordResponse> {
    return this.client.authentication.ForgetPassword(params);
  }
  async generateBackupCodes(): Promise<dto.GenerateBackupCodesResponse> {
    return this.client.authentication.GenerateBackupCodes();
  }
  async getInvitations(
    organizationId: string,
  ): Promise<dto.GetInvitationsResponse> {
    return this.client.authentication.GetInvitations(organizationId);
  }
  async getMembers(organizationId: string): Promise<dto.GetMembersResponse> {
    return this.client.authentication.GetMembers(organizationId);
  }
  async getOrganization(
    organizationId: string,
  ): Promise<dto.GetOrganizationResponse> {
    return this.client.authentication.GetOrganization(organizationId);
  }
  async getOrganizations(): Promise<dto.GetOrganizationsResponse> {
    return this.client.authentication.GetOrganizations();
  }
  async getSessions(): Promise<dto.GetSessionsResponse> {
    return this.client.authentication.GetSessions();
  }
  async magicLinkVerify(
    params: dto.MagicLinkVerifyRequest,
  ): Promise<dto.MagicLinkVerifyResponse> {
    const response = await this.client.authentication.MagicLinkVerify(params);
    if (response.access_token) {
      await this.saveSession({
        accessToken: response.access_token,
        refreshToken: response.refresh_token,
        expiresAt: response.expires_at,
      });
    }
    return response;
  }
  async me(): Promise<dto.MeResponse | null> {
    const now = Date.now();
    if (
      this.session?.meCache &&
      now - this.session.meCache.timestamp < ME_CACHE_TTL
    ) {
      return this.session.meCache.data;
    }
    const response = await this.client.authentication.Me();
    if (this.session) {
      this.session.meCache = { data: response, timestamp: now };
      await this.session.save();
    }
    return response;
  }
  async refreshToken(
    params: dto.RefreshTokenRequest,
  ): Promise<dto.RefreshTokenResponse> {
    const effectiveParams: dto.RefreshTokenRequest = {
      refresh_token: params.refresh_token || this.session?.refreshToken || "",
    };
    const baseUrl = process.env.API_URL || "http://localhost:4000";
    const tempClient = new Client(baseUrl, {}); // No auth for refresh
    const response =
      await tempClient.authentication.RefreshToken(effectiveParams);
    if (response.access_token) {
      await this.saveSession({
        accessToken: response.access_token,
        refreshToken: response.refresh_token,
        expiresAt: response.expires_at,
      });
    }
    return response;
  }
  async rejectInvitation(
    organizationId: string,
    invitationId: string,
  ): Promise<dto.RejectInvitationResponse> {
    const response = await this.client.authentication.RejectInvitation(
      organizationId,
      invitationId,
    );
    this.invalidateMeCache();
    return response;
  }
  async resetPassword(
    params: dto.ResetPasswordRequest,
  ): Promise<dto.ResetPasswordResponse> {
    return this.client.authentication.ResetPassword(params);
  }
  async sendEmailVerification(
    params: dto.SendEmailVerificationRequest,
  ): Promise<dto.SendEmailVerificationResponse> {
    return this.client.authentication.SendEmailVerification(params);
  }
  async signIn(params: dto.SignInRequest): Promise<dto.SignInResponse> {
    const response = await this.client.authentication.SignIn(params);
    if (response.access_token) {
      await this.saveSession({
        accessToken: response.access_token,
        refreshToken: response.refresh_token,
        expiresAt: response.expires_at,
      });
    }
    return response;
  }
  async signInMagicLink(
    params: dto.SignInMagicLinkRequest,
  ): Promise<dto.SignInMagicLinkResponse> {
    return this.client.authentication.SignInMagicLink(params);
  }
  async signInSocial(
    params: dto.SignInSocialRequest,
  ): Promise<dto.SignInSocialResponse> {
    return this.client.authentication.SignInSocial(params);
  }
  async signInSocialCallback(
    provider: string,
    params: dto.SignInSocialCallbackRequest,
  ): Promise<dto.SignInSocialCallbackResponse> {
    const response = await this.client.authentication.SignInSocialCallback(
      provider,
      params,
    );
    if (response.access_token) {
      await this.saveSession({
        accessToken: response.access_token,
        refreshToken: response.refresh_token,
        expiresAt: response.expires_at,
      });
    }
    return response;
  }
  async signOut(params: dto.SignOutRequest): Promise<dto.SignOutResponse> {
    const response = await this.client.authentication.SignOut(params);
    if (response.code === 200) {
      await this.destroySession();
    }
    return response;
  }
  async signUp(params: dto.SignUpRequest): Promise<dto.SignUpResponse> {
    const response = await this.client.authentication.SignUp(params);
    return response;
  }
  async switchOrganization(
    params: dto.SwitchOrganizationRequest,
  ): Promise<dto.SwitchOrganizationResponse> {
    const response =
      await this.client.authentication.SwitchOrganization(params);
    this.invalidateMeCache();
    return response;
  }
  async updateMemberRole(
    organizationId: string,
    memberId: string,
    params: dto.UpdateMemberRoleRequest,
  ): Promise<dto.UpdateMemberRoleResponse> {
    const response = await this.client.authentication.UpdateMemberRole(
      organizationId,
      memberId,
      params,
    );
    this.invalidateMeCache();
    return response;
  }
  async updateOrganization(
    organizationId: string,
    params: dto.UpdateOrganizationRequest,
  ): Promise<dto.UpdateOrganizationResponse> {
    const response = await this.client.authentication.UpdateOrganization(
      organizationId,
      params,
    );
    this.invalidateMeCache();
    return response;
  }
  async verifyEmail(
    params: dto.VerifyEmailRequest,
  ): Promise<dto.VerifyEmailResponse> {
    const response = await this.client.authentication.VerifyEmail(params);
    this.invalidateMeCache();
    return response;
  }
  async verifyTwoFactor(
    params: dto.VerifyTwoFactorRequest,
  ): Promise<dto.VerifyTwoFactorResponse> {
    const response = await this.client.authentication.VerifyTwoFactor(params);
    this.invalidateMeCache();
    return response;
  }
  async isAuthenticated(): Promise<boolean> {
    if (!this.session) return false;
    if (!this.session.accessToken) return false;
    if (this.isTokenExpired()) {
      try {
        await this.handleRefresh();
      } catch {
        return false;
      }
    }
    return !!this.session.accessToken;
  }
  get apiClient(): Client {
    return this.client;
  }
}

let globalRefreshPromise: Promise<dto.RefreshTokenResponse> | null = null;

class AuthClient implements AuthInterface {
  private baseUrl = "/api/auth";
  private mePromise: Promise<dto.MeResponse | null> | null = null;
  private meCache: { data: dto.MeResponse; timestamp: number } | null = null;
  constructor() {
    this.baseUrl = "/api/auth";
  }
  private async fetchAPI(
    endpoint: string,
    options?: RequestInit,
  ): Promise<any> {
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options?.headers,
      },
      credentials: "include",
    });
    if (!response.ok) {
      if (response.status === 401 && !endpoint.startsWith("/refresh_token")) {
        await this.handleRefresh();
        // Retry
        const retryResponse = await fetch(`${this.baseUrl}${endpoint}`, {
          ...options,
          headers: {
            "Content-Type": "application/json",
            ...options?.headers,
          },
          credentials: "include",
        });
        if (!retryResponse.ok) {
          const error = await retryResponse
            .json()
            .catch(() => ({ message: "Request failed" }));
          throw new Error(error.message || "Request failed");
        }
        return retryResponse.json();
      } else {
        const error = await response
          .json()
          .catch(() => ({ message: "Request failed" }));
        throw new Error(error.message || "Request failed");
      }
    }
    return response.json();
  }
  private async handleRefresh(): Promise<void> {
    if (globalRefreshPromise) return globalRefreshPromise.then(() => {});
    globalRefreshPromise = this.refreshToken({ refresh_token: "" })
      .then((resp) => {
        globalRefreshPromise = null;
        return resp;
      })
      .catch((err) => {
        globalRefreshPromise = null;
        throw err;
      });
    return globalRefreshPromise.then(() => {});
  }
  async acceptInvitation(
    organizationId: string,
    invitationId: string,
  ): Promise<dto.AcceptInvitationResponse> {
    const response = await this.fetchAPI(
      `/organizations/${encodeURIComponent(organizationId)}/invitations/${encodeURIComponent(invitationId)}/accept`,
      { method: "POST" },
    );
    this.invalidateCache();
    return response;
  }
  async cancelInvitation(
    organizationId: string,
    invitationId: string,
  ): Promise<dto.CancelInvitationResponse> {
    const response = await this.fetchAPI(
      `/organizations/${encodeURIComponent(organizationId)}/invitations/${encodeURIComponent(invitationId)}/cancel`,
      { method: "POST" },
    );
    this.invalidateCache();
    return response;
  }
  async changePassword(
    params: dto.ChangePasswordRequest,
  ): Promise<dto.ChangePasswordResponse> {
    const response = await this.fetchAPI("/change-password", {
      method: "POST",
      body: JSON.stringify(params),
    });
    this.invalidateCache();
    return response;
  }
  async createInvitation(
    organizationId: string,
    params: dto.CreateInvitationRequest,
  ): Promise<dto.CreateInvitationResponse> {
    const response = await this.fetchAPI(
      `/organizations/${encodeURIComponent(organizationId)}/invitations`,
      { method: "POST", body: JSON.stringify(params) },
    );
    this.invalidateCache();
    return response;
  }
  async createOrganization(
    params: dto.CreateOrganizationRequest,
  ): Promise<dto.CreateOrganizationResponse> {
    const response = await this.fetchAPI("/organizations", {
      method: "POST",
      body: JSON.stringify(params),
    });
    this.invalidateCache();
    return response;
  }
  async deleteMember(
    organizationId: string,
    memberId: string,
  ): Promise<dto.DeleteMemberResponse> {
    const response = await this.fetchAPI(
      `/organizations/${encodeURIComponent(organizationId)}/members/${encodeURIComponent(memberId)}`,
      { method: "DELETE" },
    );
    this.invalidateCache();
    return response;
  }
  async deleteOrganization(
    organizationId: string,
  ): Promise<dto.DeleteOrganizationResponse> {
    const response = await this.fetchAPI(
      `/organizations/${encodeURIComponent(organizationId)}`,
      { method: "DELETE" },
    );
    this.invalidateCache();
    return response;
  }
  async deleteSession(sessionId: string): Promise<dto.DeleteSessionResponse> {
    const response = await this.fetchAPI(
      `/sessions/${encodeURIComponent(sessionId)}`,
      { method: "DELETE" },
    );
    this.invalidateCache();
    return response;
  }
  async disableTwoFactor(): Promise<dto.DisableTwoFactorResponse> {
    const response = await this.fetchAPI("/two-factor/disable", {
      method: "POST",
    });
    this.invalidateCache();
    return response;
  }
  async enableTwoFactor(
    params: dto.EnableTwoFactorRequest,
  ): Promise<dto.EnableTwoFactorResponse> {
    const response = await this.fetchAPI("/two-factor/enable", {
      method: "POST",
      body: JSON.stringify(params),
    });
    this.invalidateCache();
    return response;
  }
  async forgetPassword(
    params: dto.ForgetPasswordRequest,
  ): Promise<dto.ForgetPasswordResponse> {
    return this.fetchAPI("/forget-password", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }
  async generateBackupCodes(): Promise<dto.GenerateBackupCodesResponse> {
    return this.fetchAPI("/two-factor/backup-codes", { method: "POST" });
  }
  async getInvitations(
    organizationId: string,
  ): Promise<dto.GetInvitationsResponse> {
    return this.fetchAPI(
      `/organizations/${encodeURIComponent(organizationId)}/invitations`,
      { method: "GET" },
    );
  }
  async getMembers(organizationId: string): Promise<dto.GetMembersResponse> {
    return this.fetchAPI(
      `/organizations/${encodeURIComponent(organizationId)}/members`,
      { method: "GET" },
    );
  }
  async getOrganization(
    organizationId: string,
  ): Promise<dto.GetOrganizationResponse> {
    return this.fetchAPI(
      `/organizations/${encodeURIComponent(organizationId)}`,
      { method: "GET" },
    );
  }
  async getOrganizations(): Promise<dto.GetOrganizationsResponse> {
    return this.fetchAPI("/organizations", { method: "GET" });
  }
  async getSessions(): Promise<dto.GetSessionsResponse> {
    return this.fetchAPI("/sessions", { method: "GET" });
  }
  async magicLinkVerify(
    params: dto.MagicLinkVerifyRequest,
  ): Promise<dto.MagicLinkVerifyResponse> {
    const response = await this.fetchAPI("/magic-link/verify", {
      method: "POST",
      body: JSON.stringify(params),
    });
    this.invalidateCache();
    return response;
  }
  async me(): Promise<dto.MeResponse | null> {
    const now = Date.now();
    if (this.meCache && now - this.meCache.timestamp < ME_CACHE_TTL) {
      return this.meCache.data;
    }
    if (this.mePromise) return this.mePromise;
    this.mePromise = this.fetchAPI("/me", { method: "POST" })
      .then((data) => {
        this.meCache = { data, timestamp: now };
        this.mePromise = null;
        return data;
      })
      .catch((err) => {
        this.mePromise = null;
        return null;
      });
    return this.mePromise;
  }
  async refreshToken(
    params: dto.RefreshTokenRequest,
  ): Promise<dto.RefreshTokenResponse> {
    const response = await this.fetchAPI("/refresh_token", {
      method: "POST",
      body: JSON.stringify(params),
    });
    this.invalidateCache();
    return response;
  }
  async rejectInvitation(
    organizationId: string,
    invitationId: string,
  ): Promise<dto.RejectInvitationResponse> {
    const response = await this.fetchAPI(
      `/organizations/${encodeURIComponent(organizationId)}/invitations/${encodeURIComponent(invitationId)}/reject`,
      { method: "POST" },
    );
    this.invalidateCache();
    return response;
  }
  async resetPassword(
    params: dto.ResetPasswordRequest,
  ): Promise<dto.ResetPasswordResponse> {
    return this.fetchAPI("/reset-password", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }
  async sendEmailVerification(
    params: dto.SendEmailVerificationRequest,
  ): Promise<dto.SendEmailVerificationResponse> {
    return this.fetchAPI("/send-email-verification", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }
  async signIn(params: dto.SignInRequest): Promise<dto.SignInResponse> {
    const response = await this.fetchAPI("/sign_in", {
      method: "POST",
      body: JSON.stringify(params),
    });
    this.invalidateCache();
    return response;
  }
  async signInMagicLink(
    params: dto.SignInMagicLinkRequest,
  ): Promise<dto.SignInMagicLinkResponse> {
    return this.fetchAPI("/sign_in/magic-link", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }
  async signInSocial(
    params: dto.SignInSocialRequest,
  ): Promise<dto.SignInSocialResponse> {
    return this.fetchAPI("/sign_in/social", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }
  async signInSocialCallback(
    provider: string,
    params: dto.SignInSocialCallbackRequest,
  ): Promise<dto.SignInSocialCallbackResponse> {
    const query = new URLSearchParams({
      code: params.code || "",
      error: params.error || "",
      state: params.state || "",
    }).toString();
    const response = await this.fetchAPI(
      `/sign_in/social/callback/${encodeURIComponent(provider)}?${query}`,
      { method: "GET" },
    );
    this.invalidateCache();
    return response;
  }
  async signOut(params: dto.SignOutRequest): Promise<dto.SignOutResponse> {
    const response = await this.fetchAPI("/sign_out", {
      method: "POST",
      body: JSON.stringify(params),
    });
    this.invalidateCache();
    return response;
  }
  async signUp(params: dto.SignUpRequest): Promise<dto.SignUpResponse> {
    return this.fetchAPI("/sign_up", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }
  async switchOrganization(
    params: dto.SwitchOrganizationRequest,
  ): Promise<dto.SwitchOrganizationResponse> {
    const response = await this.fetchAPI("/switch-organization", {
      method: "POST",
      body: JSON.stringify(params),
    });
    this.invalidateCache();
    return response;
  }
  async updateMemberRole(
    organizationId: string,
    memberId: string,
    params: dto.UpdateMemberRoleRequest,
  ): Promise<dto.UpdateMemberRoleResponse> {
    const response = await this.fetchAPI(
      `/organizations/${encodeURIComponent(organizationId)}/members/${encodeURIComponent(memberId)}/role`,
      { method: "PATCH", body: JSON.stringify(params) },
    );
    this.invalidateCache();
    return response;
  }
  async updateOrganization(
    organizationId: string,
    params: dto.UpdateOrganizationRequest,
  ): Promise<dto.UpdateOrganizationResponse> {
    const response = await this.fetchAPI(
      `/organizations/${encodeURIComponent(organizationId)}`,
      { method: "PUT", body: JSON.stringify(params) },
    );
    this.invalidateCache();
    return response;
  }
  async verifyEmail(
    params: dto.VerifyEmailRequest,
  ): Promise<dto.VerifyEmailResponse> {
    const response = await this.fetchAPI("/verify-email", {
      method: "POST",
      body: JSON.stringify(params),
    });
    this.invalidateCache();
    return response;
  }
  async verifyTwoFactor(
    params: dto.VerifyTwoFactorRequest,
  ): Promise<dto.VerifyTwoFactorResponse> {
    const response = await this.fetchAPI("/two-factor/verify", {
      method: "POST",
      body: JSON.stringify(params),
    });
    this.invalidateCache();
    return response;
  }
  async isAuthenticated(): Promise<boolean> {
    try {
      const user = await this.me();
      return !!user;
    } catch {
      return false;
    }
  }
  invalidateCache(): void {
    this.meCache = null;
    this.mePromise = null;
  }
  get apiClient(): Client {
    throw new Error(
      "Direct apiClient access not supported on client-side for security reasons.",
    );
  }
}

export function useAuth(
  context: AuthContext = "client",
  session?: IronSession<SessionData>,
): AuthInterface {
  if (context === "client") {
    return new AuthClient();
  } else {
    return new Auth(context, session);
  }
}

export function useAuthHandler() {
  const handler = async (request: NextRequest) => {
    try {
      const url = new URL(request.url);
      const pathSegments = url.pathname.split("/").filter(Boolean);
      const action = pathSegments[pathSegments.length - 1];
      const session = await getSession();
      const auth = useAuth("server", session);
      switch (action) {
        case "sign_in":
          if (request.method === "POST") {
            const body = await request.json();
            const response = await auth.signIn(body);
            return NextResponse.json(response);
          }
          break;
        case "sign_out":
          if (request.method === "POST") {
            const body = await request.json();
            const response = await auth.signOut(body);
            return NextResponse.json(response);
          }
          break;
        case "sign_up":
          if (request.method === "POST") {
            const body = await request.json();
            const response = await auth.signUp(body);
            return NextResponse.json(response);
          }
          break;
        case "me":
          if (request.method === "POST") {
            const response = await auth.me();
            return NextResponse.json(response);
          }
          break;
        case "refresh_token":
          if (request.method === "POST") {
            const body = await request.json();
            const response = await auth.refreshToken(body);
            return NextResponse.json(response);
          }
          break;
        case "change-password":
          if (request.method === "POST") {
            const body = await request.json();
            const response = await auth.changePassword(body);
            return NextResponse.json(response);
          }
          break;
        case "forget-password":
          if (request.method === "POST") {
            const body = await request.json();
            const response = await auth.forgetPassword(body);
            return NextResponse.json(response);
          }
          break;
        case "reset-password":
          if (request.method === "POST") {
            const body = await request.json();
            const response = await auth.resetPassword(body);
            return NextResponse.json(response);
          }
          break;
        case "verify-email":
          if (request.method === "POST") {
            const body = await request.json();
            const response = await auth.verifyEmail(body);
            return NextResponse.json(response);
          }
          break;
        case "send-email-verification":
          if (request.method === "POST") {
            const body = await request.json();
            const response = await auth.sendEmailVerification(body);
            return NextResponse.json(response);
          }
          break;
        case "organizations":
          if (request.method === "GET") {
            const response = await auth.getOrganizations();
            return NextResponse.json(response);
          } else if (request.method === "POST") {
            const body = await request.json();
            const response = await auth.createOrganization(body);
            return NextResponse.json(response);
          }
          break;
        case "switch-organization":
          if (request.method === "POST") {
            const body = await request.json();
            const response = await auth.switchOrganization(body);
            return NextResponse.json(response);
          }
          break;
        case "sessions":
          if (request.method === "GET") {
            const response = await auth.getSessions();
            return NextResponse.json(response);
          }
          break;
        case "magic-link":
          if (pathSegments[pathSegments.length - 1] === "verify") {
            if (request.method === "POST") {
              const body = await request.json();
              const response = await auth.magicLinkVerify(body);
              return NextResponse.json(response);
            }
          }
          break;
        case "backup-codes":
          if (request.method === "POST") {
            const response = await auth.generateBackupCodes();
            return NextResponse.json(response);
          }
          break;
        case "enable":
          if (pathSegments.includes("two-factor")) {
            if (request.method === "POST") {
              const body = await request.json();
              const response = await auth.enableTwoFactor(body);
              return NextResponse.json(response);
            }
          }
          break;
        case "disable":
          if (pathSegments.includes("two-factor")) {
            if (request.method === "POST") {
              const response = await auth.disableTwoFactor();
              return NextResponse.json(response);
            }
          }
          break;
        case "verify":
          if (pathSegments.includes("two-factor")) {
            if (request.method === "POST") {
              const body = await request.json();
              const response = await auth.verifyTwoFactor(body);
              return NextResponse.json(response);
            }
          }
          break;
        default:
          // Handle dynamic routes like /organizations/:id, /sessions/:id, etc.
          if (
            pathSegments.includes("organizations") &&
            pathSegments.length > 2
          ) {
            const orgId =
              pathSegments[pathSegments.indexOf("organizations") + 1];
            if (pathSegments.includes("invitations")) {
              const invIndex = pathSegments.indexOf("invitations");
              if (pathSegments.length > invIndex + 1) {
                const invId = pathSegments[invIndex + 1];
                if (
                  pathSegments.includes("accept") &&
                  request.method === "POST"
                ) {
                  const response = await auth.acceptInvitation(orgId, invId);
                  return NextResponse.json(response);
                } else if (
                  pathSegments.includes("reject") &&
                  request.method === "POST"
                ) {
                  const response = await auth.rejectInvitation(orgId, invId);
                  return NextResponse.json(response);
                } else if (
                  pathSegments.includes("cancel") &&
                  request.method === "POST"
                ) {
                  const response = await auth.cancelInvitation(orgId, invId);
                  return NextResponse.json(response);
                }
              } else {
                if (request.method === "GET") {
                  const response = await auth.getInvitations(orgId);
                  return NextResponse.json(response);
                } else if (request.method === "POST") {
                  const body = await request.json();
                  const response = await auth.createInvitation(orgId, body);
                  return NextResponse.json(response);
                }
              }
            } else if (pathSegments.includes("members")) {
              const memIndex = pathSegments.indexOf("members");
              if (pathSegments.length > memIndex + 1) {
                const memberId = pathSegments[memIndex + 1];
                if (
                  pathSegments.includes("role") &&
                  request.method === "PATCH"
                ) {
                  const body = await request.json();
                  const response = await auth.updateMemberRole(
                    orgId,
                    memberId,
                    body,
                  );
                  return NextResponse.json(response);
                } else if (request.method === "DELETE") {
                  const response = await auth.deleteMember(orgId, memberId);
                  return NextResponse.json(response);
                }
              } else {
                if (request.method === "GET") {
                  const response = await auth.getMembers(orgId);
                  return NextResponse.json(response);
                }
              }
            } else {
              if (request.method === "GET") {
                const response = await auth.getOrganization(orgId);
                return NextResponse.json(response);
              } else if (request.method === "PUT") {
                const body = await request.json();
                const response = await auth.updateOrganization(orgId, body);
                return NextResponse.json(response);
              } else if (request.method === "DELETE") {
                const response = await auth.deleteOrganization(orgId);
                return NextResponse.json(response);
              }
            }
          } else if (
            pathSegments.includes("sessions") &&
            pathSegments.length > 2
          ) {
            const sessionId =
              pathSegments[pathSegments.indexOf("sessions") + 1];
            if (request.method === "DELETE") {
              const response = await auth.deleteSession(sessionId);
              return NextResponse.json(response);
            }
          }
          return NextResponse.json(
            { error: "Invalid action or route" },
            { status: 400 },
          );
      }
      return NextResponse.json(
        { error: "Method not allowed" },
        { status: 405 },
      );
    } catch (error) {
      console.error("Error occurred:", error);
      return NextResponse.json(
        {
          error:
            error instanceof Error ? error.message : "Internal server error",
        },
        { status: 500 },
      );
    }
  };
  return {
    GET: handler,
    POST: handler,
    PUT: handler,
    DELETE: handler,
    PATCH: handler,
  };
}

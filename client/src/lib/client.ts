// src/lib/client.ts (or wherever you keep the wrapper)
// Fully updated Auth wrapper
// - Fixed TS2339 by always using new Headers()
// - Full server action compatibility: optional cookie forwarding for session support in "use server"
// - Temporary accessToken storage in server instances after refresh (works for single-action calls)
// - Added async validateSession() for accurate auth check in both client & server
// - All methods from your actions are now implemented
// - Easy await Auth.create() – now accepts optional { cookieHeader } for server actions

import Client, {
  Local,
  Environment,
  PreviewEnv,
  BaseURL,
  dto,
} from "@/generated/client";

interface ServerOptions {
  cookieHeader?: string;
}

export class Auth {
  private client: Client;
  private accessToken: string | null = null;
  private expiresAt: number | null = null;
  private refreshPromise: Promise<void> | null = null;
  private serverCookieHeader: string | null = null;

  public static async create(
    environment: "local" | "prod" | string = "local",
    prNumber?: number | string,
    serverOptions?: ServerOptions,
  ): Promise<Auth> {
    const instance = new Auth(environment, prNumber, serverOptions);

    // Optional initial validation in browser only
    if (typeof window !== "undefined" && instance.hasToken) {
      try {
        await instance.me();
      } catch {
        instance.clearStoredToken();
      }
    }

    return instance;
  }

  private constructor(
    environment: "local" | "prod" | string = "local",
    prNumber?: number | string,
    serverOptions?: ServerOptions,
  ) {
    let baseURL: BaseURL;

    if (environment === "local") {
      baseURL = Local;
    } else if (typeof prNumber !== "undefined") {
      baseURL = PreviewEnv(prNumber);
    } else if (environment === "prod") {
      baseURL = Environment("prod");
    } else {
      baseURL = Environment(environment);
    }

    this.serverCookieHeader = serverOptions?.cookieHeader ?? null;

    this.client = new Client(baseURL, {
      fetcher: this.authenticatedFetch.bind(this),
      requestInit: {
        credentials: "include" as const, // Browser: send cookies automatically
      },
    });

    this.loadStoredToken();
  }

  // ========================================================================
  // Token management (browser only)
  // ========================================================================

  private get hasToken(): boolean {
    return this.accessToken !== null;
  }

  private loadStoredToken(): void {
    if (typeof localStorage === "undefined") return;

    const token = localStorage.getItem("clockee_access_token");
    const expiresStr = localStorage.getItem("clockee_expires_at");

    if (token && expiresStr) {
      const expires = Number(expiresStr);
      if (Date.now() < expires * 1000 - 60_000) {
        this.accessToken = token;
        this.expiresAt = expires;
      } else {
        this.clearStoredToken();
      }
    }
  }

  private saveToken(token: string, expiresAt: number): void {
    this.accessToken = token;
    this.expiresAt = expiresAt;

    if (typeof localStorage !== "undefined") {
      localStorage.setItem("clockee_access_token", token);
      localStorage.setItem("clockee_expires_at", expiresAt.toString());
    }
  }

  private clearStoredToken(): void {
    this.accessToken = null;
    this.expiresAt = null;

    if (typeof localStorage !== "undefined") {
      localStorage.removeItem("clockee_access_token");
      localStorage.removeItem("clockee_expires_at");
    }
  }

  // ========================================================================
  // Session validation (works in both client & server)
  // ========================================================================

  public async validateSession(): Promise<boolean> {
    try {
      await this.me();
      return true;
    } catch {
      return false;
    }
  }

  // ========================================================================
  // Authentication helpers
  // ========================================================================

  public async signIn(params: dto.SignInRequest): Promise<dto.SignInResponse> {
    const resp = await this.client.authentication.SignIn(params);
    this.saveToken(resp.access_token, resp.expires_at);
    return resp;
  }

  public async signUp(params: dto.SignUpRequest): Promise<dto.SignUpResponse> {
    return await this.client.authentication.SignUp(params);
  }

  public async signOut(): Promise<void> {
    if (this.accessToken) {
      try {
        await this.client.authentication.SignOut({
          access_token: this.accessToken,
        });
      } catch {
        // ignore
      }
    }
    this.clearStoredToken();
  }

  public async me(): Promise<dto.MeResponse> {
    return await this.client.authentication.Me();
  }

  public async verifyMagicLink(token: string) {
    const resp = await this.client.authentication.MagicLinkVerify({ token });
    this.saveToken(resp.access_token, resp.expires_at);
    return resp;
  }

  public async signInSocial(params: dto.SignInSocialRequest) {
    return await this.client.authentication.SignInSocial(params);
  }

  public async signInSocialCallback(
    provider: string,
    request: dto.SignInSocialCallbackRequest,
  ) {
    const resp = await this.client.authentication.SignInSocialCallback(
      provider,
      request,
    );
    this.saveToken(resp.access_token, resp.expires_at);
    return resp;
  }

  public async signInMagicLink(request: dto.SignInMagicLinkRequest) {
    return await this.client.authentication.SignInMagicLink(request);
  }

  // ========================================================================
  // Password / Security
  // ========================================================================

  public async changePassword(request: dto.ChangePasswordRequest) {
    return await this.client.authentication.ChangePassword(request);
  }

  public async forgetPassword(request: dto.ForgetPasswordRequest) {
    return await this.client.authentication.ForgetPassword(request);
  }

  public async resetPassword(request: dto.ResetPasswordRequest) {
    return await this.client.authentication.ResetPassword(request);
  }

  // ========================================================================
  // Email Verification
  // ========================================================================

  public async sendEmailVerification(
    request: dto.SendEmailVerificationRequest,
  ) {
    return await this.client.authentication.SendEmailVerification(request);
  }

  public async verifyEmail(request: dto.VerifyEmailRequest) {
    return await this.client.authentication.VerifyEmail(request);
  }

  // ========================================================================
  // Two-Factor
  // ========================================================================

  public async enableTwoFactor(request: dto.EnableTwoFactorRequest) {
    return await this.client.authentication.EnableTwoFactor(request);
  }

  public async disableTwoFactor() {
    return await this.client.authentication.DisableTwoFactor();
  }

  public async verifyTwoFactor(request: dto.VerifyTwoFactorRequest) {
    return await this.client.authentication.VerifyTwoFactor(request);
  }

  public async generateBackupCodes() {
    return await this.client.authentication.GenerateBackupCodes();
  }

  // ========================================================================
  // Sessions
  // ========================================================================

  public async getSessions() {
    return await this.client.authentication.GetSessions();
  }

  public async deleteSession(sessionId: string) {
    return await this.client.authentication.DeleteSession(sessionId);
  }

  // ========================================================================
  // Organizations, Members, Invitations (all wrapped)
  // ========================================================================

  public async createOrganization(request: dto.CreateOrganizationRequest) {
    return await this.client.authentication.CreateOrganization(request);
  }

  public async getOrganizations() {
    return await this.client.authentication.GetOrganizations();
  }

  public async getOrganization(organizationId: string) {
    return await this.client.authentication.GetOrganization(organizationId);
  }

  public async updateOrganization(
    organizationId: string,
    request: dto.UpdateOrganizationRequest,
  ) {
    return await this.client.authentication.UpdateOrganization(
      organizationId,
      request,
    );
  }

  public async deleteOrganization(organizationId: string) {
    return await this.client.authentication.DeleteOrganization(organizationId);
  }

  public async switchOrganization(request: dto.SwitchOrganizationRequest) {
    return await this.client.authentication.SwitchOrganization(request);
  }

  public async getMembers(organizationId: string) {
    return await this.client.authentication.GetMembers(organizationId);
  }

  public async updateMemberRole(
    organizationId: string,
    memberId: string,
    request: dto.UpdateMemberRoleRequest,
  ) {
    return await this.client.authentication.UpdateMemberRole(
      organizationId,
      memberId,
      request,
    );
  }

  public async deleteMember(organizationId: string, memberId: string) {
    return await this.client.authentication.DeleteMember(
      organizationId,
      memberId,
    );
  }

  public async createInvitation(
    organizationId: string,
    request: dto.CreateInvitationRequest,
  ) {
    return await this.client.authentication.CreateInvitation(
      organizationId,
      request,
    );
  }

  public async getInvitations(organizationId: string) {
    return await this.client.authentication.GetInvitations(organizationId);
  }

  public async acceptInvitation(organizationId: string, invitationId: string) {
    return await this.client.authentication.AcceptInvitation(
      organizationId,
      invitationId,
    );
  }

  public async rejectInvitation(organizationId: string, invitationId: string) {
    return await this.client.authentication.RejectInvitation(
      organizationId,
      invitationId,
    );
  }

  public async cancelInvitation(organizationId: string, invitationId: string) {
    return await this.client.authentication.CancelInvitation(
      organizationId,
      invitationId,
    );
  }

  // ========================================================================
  // Internal fetch with full auth support
  // ========================================================================

  private async authenticatedFetch(
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> {
    const headers = new Headers(init?.headers ?? {});

    if (this.accessToken) {
      headers.set("Authorization", `Bearer ${this.accessToken}`);
    }

    if (this.serverCookieHeader) {
      headers.set("Cookie", this.serverCookieHeader);
    }

    let response = await fetch(input, { ...init, headers });

    if (response.status === 401) {
      try {
        await this.performRefresh();
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${this.accessToken}`);
        }
        response = await fetch(input, { ...init, headers });
      } catch {
        this.clearStoredToken();
      }
    }

    return response;
  }

  private async performRefresh(): Promise<void> {
    if (this.refreshPromise) return this.refreshPromise;

    this.refreshPromise = (async () => {
      try {
        const resp = await this.client.authentication.RefreshToken({});
        this.saveToken(resp.access_token, resp.expires_at);
      } catch {
        this.clearStoredToken();
        throw new Error("Token refresh failed");
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  // ========================================================================
  // Raw access
  // ========================================================================

  public get rawClient(): Client {
    return this.client;
  }

  public get agents() {
    return this.client.agents;
  }
  public get authentication() {
    return this.client.authentication;
  }
  public get integrations() {
    return this.client.integrations;
  }
  public get invoicing() {
    return this.client.invoicing;
  }
  public get messaging() {
    return this.client.messaging;
  }
  public get notifications() {
    return this.client.notifications;
  }
  public get payments() {
    return this.client.payments;
  }
  public get reviews() {
    return this.client.reviews;
  }
  public get scheduling() {
    return this.client.scheduling;
  }
  public get subscriptions() {
    return this.client.subscriptions;
  }
  public get usage() {
    return this.client.usage;
  }
}

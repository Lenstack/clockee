import Client, { Local, dto } from "@/generated/client";

type AuthState = {
  accessToken?: string;
  expiresAt?: number;
};

export class Auth {
  private client: Client;
  private accessToken?: string;
  private expiresAt?: number;

  private constructor(client: Client, state?: AuthState) {
    this.client = client;
    this.accessToken = state?.accessToken;
    this.expiresAt = state?.expiresAt;
  }

  /* ============================================================================
   * Factory
   * ========================================================================== */

  static async create(state?: AuthState): Promise<Auth> {
    const client = new Client(Local, {
      auth: state?.accessToken,
    });

    return new Auth(client, state);
  }

  /* ============================================================================
   * Internal helpers
   * ========================================================================== */

  async isAuthenticated(): Promise<boolean> {
    if (!this.accessToken || !this.expiresAt) return false;
    return Date.now() / 1000 < this.expiresAt;
  }

  private async ensureAuthenticated(): Promise<void> {
    if (await this.isAuthenticated()) return;

    const response = await this.client.authentication.RefreshToken({});

    this.hydrateFromAuthResponse(response);
  }

  private hydrateFromAuthResponse(response: {
    access_token: string;
    expires_at: number;
  }) {
    this.accessToken = response.access_token;
    this.expiresAt = response.expires_at;

    this.client = new Client(Local, {
      auth: this.accessToken,
    });
  }

  /* ============================================================================
   * Authentication
   * ========================================================================== */

  async signIn(request: dto.SignInRequest) {
    const response = await this.client.authentication.SignIn(request);

    this.hydrateFromAuthResponse(response);
    return response;
  }

  async signUp(request: dto.SignUpRequest) {
    return this.client.authentication.SignUp(request);
  }

  async signOut() {
    await this.ensureAuthenticated();

    await this.client.authentication.SignOut({
      access_token: this.accessToken || "",
    });

    this.accessToken = undefined;
    this.expiresAt = undefined;
    this.client = new Client(Local, {});
  }

  async verifyMagicLink(token: string) {
    const response = await this.client.authentication.MagicLinkVerify({
      token,
    });

    this.hydrateFromAuthResponse(response);
    return response;
  }

  async signInMagicLink(request: dto.SignInMagicLinkRequest) {
    return this.client.authentication.SignInMagicLink(request);
  }

  async signInSocial(request: dto.SignInSocialRequest) {
    return this.client.authentication.SignInSocial(request);
  }

  async signInSocialCallback(
    provider: string,
    request: dto.SignInSocialCallbackRequest,
  ) {
    const response = await this.client.authentication.SignInSocialCallback(
      provider,
      request,
    );

    this.hydrateFromAuthResponse(response);
    return response;
  }

  /* ============================================================================
   * Password / Security
   * ========================================================================== */

  async changePassword(request: dto.ChangePasswordRequest) {
    return this.client.authentication.ChangePassword(request);
  }

  async forgetPassword(request: dto.ForgetPasswordRequest) {
    return this.client.authentication.ForgetPassword(request);
  }

  async resetPassword(request: dto.ResetPasswordRequest) {
    return this.client.authentication.ResetPassword(request);
  }

  /* ============================================================================
   * Email Verification
   * ========================================================================== */

  async sendEmailVerification(request: dto.SendEmailVerificationRequest) {
    return this.client.authentication.SendEmailVerification(request);
  }

  async verifyEmail(request: dto.VerifyEmailRequest) {
    return this.client.authentication.VerifyEmail(request);
  }

  /* ============================================================================
   * Two-Factor Authentication
   * ========================================================================== */

  async enableTwoFactor(request: dto.EnableTwoFactorRequest) {
    return this.client.authentication.EnableTwoFactor(request);
  }

  async disableTwoFactor() {
    return this.client.authentication.DisableTwoFactor();
  }

  async verifyTwoFactor(request: dto.VerifyTwoFactorRequest) {
    return this.client.authentication.VerifyTwoFactor(request);
  }

  async generateBackupCodes() {
    return this.client.authentication.GenerateBackupCodes();
  }

  /* ============================================================================
   * Sessions
   * ========================================================================== */

  async getSessions() {
    await this.ensureAuthenticated();
    return this.client.authentication.GetSessions();
  }

  async deleteSession(sessionId: string) {
    await this.ensureAuthenticated();
    return this.client.authentication.DeleteSession(sessionId);
  }

  /* ============================================================================
   * Organizations
   * ========================================================================== */

  async createOrganization(request: dto.CreateOrganizationRequest) {
    await this.ensureAuthenticated();
    return this.client.authentication.CreateOrganization(request);
  }

  async getOrganizations() {
    await this.ensureAuthenticated();
    return this.client.authentication.GetOrganizations();
  }

  async getOrganization(organizationId: string) {
    await this.ensureAuthenticated();
    return this.client.authentication.GetOrganization(organizationId);
  }

  async updateOrganization(
    organizationId: string,
    request: dto.UpdateOrganizationRequest,
  ) {
    await this.ensureAuthenticated();
    return this.client.authentication.UpdateOrganization(
      organizationId,
      request,
    );
  }

  async deleteOrganization(organizationId: string) {
    await this.ensureAuthenticated();
    return this.client.authentication.DeleteOrganization(organizationId);
  }

  async switchOrganization(request: dto.SwitchOrganizationRequest) {
    await this.ensureAuthenticated();
    return this.client.authentication.SwitchOrganization(request);
  }

  /* ============================================================================
   * Members
   * ========================================================================== */

  async getMembers(organizationId: string) {
    await this.ensureAuthenticated();
    return this.client.authentication.GetMembers(organizationId);
  }

  async updateMemberRole(
    organizationId: string,
    memberId: string,
    request: dto.UpdateMemberRoleRequest,
  ) {
    await this.ensureAuthenticated();
    return this.client.authentication.UpdateMemberRole(
      organizationId,
      memberId,
      request,
    );
  }

  async deleteMember(organizationId: string, memberId: string) {
    await this.ensureAuthenticated();
    return this.client.authentication.DeleteMember(organizationId, memberId);
  }

  /* ============================================================================
   * Invitations
   * ========================================================================== */

  async createInvitation(
    organizationId: string,
    request: dto.CreateInvitationRequest,
  ) {
    await this.ensureAuthenticated();
    return this.client.authentication.CreateInvitation(organizationId, request);
  }

  async getInvitations(organizationId: string) {
    await this.ensureAuthenticated();
    return this.client.authentication.GetInvitations(organizationId);
  }

  async acceptInvitation(organizationId: string, invitationId: string) {
    await this.ensureAuthenticated();
    return this.client.authentication.AcceptInvitation(
      organizationId,
      invitationId,
    );
  }

  async rejectInvitation(organizationId: string, invitationId: string) {
    await this.ensureAuthenticated();
    return this.client.authentication.RejectInvitation(
      organizationId,
      invitationId,
    );
  }

  async cancelInvitation(organizationId: string, invitationId: string) {
    await this.ensureAuthenticated();
    return this.client.authentication.CancelInvitation(
      organizationId,
      invitationId,
    );
  }

  /* ============================================================================
   * User
   * ========================================================================== */

  async me() {
    await this.ensureAuthenticated();
    return this.client.authentication.Me();
  }
}

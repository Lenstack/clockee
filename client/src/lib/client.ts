import Client, { Local, dto } from "@/generated/client";

export class Auth {
  private client: Client;

  private constructor(client: Client) {
    this.client = client;
  }

  /* ============================================================================
   * Factory
   * ========================================================================== */

  static async create(): Promise<Auth> {
    const client = new Client(Local, {});
    return new Auth(client);
  }

  /* ============================================================================
   * Authentication
   * ========================================================================== */

  signIn(request: dto.SignInRequest) {
    return this.client.authentication.SignIn(request);
  }

  signUp(request: dto.SignUpRequest) {
    return this.client.authentication.SignUp(request);
  }

  signOut(request: dto.SignOutRequest) {
    return this.client.authentication.SignOut(request);
  }

  verifyMagicLink(token: string) {
    return this.client.authentication.MagicLinkVerify({ token });
  }

  signInSocial(request: dto.SignInSocialRequest) {
    return this.client.authentication.SignInSocial(request);
  }

  signInSocialCallback(
    provider: string,
    request: dto.SignInSocialCallbackRequest,
  ) {
    return this.client.authentication.SignInSocialCallback(provider, request);
  }

  signInMagicLink(request: dto.SignInMagicLinkRequest) {
    return this.client.authentication.SignInMagicLink(request);
  }

  isAuthenticated(): boolean {
    return true;
  }

  /* ============================================================================
   * Password / Security
   * ========================================================================== */

  changePassword(request: dto.ChangePasswordRequest) {
    return this.client.authentication.ChangePassword(request);
  }

  forgetPassword(request: dto.ForgetPasswordRequest) {
    return this.client.authentication.ForgetPassword(request);
  }

  resetPassword(request: dto.ResetPasswordRequest) {
    return this.client.authentication.ResetPassword(request);
  }

  /* ============================================================================
   * Email Verification
   * ========================================================================== */

  sendEmailVerification(request: dto.SendEmailVerificationRequest) {
    return this.client.authentication.SendEmailVerification(request);
  }

  verifyEmail(request: dto.VerifyEmailRequest) {
    return this.client.authentication.VerifyEmail(request);
  }

  /* ============================================================================
   * Two-Factor Authentication
   * ========================================================================== */

  enableTwoFactor(request: dto.EnableTwoFactorRequest) {
    return this.client.authentication.EnableTwoFactor(request);
  }

  disableTwoFactor() {
    return this.client.authentication.DisableTwoFactor();
  }

  verifyTwoFactor(request: dto.VerifyTwoFactorRequest) {
    return this.client.authentication.VerifyTwoFactor(request);
  }

  generateBackupCodes() {
    return this.client.authentication.GenerateBackupCodes();
  }

  /* ============================================================================
   * Sessions
   * ========================================================================== */

  getSessions() {
    return this.client.authentication.GetSessions();
  }

  deleteSession(sessionId: string) {
    return this.client.authentication.DeleteSession(sessionId);
  }

  /* ============================================================================
   * Organizations
   * ========================================================================== */

  createOrganization(request: dto.CreateOrganizationRequest) {
    return this.client.authentication.CreateOrganization(request);
  }

  getOrganizations() {
    return this.client.authentication.GetOrganizations();
  }

  getOrganization(organizationId: string) {
    return this.client.authentication.GetOrganization(organizationId);
  }

  updateOrganization(
    organizationId: string,
    request: dto.UpdateOrganizationRequest,
  ) {
    return this.client.authentication.UpdateOrganization(
      organizationId,
      request,
    );
  }

  deleteOrganization(organizationId: string) {
    return this.client.authentication.DeleteOrganization(organizationId);
  }

  switchOrganization(request: dto.SwitchOrganizationRequest) {
    return this.client.authentication.SwitchOrganization(request);
  }

  /* ============================================================================
   * Members
   * ========================================================================== */

  getMembers(organizationId: string) {
    return this.client.authentication.GetMembers(organizationId);
  }

  updateMemberRole(
    organizationId: string,
    memberId: string,
    request: dto.UpdateMemberRoleRequest,
  ) {
    return this.client.authentication.UpdateMemberRole(
      organizationId,
      memberId,
      request,
    );
  }

  deleteMember(organizationId: string, memberId: string) {
    return this.client.authentication.DeleteMember(organizationId, memberId);
  }

  /* ============================================================================
   * Invitations
   * ========================================================================== */

  createInvitation(
    organizationId: string,
    request: dto.CreateInvitationRequest,
  ) {
    return this.client.authentication.CreateInvitation(organizationId, request);
  }

  getInvitations(organizationId: string) {
    return this.client.authentication.GetInvitations(organizationId);
  }

  acceptInvitation(organizationId: string, invitationId: string) {
    return this.client.authentication.AcceptInvitation(
      organizationId,
      invitationId,
    );
  }

  rejectInvitation(organizationId: string, invitationId: string) {
    return this.client.authentication.RejectInvitation(
      organizationId,
      invitationId,
    );
  }

  cancelInvitation(organizationId: string, invitationId: string) {
    return this.client.authentication.CancelInvitation(
      organizationId,
      invitationId,
    );
  }

  /* ============================================================================
   * User
   * ========================================================================== */

  me() {
    return this.client.authentication.Me();
  }
}

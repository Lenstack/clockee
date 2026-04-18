/**
 * Members Service
 * API wrappers for organization members and invitations
 * Uses the generated Encore TypeScript client and ensures endpoints are authenticated
 */

import { createServerApi } from "@/lib/api";
import type { dto } from "@/generated/client";

// Get members of an organization with pagination
export async function getMembers(
  organizationId: string,
  request: dto.GetMembersRequest,
): Promise<dto.GetMembersResponse> {
  const api = await createServerApi();
  return await api.organizations.GetMembers(organizationId, request);
}

// Update a member's role within an organization
export async function updateMemberRole(
  organizationId: string,
  memberId: string,
  request: dto.UpdateMemberRoleRequest,
): Promise<void> {
  const api = await createServerApi();
  await api.organizations.UpdateMember(organizationId, memberId, request);
}

// Remove a member from an organization
export async function removeMember(
  organizationId: string,
  memberId: string,
): Promise<void> {
  const api = await createServerApi();
  await api.organizations.RemoveMember(organizationId, memberId);
}

// Create an invitation for a new member
export async function createInvitation(
  organizationId: string,
  email: string,
  role: string,
): Promise<dto.CreateInvitationResponse> {
  const api = await createServerApi();
  return await api.organizations.CreateInvitation(organizationId, {
    email,
    role,
  });
}

// Get invitations for an organization with pagination
export async function getInvitations(
  organizationId: string,
  page: number,
  limit: number,
): Promise<dto.GetInvitationsResponse> {
  const api = await createServerApi();
  return await api.organizations.GetInvitations(organizationId, {
    page,
    limit,
  });
}

// Accept an invitation
export async function acceptInvitation(
  organizationId: string,
  inviteId: string,
  request: dto.AcceptInvitationRequest,
): Promise<void> {
  const api = await createServerApi();
  await api.organizations.AcceptInvitation(organizationId, inviteId, request);
}

// Decline an invitation
export async function declineInvitation(
  organizationId: string,
  inviteId: string,
  request: dto.DeclineInvitationRequest,
): Promise<void> {
  const api = await createServerApi();
  await api.organizations.DeclineInvitation(organizationId, inviteId, request);
}

// Cancel a pending invitation
export async function cancelInvitation(
  organizationId: string,
  inviteId: string,
): Promise<void> {
  const api = await createServerApi();
  await api.organizations.CancelInvitation(organizationId, inviteId);
}

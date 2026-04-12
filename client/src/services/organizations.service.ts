/**
 * Organizations Service
 *
 * Real implementation using Encore-generated TypeScript client.
 */

import { createServerApi } from "@/lib/api";
import type { dto } from "@/generated/client";

export async function getOrganizations(
  request: dto.GetOrganizationsRequest,
): Promise<dto.GetOrganizationsResponse> {
  const api = await createServerApi("private");
  return await api.organizations.GetOrganizations(request);
}

export async function getOrganization(
  id: string,
): Promise<dto.GetOrganizationResponse> {
  const api = await createServerApi("private");
  return await api.organizations.GetOrganization(id);
}

export async function createOrganization(
  request: dto.CreateOrganizationRequest,
): Promise<dto.CreateOrganizationResponse> {
  const api = await createServerApi("private");
  return await api.organizations.CreateOrganization(request);
}

export async function updateOrganization(
  id: string,
  request: dto.UpdateOrganizationRequest,
): Promise<dto.UpdateOrganizationResponse> {
  const api = await createServerApi("private");
  return await api.organizations.UpdateOrganization(id, request);
}

export async function deleteOrganization(id: string): Promise<void> {
  const api = await createServerApi("private");
  await api.organizations.DeleteOrganization(id);
}

export async function switchOrganization(id: string): Promise<void> {
  const api = await createServerApi("private");
  await api.organizations.SwitchOrganization(id);
}

export async function getMembers(
  organizationId: string,
  request: dto.GetMembersRequest,
): Promise<dto.GetMembersResponse> {
  const api = await createServerApi("private");
  return await api.organizations.GetMembers(organizationId, request);
}

export async function getInvitations(
  organizationId: string,
  request: dto.GetInvitationsRequest,
): Promise<dto.GetInvitationsResponse> {
  const api = await createServerApi("private");
  return await api.organizations.GetInvitations(organizationId, request);
}

export async function createInvitation(
  organizationId: string,
  request: dto.CreateInvitationRequest,
): Promise<dto.CreateInvitationResponse> {
  const api = await createServerApi("private");
  return await api.organizations.CreateInvitation(organizationId, request);
}

export async function cancelInvitation(
  organizationId: string,
  invitationId: string,
): Promise<void> {
  const api = await createServerApi("private");
  await api.organizations.CancelInvitation(organizationId, invitationId);
}

export async function acceptInvitation(
  organizationId: string,
  inviteId: string,
  request: dto.AcceptInvitationRequest,
): Promise<void> {
  const api = await createServerApi("private");
  await api.organizations.AcceptInvitation(organizationId, inviteId, request);
}

export async function declineInvitation(
  organizationId: string,
  inviteId: string,
  request: dto.DeclineInvitationRequest,
): Promise<void> {
  const api = await createServerApi("private");
  await api.organizations.DeclineInvitation(organizationId, inviteId, request);
}

export async function removeMember(
  organizationId: string,
  memberId: string,
): Promise<void> {
  const api = await createServerApi("private");
  await api.organizations.RemoveMember(organizationId, memberId);
}

export async function updateMember(
  organizationId: string,
  memberId: string,
  request: dto.UpdateMemberRoleRequest,
): Promise<void> {
  const api = await createServerApi("private");
  await api.organizations.UpdateMember(organizationId, memberId, request);
}

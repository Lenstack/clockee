/**
 * Members Service
 *
 * Real implementation using Encore-generated TypeScript client (organizations namespace).
 * Provides team member CRUD operations.
 */

import { createServerApi } from "@/lib/encore-client";
import type { dto } from "@/generated/client";

export interface Member {
  id: string;
  userId?: string;
  name?: string;
  email?: string;
  role: string;
  avatarUrl?: string;
  status?: "active" | "inactive";
  joinedAt?: string;
}

export interface CreateMemberRequest {
  email: string;
  role: string;
}

export interface UpdateMemberRequest {
  role?: string;
  status?: "active" | "inactive";
}

/**
 * Get organization members
 */
export async function getMembers(
  organizationId: string,
  page: number = 1,
  limit: number = 20,
): Promise<{ members: Member[]; totalCount: number }> {
  const api = await createServerApi("private");
  const request: dto.GetMembersRequest = {};
  const response = await api.organizations.GetMembers(organizationId, request);

  return {
    members: response.members.map((member) => ({
      id: member.id,
      userId: member.user_id,
      name: member.name,
      email: member.email,
      role: member.role,
      avatarUrl: member.avatar_url,
      joinedAt: member.joined_at,
      status: "active",
    })),
    totalCount: response.members.length,
  };
}

/**
 * Get member by ID
 */
export async function getMember(
  organizationId: string,
  memberId: string,
): Promise<Member | null> {
  try {
    // Get all members and find the specific one
    const { members } = await getMembers(organizationId);
    return members.find((m) => m.id === memberId) || null;
  } catch (error) {
    console.error("Failed to get member:", error);
    return null;
  }
}

/**
 * Invite member to organization
 */
export async function inviteMember(
  organizationId: string,
  data: CreateMemberRequest,
): Promise<{ success: boolean; invitationId?: string }> {
  try {
    const api = await createServerApi("private");
    const request: dto.CreateInvitationRequest = {
      email: data.email,
      role: data.role,
    };
    const response = await api.organizations.CreateInvitation(
      organizationId,
      request,
    );

    return {
      success: true,
      invitationId: response.invitation.id,
    };
  } catch (error) {
    console.error("Failed to invite member:", error);
    return { success: false };
  }
}

/**
 * Update member role
 */
export async function updateMemberRole(
  organizationId: string,
  memberId: string,
  role: string,
): Promise<{ success: boolean }> {
  try {
    const api = await createServerApi("private");
    const request: dto.UpdateMemberRoleRequest = { role };
    await api.organizations.UpdateMember(organizationId, memberId, request);
    return { success: true };
  } catch (error) {
    console.error("Failed to update member role:", error);
    return { success: false };
  }
}

/**
 * Remove member from organization
 */
export async function removeMember(
  organizationId: string,
  memberId: string,
): Promise<{ success: boolean }> {
  try {
    const api = await createServerApi("private");
    await api.organizations.RemoveMember(organizationId, memberId);
    return { success: true };
  } catch (error) {
    console.error("Failed to remove member:", error);
    return { success: false };
  }
}

/**
 * Get invitations
 */
export async function getInvitations(
  organizationId: string,
): Promise<
  Array<{
    id: string;
    email: string;
    role: string;
    status: string;
    createdAt: string;
  }>
> {
  const api = await createServerApi("private");
  const request: dto.GetInvitationsRequest = {};
  const response = await api.organizations.GetInvitations(
    organizationId,
    request,
  );

  return response.invitations.map((inv) => ({
    id: inv.id,
    email: inv.email,
    role: inv.role,
    status: inv.status || "pending",
    createdAt: inv.created_at,
  }));
}

/**
 * Cancel invitation
 */
export async function cancelInvitation(
  organizationId: string,
  invitationId: string,
): Promise<{ success: boolean }> {
  try {
    const api = await createServerApi("private");
    await api.organizations.CancelInvitation(organizationId, invitationId);
    return { success: true };
  } catch (error) {
    console.error("Failed to cancel invitation:", error);
    return { success: false };
  }
}

/**
 * Accept invitation
 */
export async function acceptInvitation(
  organizationId: string,
  invitationId: string,
): Promise<{ success: boolean }> {
  try {
    const api = await createServerApi("private");
    const request: dto.AcceptInvitationRequest = {};
    await api.organizations.AcceptInvitation(
      organizationId,
      invitationId,
      request,
    );
    return { success: true };
  } catch (error) {
    console.error("Failed to accept invitation:", error);
    return { success: false };
  }
}

/**
 * Decline invitation
 */
export async function declineInvitation(
  organizationId: string,
  invitationId: string,
): Promise<{ success: boolean }> {
  try {
    const api = await createServerApi("private");
    const request: dto.DeclineInvitationRequest = {};
    await api.organizations.DeclineInvitation(
      organizationId,
      invitationId,
      request,
    );
    return { success: true };
  } catch (error) {
    console.error("Failed to decline invitation:", error);
    return { success: false };
  }
}

/**
 * Members service singleton
 */
export const membersService = {
  getMembers,
  getMember,
  inviteMember,
  updateMemberRole,
  removeMember,
  getInvitations,
  cancelInvitation,
  acceptInvitation,
  declineInvitation,
};

export default membersService;

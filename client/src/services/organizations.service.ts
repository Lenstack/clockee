/**
 * Organizations Service - Real Implementation
 *
 * Using Encore-generated TypeScript client.
 * Organizations managed through organizations namespace.
 */

import { createServerApi } from "@/lib/encore-client";
import type { dto } from "@/generated/client";

export interface Organization {
  id: string;
  name: string;
  slug?: string;
  role?: string;
  avatarUrl?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Member {
  id: string;
  userId?: string;
  name?: string;
  email?: string;
  role: string;
  avatarUrl?: string;
  joinedAt?: string;
}

export interface Invitation {
  id: string;
  email: string;
  role: string;
  status: "pending" | "accepted" | "rejected";
  createdAt: string;
  expiresAt?: string;
}

export interface CreateOrganizationRequest {
  name: string;
  slug?: string;
}

export interface UpdateOrganizationRequest {
  name?: string;
  slug?: string;
  avatarUrl?: string;
}

export const organizationsService = {
  async getOrganizations(page = 1, limit = 20): Promise<Organization[]> {
    const api = await createServerApi("private");
    const request: dto.GetOrganizationsRequest = {
      page,
      limit,
    };
    const response = await api.organizations.GetOrganizations(request);
    return response.organizations.map((org) => ({
      id: org.id,
      name: org.name,
      slug: org.slug,
      role: org.role,
      avatarUrl: org.avatar_url,
      createdAt: org.created_at,
      updatedAt: org.updated_at,
    }));
  },

  async getOrganization(id: string): Promise<Organization> {
    const api = await createServerApi("private");
    const response = await api.organizations.GetOrganization(id);
    return {
      id: response.organization.id,
      name: response.organization.name,
      slug: response.organization.slug,
      avatarUrl: response.organization.avatar_url,
      createdAt: response.organization.created_at,
      updatedAt: response.organization.updated_at,
    };
  },

  async createOrganization(
    data: CreateOrganizationRequest,
  ): Promise<Organization> {
    const api = await createServerApi("private");
    const request: dto.CreateOrganizationRequest = {
      name: data.name,
      ...(data.slug && { slug: data.slug }),
    };
    const response = await api.organizations.CreateOrganization(request);
    return {
      id: response.organization.id,
      name: response.organization.name,
      slug: response.organization.slug,
      avatarUrl: response.organization.avatar_url,
    };
  },

  async updateOrganization(
    id: string,
    data: UpdateOrganizationRequest,
  ): Promise<Organization> {
    const api = await createServerApi("private");
    const request: dto.UpdateOrganizationRequest = {
      ...(data.name && { name: data.name }),
      ...(data.slug && { slug: data.slug }),
      ...(data.avatarUrl && { avatar_url: data.avatarUrl }),
    };
    const response = await api.organizations.UpdateOrganization(id, request);
    return {
      id: response.organization.id,
      name: response.organization.name,
      slug: response.organization.slug,
      role: response.organization.role,
      avatarUrl: response.organization.avatar_url,
    };
  },

  async deleteOrganization(id: string): Promise<void> {
    const api = await createServerApi("private");
    await api.organizations.DeleteOrganization(id);
  },

  async switchOrganization(id: string): Promise<void> {
    const api = await createServerApi("private");
    await api.organizations.SwitchOrganization(id);
  },

  async getMembers(organizationId: string): Promise<Member[]> {
    const api = await createServerApi("private");
    const request: dto.GetMembersRequest = {};
    const response = await api.organizations.GetMembers(
      organizationId,
      request,
    );
    return response.members.map((member) => ({
      id: member.id,
      userId: member.user_id,
      name: member.name,
      email: member.email,
      role: member.role,
      avatarUrl: member.avatar_url,
      joinedAt: member.joined_at,
    }));
  },

  async getInvitations(organizationId: string): Promise<Invitation[]> {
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
      status: (inv.status as "pending" | "accepted" | "rejected") || "pending",
      createdAt: inv.created_at,
      expiresAt: inv.expires_at,
    }));
  },

  async createInvitation(
    organizationId: string,
    email: string,
    role: string,
  ): Promise<Invitation> {
    const api = await createServerApi("private");
    const request: dto.CreateInvitationRequest = {
      email,
      role,
    };
    const response = await api.organizations.CreateInvitation(
      organizationId,
      request,
    );
    return {
      id: response.invitation.id,
      email: response.invitation.email,
      role: response.invitation.role,
      status:
        (response.invitation.status as "pending" | "accepted" | "rejected") ||
        "pending",
      createdAt: response.invitation.created_at,
      expiresAt: response.invitation.expires_at,
    };
  },

  async cancelInvitation(
    organizationId: string,
    invitationId: string,
  ): Promise<void> {
    const api = await createServerApi("private");
    await api.organizations.CancelInvitation(organizationId, invitationId);
  },

  async acceptInvitation(
    organizationId: string,
    inviteId: string,
  ): Promise<void> {
    const api = await createServerApi("private");
    const request: dto.AcceptInvitationRequest = {};
    await api.organizations.AcceptInvitation(organizationId, inviteId, request);
  },

  async declineInvitation(
    organizationId: string,
    inviteId: string,
  ): Promise<void> {
    const api = await createServerApi("private");
    const request: dto.DeclineInvitationRequest = {};
    await api.organizations.DeclineInvitation(
      organizationId,
      inviteId,
      request,
    );
  },

  async removeMember(organizationId: string, memberId: string): Promise<void> {
    const api = await createServerApi("private");
    await api.organizations.RemoveMember(organizationId, memberId);
  },

  async updateMemberRole(
    organizationId: string,
    memberId: string,
    role: string,
  ): Promise<void> {
    const api = await createServerApi("private");
    const request: dto.UpdateMemberRoleRequest = { role };
    await api.organizations.UpdateMember(organizationId, memberId, request);
  },
};

// Standalone function exports
export async function getOrganizations(
  page = 1,
  limit = 20,
): Promise<Organization[]> {
  return organizationsService.getOrganizations(page, limit);
}

export async function getOrganization(id: string): Promise<Organization> {
  return organizationsService.getOrganization(id);
}

export async function createOrganization(
  data: CreateOrganizationRequest,
): Promise<Organization> {
  return organizationsService.createOrganization(data);
}

export async function getMembers(organizationId: string): Promise<Member[]> {
  return organizationsService.getMembers(organizationId);
}

export default organizationsService;

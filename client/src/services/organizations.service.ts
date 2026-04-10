/**
 * Organizations Service - Real Implementation
 * 
 * Using Encore-generated TypeScript client.
 * Organizations managed through authentication service.
 */

import { createServerApi } from '@/lib/encore-client';

export interface Organization {
  id: string;
  name: string;
  slug: string;
  role: string;
  avatarUrl?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Member {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarUrl?: string;
  joinedAt?: string;
}

export interface Invitation {
  id: string;
  email: string;
  role: string;
  status: 'pending' | 'accepted' | 'rejected';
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

export interface CreateInvitationRequest {
  email: string;
  role: string;
}

export const organizationsService = {
  async getOrganizations(): Promise<Organization[]> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetOrganizations();
    return response.organizations.map(org => ({
      id: org.id,
      name: org.name,
      slug: org.slug,
      role: org.role,
      avatarUrl: org.avatar_url,
    }));
  },

  async getOrganization(id: string): Promise<Organization> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetOrganization(id);
    return {
      id: response.organization.id,
      name: response.organization.name,
      slug: response.organization.slug,
      role: response.organization.role,
      avatarUrl: response.organization.avatar_url,
    };
  },

  async createOrganization(data: CreateOrganizationRequest): Promise<Organization> {
    const api = await createServerApi('private');
    const response = await api.authentication.CreateOrganization(data);
    return {
      id: response.organization.id,
      name: response.organization.name,
      slug: response.organization.slug,
      role: 'owner',
      avatarUrl: response.organization.avatar_url,
    };
  },

  async updateOrganization(id: string, data: UpdateOrganizationRequest): Promise<Organization> {
    const api = await createServerApi('private');
    const response = await api.authentication.UpdateOrganization(id, data);
    return {
      id: response.organization.id,
      name: response.organization.name,
      slug: response.organization.slug,
      role: response.organization.role,
      avatarUrl: response.organization.avatar_url,
    };
  },

  async deleteOrganization(id: string): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.DeleteOrganization(id);
  },

  async switchOrganization(id: string): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.SwitchOrganization(id);
  },

  async getMembers(organizationId: string): Promise<Member[]> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetMembers(organizationId);
    return response.members.map(member => ({
      id: member.id,
      name: member.name,
      email: member.email,
      role: member.role,
      avatarUrl: member.avatar_url,
    }));
  },

  async getInvitations(organizationId: string): Promise<Invitation[]> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetInvitations(organizationId);
    return response.invitations.map(inv => ({
      id: inv.id,
      email: inv.email,
      role: inv.role,
      status: inv.status as 'pending' | 'accepted' | 'rejected',
      createdAt: inv.created_at,
      expiresAt: inv.expires_at,
    }));
  },

  async createInvitation(organizationId: string, data: CreateInvitationRequest): Promise<Invitation> {
    const api = await createServerApi('private');
    const response = await api.authentication.CreateInvitation(organizationId, data);
    return {
      id: response.invitation.id,
      email: response.invitation.email,
      role: response.invitation.role,
      status: response.invitation.status as 'pending' | 'accepted' | 'rejected',
      createdAt: response.invitation.created_at,
      expiresAt: response.invitation.expires_at,
    };
  },

  async cancelInvitation(organizationId: string, invitationId: string): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.CancelInvitation(organizationId, invitationId);
  },

  async acceptInvitation(organizationId: string, invitationId: string): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.AcceptInvitation(organizationId, invitationId);
  },

  async rejectInvitation(organizationId: string, invitationId: string): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.RejectInvitation(organizationId, invitationId);
  },

  async deleteMember(organizationId: string, memberId: string): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.DeleteMember(organizationId, memberId);
  },

  async updateMemberRole(organizationId: string, memberId: string, role: string): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.UpdateMemberRole(organizationId, memberId, { role });
  },
};

export default organizationsService;

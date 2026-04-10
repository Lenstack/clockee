/**
 * Members Hooks
 * 
 * Data fetching and mutations for organization members.
 * All queries are org-scoped to prevent cross-org data leaks.
 */

import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { createServerApi } from '@/lib/api-client';
import { useCurrentOrgId } from '@/contexts/current-org-context';
import { queryKeys } from '@/providers/query-provider';

/**
 * Get organization members
 */
export const useGetMembers = ({
  page,
  limit,
}: {
  page: number;
  limit: number;
}) => {
  const orgId = useCurrentOrgId();

  return useQuery({
    queryKey: queryKeys.members.list(orgId),
    queryFn: async () => {
      const api = await createServerApi('private');
      return api.authentication.GetMembers(orgId, {
        page,
        limit,
      });
    },
    enabled: !!orgId,
  });
};

/**
 * Get organization invitations
 */
export const useGetInvitations = () => {
  const orgId = useCurrentOrgId();

  return useQuery({
    queryKey: queryKeys.members.invitations(orgId),
    queryFn: async () => {
      const api = await createServerApi('private');
      // TODO: Implement GetInvitations endpoint when available
      return { invitations: [] };
    },
    enabled: !!orgId,
  });
};

/**
 * Invite member to organization
 */
export const useInviteMember = () => {
  const queryClient = useQueryClient();
  const orgId = useCurrentOrgId();

  return useMutation({
    mutationFn: async ({
      email,
      role,
    }: {
      email: string;
      role: 'viewer' | 'member' | 'admin';
    }) => {
      const api = await createServerApi('private');
      // TODO: Implement InviteMember endpoint when available
      return api.organizations.CreateOrganization({
        name: '',
        slug: '',
      });
    },

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.members.list(orgId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.members.invitations(orgId) });
    },
  });
};

/**
 * Update member role
 */
export const useUpdateMemberRole = (memberId: string) => {
  const queryClient = useQueryClient();
  const orgId = useCurrentOrgId();

  return useMutation({
    mutationFn: async (role: 'viewer' | 'member' | 'admin' | 'owner') => {
      const api = await createServerApi('private');
      // TODO: Implement UpdateMemberRole endpoint when available
      return { success: true };
    },

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.members.list(orgId) });
    },
  });
};

/**
 * Remove member from organization
 */
export const useRemoveMember = (memberId: string) => {
  const queryClient = useQueryClient();
  const orgId = useCurrentOrgId();

  return useMutation({
    mutationFn: async () => {
      const api = await createServerApi('private');
      // TODO: Implement RemoveMember endpoint when available
      return { success: true };
    },

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.members.list(orgId) });
    },
  });
};

/**
 * Cancel invitation
 */
export const useCancelInvitation = (invitationId: string) => {
  const queryClient = useQueryClient();
  const orgId = useCurrentOrgId();

  return useMutation({
    mutationFn: async () => {
      const api = await createServerApi('private');
      // TODO: Implement CancelInvitation endpoint when available
      return { success: true };
    },

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.members.invitations(orgId) });
    },
  });
};

/**
 * Resend invitation
 * TODO: Implement when backend ResendInvitation endpoint is ready
 */
export const useResendInvitation = (_organizationId: string) => {
  return {
    mutateAsync: async (_params: { invitationId: string }) => {
      // Stub - backend API not ready
      return { success: true };
    },
  };
};

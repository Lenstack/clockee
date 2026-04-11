/**
 * Organizations Hooks - Real Implementation
 *
 * TanStack Query hooks using organizations service.
 */

import {
  useMutation,
  useQuery,
  useQueryClient,
  useInfiniteQuery,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { organizationsService } from "@/services/organizations.service";
import { authStore } from "@/stores/auth.store";

/**
 * Infinite organizations list hook with pagination
 */
export function useInfiniteGetOrganizations(limit = 20) {
  return useInfiniteQuery({
    queryKey: ["organizations", "infinite", limit],
    queryFn: async ({ pageParam = 1 }) => {
      const page = pageParam as number;
      const orgs = await organizationsService.getOrganizations(page, limit);
      return {
        data: orgs,
        page,
        hasMore: orgs.length === limit,
      };
    },
    getNextPageParam: (lastPage) => {
      if (!lastPage.hasMore) return undefined;
      return lastPage.page + 1;
    },
    initialPageParam: 1,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}

export function useOrganizationsList() {
  return useQuery({
    queryKey: ["organizations", "list"],
    queryFn: () => organizationsService.getOrganizations(1, 100),
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });
}

export function useOrganization(id: string | null) {
  return useQuery({
    queryKey: ["organizations", id],
    queryFn: () => (id ? organizationsService.getOrganization(id) : null),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useCreateOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: organizationsService.createOrganization,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      const currentOrgs = authStore.getState().organizations;
      authStore.setOrganizations([...currentOrgs, data]);
      authStore.setCurrentOrg(data);
      toast.success("Organization created!", {
        description: `"${data.name}" has been created`,
      });
    },
    onError: (error: any) => {
      toast.error("Failed to create organization", {
        description: error.message,
      });
    },
  });
}

export function useUpdateOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...data }: any) =>
      organizationsService.updateOrganization(id, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["organizations", data.id] });
      queryClient.invalidateQueries({ queryKey: ["organizations", "list"] });
      const orgs = authStore.getState().organizations;
      authStore.setOrganizations(
        orgs.map((org) => (org.id === data.id ? data : org)),
      );
      if (authStore.getState().currentOrg?.id === data.id) {
        authStore.setCurrentOrg(data);
      }
      toast.success("Organization updated");
    },
    onError: (error: any) => {
      toast.error("Failed to update organization", {
        description: error.message,
      });
    },
  });
}

export function useDeleteOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: organizationsService.deleteOrganization,
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      const orgs = authStore
        .getState()
        .organizations.filter((org) => org.id !== id);
      authStore.setOrganizations(orgs);
      if (authStore.getState().currentOrg?.id === id) {
        authStore.setCurrentOrg(orgs[0] || null);
      }
      toast.success("Organization deleted");
    },
    onError: (error: any) => {
      toast.error("Failed to delete organization", {
        description: error.message,
      });
    },
  });
}

export function useSwitchOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: organizationsService.switchOrganization,
    onSuccess: (_, orgId) => {
      const orgs = authStore.getState().organizations;
      const org = orgs.find((o) => o.id === orgId);
      if (org) authStore.setCurrentOrg(org);
      queryClient.invalidateQueries();
      toast.success("Organization switched", {
        description: `Now viewing ${org?.name}`,
      });
    },
    onError: (error: any) => {
      toast.error("Failed to switch organization", {
        description: error.message,
      });
    },
  });
}

export function useOrganizationMembers(organizationId: string | null) {
  return useQuery({
    queryKey: ["organizations", organizationId, "members"],
    queryFn: () =>
      organizationId ? organizationsService.getMembers(organizationId) : [],
    enabled: !!organizationId,
    staleTime: 5 * 60 * 1000,
  });
}

export function useOrganizationInvitations(organizationId: string | null) {
  return useQuery({
    queryKey: ["organizations", organizationId, "invitations"],
    queryFn: () =>
      organizationId ? organizationsService.getInvitations(organizationId) : [],
    enabled: !!organizationId,
    staleTime: 5 * 60 * 1000,
  });
}

export function useInviteMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ organizationId, ...data }: any) =>
      organizationsService.createInvitation(organizationId, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", data.id, "invitations"],
      });
      toast.success("Invitation sent!", {
        description: `Invitation sent to ${data.email}`,
      });
    },
    onError: (error: any) => {
      toast.error("Failed to send invitation", { description: error.message });
    },
  });
}

export function useCancelInvitation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orgId, invitationId }: any) =>
      organizationsService.cancelInvitation(orgId, invitationId),
    onSuccess: (_, { orgId }) => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", orgId, "invitations"],
      });
      toast.success("Invitation canceled");
    },
    onError: (error: any) => {
      toast.error("Failed to cancel invitation", {
        description: error.message,
      });
    },
  });
}

export function useDeleteMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orgId, memberId }: any) =>
      organizationsService.deleteMember(orgId, memberId),
    onSuccess: (_, { orgId }) => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", orgId, "members"],
      });
      toast.success("Member removed");
    },
    onError: (error: any) => {
      toast.error("Failed to remove member", { description: error.message });
    },
  });
}

export function useUpdateMemberRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ organizationId, memberId, role }: any) =>
      organizationsService.updateMemberRole(organizationId, memberId, role),
    onSuccess: (_, { organizationId }) => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "members"],
      });
      toast.success("Member role updated");
    },
    onError: (error: any) => {
      toast.error("Failed to update member role", {
        description: error.message,
      });
    },
  });
}

export default {
  useOrganizationsList,
  useOrganization,
  useCreateOrganization,
  useUpdateOrganization,
  useDeleteOrganization,
  useSwitchOrganization,
  useOrganizationMembers,
  useOrganizationInvitations,
  useInviteMember,
  useCancelInvitation,
  useDeleteMember,
  useUpdateMemberRole,
  useInfiniteGetOrganizations,
};

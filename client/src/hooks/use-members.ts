/**
 * useMembers Hook
 *
 * TanStack Query implementation for members management
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

/**
 * Member role types
 */
export type MemberRole = "owner" | "admin" | "member" | "viewer";

/**
 * Member data structure
 */
export interface Member {
  id: string;
  userId: string;
  email: string;
  name: string;
  role: MemberRole;
  avatarUrl?: string | null;
  invitedAt?: string;
  joinedAt?: string;
  status: "active" | "pending" | "inactive";
}

/**
 * Members list response
 */
export interface MembersResponse {
  members: Member[];
  totalCount: number;
  hasMore: boolean;
}

/**
 * Hook return type for members
 */
export interface UseMembersReturn {
  /** List of members */
  members: Member[];
  /** Loading state */
  isLoading: boolean;
  /** Error state */
  error: Error | null;
  /** Invite member (mutation) */
  inviteMember: (email: string, role: MemberRole) => void;
  /** Update member role (mutation) */
  updateMemberRole: (memberId: string, role: MemberRole) => void;
  /** Remove member (mutation) */
  removeMember: (memberId: string) => void;
  /** Resend invitation (mutation) */
  resendInvitation: (invitationId: string) => void;
  /** Cancel invitation (mutation) */
  cancelInvitation: (invitationId: string) => void;
  /** Is inviting member */
  isInviting: boolean;
  /** Is updating member */
  isUpdating: boolean;
  /** Is removing member */
  isRemoving: boolean;
}

/**
 * Members hook
 *
 * @param organizationId - Organization ID to scope members
 * @param page - Page number
 * @param limit - Members per page
 * @returns Members state and CRUD actions
 */
export const useMembers = (
  organizationId?: string,
  page: number = 1,
  limit: number = 20,
): UseMembersReturn => {
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ["members", organizationId, page, limit],
    queryFn: async () => {
      // TODO: Replace with real API call
      return {
        members: [] as Member[],
        totalCount: 0,
        hasMore: false,
      };
    },
    enabled: !!organizationId,
    staleTime: 5 * 60 * 1000,
  });

  // Invite member mutation
  const inviteMutation = useMutation({
    mutationFn: async ({ email, role }: { email: string; role: MemberRole }) => {
      // TODO: Replace with real API call
      console.log(`[MOCK] Inviting ${email} as ${role}`);
      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["members"] });
      toast.success("Member invited successfully");
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Failed to invite member";
      toast.error("Failed to invite member", { description: message });
    },
  });

  // Update member role mutation
  const updateRoleMutation = useMutation({
    mutationFn: async ({ memberId, role }: { memberId: string; role: MemberRole }) => {
      // TODO: Replace with real API call
      console.log(`[MOCK] Updating ${memberId} role to ${role}`);
      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["members"] });
      toast.success("Member role updated");
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Failed to update member role";
      toast.error("Failed to update member role", { description: message });
    },
  });

  // Remove member mutation
  const removeMutation = useMutation({
    mutationFn: async (memberId: string) => {
      // TODO: Replace with real API call
      console.log(`[MOCK] Removing member ${memberId}`);
      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["members"] });
      toast.success("Member removed successfully");
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Failed to remove member";
      toast.error("Failed to remove member", { description: message });
    },
  });

  // Resend invitation mutation
  const resendMutation = useMutation({
    mutationFn: async (invitationId: string) => {
      // TODO: Replace with real API call
      console.log(`[MOCK] Resending invitation ${invitationId}`);
      return { success: true };
    },
    onSuccess: () => {
      toast.success("Invitation resent");
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Failed to resend invitation";
      toast.error("Failed to resend invitation", { description: message });
    },
  });

  // Cancel invitation mutation
  const cancelMutation = useMutation({
    mutationFn: async (invitationId: string) => {
      // TODO: Replace with real API call
      console.log(`[MOCK] Cancelling invitation ${invitationId}`);
      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["members"] });
      toast.success("Invitation cancelled");
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Failed to cancel invitation";
      toast.error("Failed to cancel invitation", { description: message });
    },
  });

  return {
    members: data?.members || [],
    isLoading,
    error: error as Error | null,
    inviteMember: inviteMutation.mutate,
    updateMemberRole: updateRoleMutation.mutate,
    removeMember: removeMutation.mutate,
    resendInvitation: resendMutation.mutate,
    cancelInvitation: cancelMutation.mutate,
    isInviting: inviteMutation.isPending,
    isUpdating: updateRoleMutation.isPending,
    isRemoving: removeMutation.isPending,
  };
};

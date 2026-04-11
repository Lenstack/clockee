/**
 * useInvitations Hook
 *
 * TanStack Query implementation for invitations management
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

/**
 * Invitation role types
 */
export type InvitationRole = "admin" | "member" | "viewer";

/**
 * Invitation data structure
 */
export interface Invitation {
  id: string;
  email: string;
  role: InvitationRole;
  inviterId: string;
  inviterName: string;
  organizationId: string;
  organizationName: string;
  status: "pending" | "accepted" | "declined" | "expired";
  createdAt: string;
  expiresAt: string;
}

/**
 * Invitations list response
 */
export interface InvitationsResponse {
  invitations: Invitation[];
  totalCount: number;
}

/**
 * Hook return type for invitations
 */
export interface UseInvitationsReturn {
  /** List of invitations */
  invitations: Invitation[];
  /** Loading state */
  isLoading: boolean;
  /** Error state */
  error: Error | null;
  /** Create invitation (mutation) */
  createInvitation: (email: string, role: InvitationRole) => void;
  /** Cancel invitation (mutation) */
  cancelInvitation: (invitationId: string) => void;
  /** Resend invitation (mutation) */
  resendInvitation: (invitationId: string) => void;
  /** Accept invitation (mutation) */
  acceptInvitation: (invitationId: string) => void;
  /** Decline invitation (mutation) */
  declineInvitation: (invitationId: string) => void;
  /** Is creating invitation */
  isCreating: boolean;
  /** Is cancelling invitation */
  isCancelling: boolean;
  /** Is accepting invitation */
  isAccepting: boolean;
  /** Is declining invitation */
  isDeclining: boolean;
}

/**
 * Invitations hook
 *
 * @param organizationId - Organization ID to scope invitations
 * @param page - Page number
 * @param limit - Invitations per page
 * @returns Invitations state and CRUD actions
 */
export const useInvitations = (
  organizationId?: string,
  page: number = 1,
  limit: number = 20,
): UseInvitationsReturn => {
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ["invitations", organizationId, page, limit],
    queryFn: async () => {
      // TODO: Replace with real API call
      return {
        invitations: [] as Invitation[],
        totalCount: 0,
      };
    },
    enabled: !!organizationId,
    staleTime: 5 * 60 * 1000,
  });

  // Create invitation mutation
  const createMutation = useMutation({
    mutationFn: async ({ email, role }: { email: string; role: InvitationRole }) => {
      // TODO: Replace with real API call
      console.log(`[MOCK] Creating invitation for ${email} as ${role}`);
      const newInvitation: Invitation = {
        id: `inv-${Date.now()}`,
        email,
        role,
        inviterId: "user-1",
        inviterName: "Current User",
        organizationId: organizationId || "",
        organizationName: "Current Org",
        status: "pending",
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 604800000).toISOString(),
      };
      return newInvitation;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invitations"] });
      toast.success("Invitation sent successfully");
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Failed to send invitation";
      toast.error("Failed to send invitation", { description: message });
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
      queryClient.invalidateQueries({ queryKey: ["invitations"] });
      toast.success("Invitation cancelled");
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Failed to cancel invitation";
      toast.error("Failed to cancel invitation", { description: message });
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

  // Accept invitation mutation
  const acceptMutation = useMutation({
    mutationFn: async (invitationId: string) => {
      // TODO: Replace with real API call
      console.log(`[MOCK] Accepting invitation ${invitationId}`);
      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invitations"] });
      toast.success("Invitation accepted");
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Failed to accept invitation";
      toast.error("Failed to accept invitation", { description: message });
    },
  });

  // Decline invitation mutation
  const declineMutation = useMutation({
    mutationFn: async (invitationId: string) => {
      // TODO: Replace with real API call
      console.log(`[MOCK] Declining invitation ${invitationId}`);
      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invitations"] });
      toast.success("Invitation declined");
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Failed to decline invitation";
      toast.error("Failed to decline invitation", { description: message });
    },
  });

  return {
    invitations: data?.invitations || [],
    isLoading,
    error: error as Error | null,
    createInvitation: createMutation.mutate,
    cancelInvitation: cancelMutation.mutate,
    resendInvitation: resendMutation.mutate,
    acceptInvitation: acceptMutation.mutate,
    declineInvitation: declineMutation.mutate,
    isCreating: createMutation.isPending,
    isCancelling: cancelMutation.isPending,
    isAccepting: acceptMutation.isPending,
    isDeclining: declineMutation.isPending,
  };
};

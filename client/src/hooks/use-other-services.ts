/**
 * Other Services Hooks - Real Implementation
 *
 * Customers, Reviews, Integrations, Messaging, Staff, Waitlist
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  customersService,
  reviewsService,
  integrationsService,
  messagingService,
  staffService,
  waitlistService,
} from "@/services/other-services.service";

// ============================================================================
// Customers Hooks
// ============================================================================

export function useCustomers(limit = 100) {
  return useQuery({
    queryKey: ["customers", "list", limit],
    queryFn: () => customersService.getCustomers(limit),
    staleTime: 5 * 60 * 1000,
  });
}

export function useCustomer(id: string | null) {
  return useQuery({
    queryKey: ["customers", id],
    queryFn: () => (id ? customersService.getCustomer(id) : null),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useCreateCustomer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: customersService.createCustomer,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      toast.success("Customer created successfully");
    },
    onError: (error: any) => {
      toast.error("Failed to create customer", { description: error.message });
    },
  });
}

export function useUpdateCustomer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...data }: any) =>
      customersService.updateCustomer(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["customers", id] });
      queryClient.invalidateQueries({ queryKey: ["customers", "list"] });
      toast.success("Customer updated");
    },
    onError: (error: any) => {
      toast.error("Failed to update customer", { description: error.message });
    },
  });
}

export function useDeleteCustomer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: customersService.deleteCustomer,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      toast.success("Customer deleted");
    },
    onError: (error: any) => {
      toast.error("Failed to delete customer", { description: error.message });
    },
  });
}

// ============================================================================
// Reviews Hooks
// ============================================================================

export function useReviews(limit = 50) {
  return useQuery({
    queryKey: ["reviews", "list", limit],
    queryFn: () => reviewsService.getReviews(limit),
    staleTime: 5 * 60 * 1000,
  });
}

export function useRespondToReview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      reviewId,
      response,
    }: {
      reviewId: string;
      response: string;
    }) => reviewsService.respondToReview(reviewId, response),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["reviews"] });
      toast.success("Response posted");
    },
    onError: (error: any) => {
      toast.error("Failed to post response", { description: error.message });
    },
  });
}

export function useHideReview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: reviewsService.hideReview,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["reviews"] });
      toast.success("Review hidden");
    },
    onError: (error: any) => {
      toast.error("Failed to hide review", { description: error.message });
    },
  });
}

export function usePublishReview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: reviewsService.publishReview,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["reviews"] });
      toast.success("Review published");
    },
    onError: (error: any) => {
      toast.error("Failed to publish review", { description: error.message });
    },
  });
}

// ============================================================================
// Integrations Hooks
// ============================================================================

export function useIntegrations() {
  return useQuery({
    queryKey: ["integrations"],
    queryFn: integrationsService.getIntegrations,
    staleTime: 10 * 60 * 1000,
  });
}

export function useConnectIntegration() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ provider, credentials }: any) =>
      integrationsService.connectIntegration(provider, credentials),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] });
      toast.success("Integration connected successfully");
    },
    onError: (error: any) => {
      toast.error("Failed to connect integration", {
        description: error.message,
      });
    },
  });
}

export function useDisconnectIntegration() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: integrationsService.disconnectIntegration,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] });
      toast.success("Integration disconnected");
    },
    onError: (error: any) => {
      toast.error("Failed to disconnect integration", {
        description: error.message,
      });
    },
  });
}

// ============================================================================
// Messaging Hooks
// ============================================================================

export function useSendMessage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: messagingService.sendMessage,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["messages"] });
      toast.success("Message sent");
    },
    onError: (error: any) => {
      toast.error("Failed to send message", { description: error.message });
    },
  });
}

export function useMessageHistory(recipient: string | null, limit = 50) {
  return useQuery({
    queryKey: ["messages", "history", recipient, limit],
    queryFn: () =>
      recipient ? messagingService.getMessageHistory(recipient, limit) : [],
    enabled: !!recipient,
    staleTime: 2 * 60 * 1000,
  });
}

// ============================================================================
// Staff Hooks
// ============================================================================

export function useStaff() {
  return useQuery({
    queryKey: ["staff"],
    queryFn: staffService.getStaff,
    staleTime: 5 * 60 * 1000,
  });
}

export function useCreateStaff() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: staffService.createStaff,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      toast.success("Staff member added");
    },
    onError: (error: any) => {
      toast.error("Failed to add staff member", { description: error.message });
    },
  });
}

export function useUpdateStaff() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...data }: any) => staffService.updateStaff(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      toast.success("Staff updated");
    },
    onError: (error: any) => {
      toast.error("Failed to update staff", { description: error.message });
    },
  });
}

export function useDeleteStaff() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: staffService.deleteStaff,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      toast.success("Staff member removed");
    },
    onError: (error: any) => {
      toast.error("Failed to remove staff member", {
        description: error.message,
      });
    },
  });
}

// ============================================================================
// Waitlist Hooks
// ============================================================================

export function useWaitlist(limit = 100) {
  return useQuery({
    queryKey: ["waitlist", "list", limit],
    queryFn: () => waitlistService.getWaitlist(limit),
    staleTime: 5 * 60 * 1000,
  });
}

export function useAddToWaitlist() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: waitlistService.addToWaitlist,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["waitlist"] });
      toast.success("Added to waitlist");
    },
    onError: (error: any) => {
      toast.error("Failed to add to waitlist", { description: error.message });
    },
  });
}

export function useUpdateWaitlistStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      waitlistService.updateWaitlistStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["waitlist"] });
      toast.success("Status updated");
    },
    onError: (error: any) => {
      toast.error("Failed to update status", { description: error.message });
    },
  });
}

export function useRemoveFromWaitlist() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: waitlistService.removeFromWaitlist,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["waitlist"] });
      toast.success("Removed from waitlist");
    },
    onError: (error: any) => {
      toast.error("Failed to remove from waitlist", {
        description: error.message,
      });
    },
  });
}

export default {
  // Customers
  useCustomers,
  useCustomer,
  useCreateCustomer,
  useUpdateCustomer,
  useDeleteCustomer,
  // Reviews
  useReviews,
  useRespondToReview,
  useHideReview,
  usePublishReview,
  // Integrations
  useIntegrations,
  useConnectIntegration,
  useDisconnectIntegration,
  // Messaging
  useSendMessage,
  useMessageHistory,
  // Staff
  useStaff,
  useCreateStaff,
  useUpdateStaff,
  useDeleteStaff,
  // Waitlist
  useWaitlist,
  useAddToWaitlist,
  useUpdateWaitlistStatus,
  useRemoveFromWaitlist,
};

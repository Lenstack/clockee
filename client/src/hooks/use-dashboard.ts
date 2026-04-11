/**
 * Dashboard Hooks - Real Implementation
 *
 * TanStack Query hooks for dashboard features.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  agentsService,
  conversationsService,
  schedulingService,
  dashboardStatsService,
} from "@/services/dashboard.service";

// ============================================================================
// Agents Hooks
// ============================================================================

export function useAgents() {
  return useQuery({
    queryKey: ["dashboard", "agents"],
    queryFn: agentsService.getAgents,
    staleTime: 5 * 60 * 1000,
  });
}

export function useCreateAgent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: agentsService.createAgent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dashboard", "agents"] });
      toast.success("Agent created successfully");
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error ? error.message : "An unexpected error occurred";
      toast.error("Failed to create agent", { description: message });
    },
  });
}

// ============================================================================
// Conversations Hooks
// ============================================================================

export function useConversations() {
  return useQuery({
    queryKey: ["dashboard", "conversations"],
    queryFn: conversationsService.getConversations,
    staleTime: 2 * 60 * 1000,
    refetchInterval: 30000, // Poll every 30 seconds
  });
}

export function useSendMessage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      conversationId,
      content,
    }: {
      conversationId: string;
      content: string;
    }) => conversationsService.sendMessage(conversationId, content),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["dashboard", "conversations"],
      });
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error ? error.message : "An unexpected error occurred";
      toast.error("Failed to send message", { description: message });
    },
  });
}

export function useMarkConversationAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (conversationId: string) =>
      conversationsService.markAsRead(conversationId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["dashboard", "conversations"],
      });
    },
  });
}

// ============================================================================
// Scheduling Hooks
// ============================================================================

export function useAvailableSlots(date: string, serviceId?: string) {
  return useQuery({
    queryKey: ["dashboard", "slots", date, serviceId],
    queryFn: () => schedulingService.getAvailableSlots(date, serviceId),
    staleTime: 5 * 60 * 1000,
    enabled: !!date,
  });
}

export function useCreateAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { slotId: string; serviceId: string; notes?: string }) =>
      schedulingService.createAppointment(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dashboard", "slots"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard", "stats"] });
      toast.success("Appointment scheduled successfully");
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error ? error.message : "An unexpected error occurred";
      toast.error("Failed to schedule appointment", { description: message });
    },
  });
}

export function useCancelAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => schedulingService.cancelAppointment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dashboard", "slots"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard", "stats"] });
      toast.success("Appointment cancelled");
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error ? error.message : "An unexpected error occurred";
      toast.error("Failed to cancel appointment", { description: message });
    },
  });
}

// ============================================================================
// Dashboard Stats Hooks
// ============================================================================

export function useDashboardStats() {
  return useQuery({
    queryKey: ["dashboard", "stats"],
    queryFn: dashboardStatsService.getStats,
    staleTime: 1 * 60 * 1000, // 1 minute
    refetchInterval: 60000, // Poll every minute
  });
}

export function useRecentActivity(limit = 10) {
  return useQuery({
    queryKey: ["dashboard", "activity", limit],
    queryFn: () => dashboardStatsService.getRecentActivity(limit),
    staleTime: 2 * 60 * 1000,
    refetchInterval: 30000,
  });
}

export default {
  useAgents,
  useCreateAgent,
  useConversations,
  useSendMessage,
  useMarkConversationAsRead,
  useAvailableSlots,
  useCreateAppointment,
  useCancelAppointment,
  useDashboardStats,
  useRecentActivity,
};

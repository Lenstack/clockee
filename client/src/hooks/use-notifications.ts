/**
 * Notifications Hooks - Real Implementation
 *
 * TanStack Query hooks for notifications with SSE support.
 */

import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  notificationsService,
  type Notification,
} from "@/services/notifications.service";

// ============================================================================
// Get Notifications
// ============================================================================

export function useNotifications(limit = 50) {
  return useQuery({
    queryKey: ["notifications", "list", limit],
    queryFn: () => notificationsService.getNotifications(limit),
    staleTime: 1 * 60 * 1000, // 1 minute
    refetchInterval: 30000, // Poll every 30 seconds
  });
}

// ============================================================================
// Unread Count
// ============================================================================

export function useUnreadNotificationsCount() {
  return useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: notificationsService.getUnreadCount,
    staleTime: 30 * 1000, // 30 seconds
    refetchInterval: 15000, // Poll every 15 seconds
  });
}

// ============================================================================
// Mark as Read
// ============================================================================

export function useMarkAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => notificationsService.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({
        queryKey: ["notifications", "unread-count"],
      });
    },
    onError: (error: any) => {
      toast.error("Failed to mark as read", { description: error.message });
    },
  });
}

// ============================================================================
// Mark All as Read
// ============================================================================

export function useMarkAllAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => notificationsService.markAllAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({
        queryKey: ["notifications", "unread-count"],
      });
      toast.success("All notifications marked as read");
    },
    onError: (error: any) => {
      toast.error("Failed to mark all as read", { description: error.message });
    },
  });
}

// ============================================================================
// Delete Notification
// ============================================================================

export function useDeleteNotification() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => notificationsService.deleteNotification(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({
        queryKey: ["notifications", "unread-count"],
      });
      toast.success("Notification deleted");
    },
    onError: (error: any) => {
      toast.error("Failed to delete notification", {
        description: error.message,
      });
    },
  });
}

// ============================================================================
// Notification Settings
// ============================================================================

export function useNotificationSettings() {
  return useQuery({
    queryKey: ["notifications", "settings"],
    queryFn: notificationsService.getSettings,
    staleTime: 5 * 60 * 1000,
  });
}

export function useUpdateNotificationSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (settings: any) =>
      notificationsService.updateSettings(settings),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["notifications", "settings"],
      });
      toast.success("Notification settings updated");
    },
    onError: (error: any) => {
      toast.error("Failed to update settings", { description: error.message });
    },
  });
}

// ============================================================================
// SSE Subscription (Real-time Notifications)
// ============================================================================

export function useRealtimeNotifications(
  onNotification?: (notification: Notification) => void,
) {
  const queryClient = useQueryClient();

  useEffect(() => {
    let cleanup: (() => void) | undefined;

    const subscribe = async () => {
      try {
        cleanup = await notificationsService.subscribeToSSE((notification) => {
          // Invalidate queries to fetch new data
          queryClient.invalidateQueries({ queryKey: ["notifications"] });
          queryClient.invalidateQueries({
            queryKey: ["notifications", "unread-count"],
          });

          // Show toast notification
          toast[notification.type](notification.title, {
            description: notification.message,
            action: notification.actionUrl
              ? {
                  label: notification.actionLabel || "View",
                  onClick: () =>
                    (window.location.href = notification.actionUrl!),
                }
              : undefined,
          });

          // Call custom handler if provided
          onNotification?.(notification);
        });
      } catch (error) {
        console.error("Failed to subscribe to SSE:", error);
      }
    };

    subscribe();

    return () => {
      cleanup?.();
    };
  }, [queryClient, onNotification]);
}

// ============================================================================
// Combined Hook
// ============================================================================

export function useNotificationsManager() {
  const { data: notifications, isLoading } = useNotifications();
  const { data: unreadCount } = useUnreadNotificationsCount();
  const markAsRead = useMarkAsRead();
  const markAllAsRead = useMarkAllAsRead();
  const deleteNotification = useDeleteNotification();

  const unreadNotifications = notifications?.filter((n) => !n.read) || [];

  return {
    notifications: notifications || [],
    unreadCount: unreadCount || 0,
    unreadNotifications,
    isLoading,
    markAsRead: markAsRead.mutate,
    markAllAsRead: markAllAsRead.mutate,
    deleteNotification: deleteNotification.mutate,
  };
}

export default {
  useNotifications,
  useUnreadNotificationsCount,
  useMarkAsRead,
  useMarkAllAsRead,
  useDeleteNotification,
  useNotificationSettings,
  useUpdateNotificationSettings,
  useRealtimeNotifications,
  useNotificationsManager,
};

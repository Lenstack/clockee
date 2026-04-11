/**
 * useNotifications Hook
 *
 * Phase 8: Placeholder implementation
 * Provides notification stream and list management
 *
 * TODO: Connect to real notifications API when backend is ready
 * TODO: Implement SSE for real-time notifications
 */

import { useState, useCallback } from "react";
import {
  useQuery,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

/**
 * Notification types
 */
export type NotificationType =
  | "info"
  | "success"
  | "warning"
  | "error"
  | "system";

/**
 * Notification data structure
 */
export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  actionUrl?: string;
  metadata?: Record<string, any>;
}

/**
 * Notifications list response
 */
export interface NotificationsResponse {
  notifications: Notification[];
  unreadCount: number;
  hasMore: boolean;
}

/**
 * Hook return type for notifications list
 */
export interface UseNotificationsReturn {
  /** List of notifications */
  notifications: Notification[];
  /** Unread count */
  unreadCount: number;
  /** Loading state */
  isLoading: boolean;
  /** Error state */
  error: Error | null;
  /** Mark notification as read */
  markAsRead: (id: string) => Promise<void>;
  /** Mark all as read */
  markAllAsRead: () => Promise<void>;
  /** Delete notification */
  deleteNotification: (id: string) => Promise<void>;
  /** Fetch more notifications */
  fetchMore: () => void;
  /** Has more pages */
  hasNextPage: boolean;
  /** Is fetching more */
  isFetchingMore: boolean;
}

// Mock notifications for UI testing
// TODO: Remove when implementing real API
const MOCK_NOTIFICATIONS: Notification[] = [
  {
    id: "notif-1",
    type: "success",
    title: "Welcome!",
    message: "Your account has been successfully created.",
    createdAt: new Date().toISOString(),
    read: false,
  },
  {
    id: "notif-2",
    type: "info",
    title: "New feature available",
    message: "Check out the new scheduling interface.",
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    read: false,
  },
  {
    id: "notif-3",
    type: "warning",
    title: "Profile incomplete",
    message: "Complete your profile to unlock all features.",
    createdAt: new Date(Date.now() - 172800000).toISOString(),
    read: true,
  },
];

/**
 * Notifications hook
 *
 * @param organizationId - Organization ID to scope notifications
 * @param limit - Number of notifications per page
 * @returns Notification state and actions
 *
 * TODO: Implement real notifications fetch
 * TODO: Add notification preferences
 */
export const useNotifications = (
  organizationId?: string,
  limit: number = 20,
): UseNotificationsReturn => {
  const queryClient = useQueryClient();
  const [unreadCount, setUnreadCount] = useState(1);

  // Placeholder: Return mock notifications
  // TODO: Replace with actual API call
  const {
    data,
    isLoading,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["notifications", organizationId],
    initialPageParam: 1,
    queryFn: async ({ pageParam = 1 }) => {
      // TODO: Replace with real API call
      // const api = await createServerApi("private");
      // return await api.notifications.GetNotifications({ organizationId, page: pageParam, limit });

      // Mock response
      return {
        notifications: MOCK_NOTIFICATIONS,
        nextPage: pageParam < 3 ? pageParam + 1 : undefined,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
    enabled: !!organizationId,
  });

  // Flatten paginated data
  const notifications =
    data?.pages.flatMap((page) => page.notifications) || MOCK_NOTIFICATIONS;

  const markAsRead = useCallback(
    async (id: string) => {
      // TODO: Replace with real API call
      // const api = await createServerApi("private");
      // await api.notifications.MarkAsRead(id);

      // Optimistic update
      queryClient.setQueryData(
        ["notifications", organizationId],
        (old: any) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((page: any) => ({
              ...page,
              notifications: page.notifications.map((n: Notification) =>
                n.id === id ? { ...n, read: true } : n,
              ),
            })),
          };
        },
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    },
    [organizationId, queryClient],
  );

  const markAllAsRead = useCallback(async () => {
    // TODO: Replace with real API call
    // const api = await createServerApi("private");
    // await api.notifications.MarkAllAsRead(organizationId);

    // Optimistic update
    queryClient.setQueryData(["notifications", organizationId], (old: any) => {
      if (!old) return old;
      return {
        ...old,
        pages: old.pages.map((page: any) => ({
          ...page,
          notifications: page.notifications.map((n: Notification) => ({
            ...n,
            read: true,
          })),
        })),
      };
    });
    setUnreadCount(0);
  }, [organizationId, queryClient]);

  const deleteNotification = useCallback(
    async (id: string) => {
      // TODO: Replace with real API call
      // const api = await createServerApi("private");
      // await api.notifications.DeleteNotification(id);

      // Optimistic update
      queryClient.setQueryData(
        ["notifications", organizationId],
        (old: any) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((page: any) => ({
              ...page,
              notifications: page.notifications.filter(
                (n: Notification) => n.id !== id,
              ),
            })),
          };
        },
      );
    },
    [organizationId, queryClient],
  );

  return {
    notifications,
    unreadCount,
    isLoading,
    error: error as Error | null,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    fetchMore: fetchNextPage,
    hasNextPage: !!hasNextPage,
    isFetchingMore: isFetchingNextPage,
  };
};

/**
 * Notifications Service - Real Implementation
 *
 * Using Encore-generated TypeScript client.
 * Real-time notifications with SSE support.
 */

import { createServerApi } from "@/lib/encore-client";
import type { dto } from "@/generated/client";

export interface Notification {
  id: string;
  type: "info" | "warning" | "error" | "success";
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  actionUrl?: string;
  actionLabel?: string;
}

export interface NotificationSettings {
  email: boolean;
  push: boolean;
  sms: boolean;
  inApp: boolean;
}

export const notificationsService = {
  async getNotifications(limit = 50): Promise<Notification[]> {
    const api = await createServerApi("private");
    const request: dto.GetNotificationsRequest = {
      limit,
      page: 1,
    };
    const response = await api.notifications.GetNotifications(request);
    return response.notifications.map((n) => ({
      id: n.id,
      type: (n.type as Notification["type"]) || "info",
      title: n.title,
      message: n.message,
      read: n.read || false,
      createdAt: n.created_at,
      actionUrl: n.action_url,
      actionLabel: n.action_label,
    }));
  },

  async getUnreadCount(): Promise<number> {
    const api = await createServerApi("private");
    const response = await api.notifications.GetUnreadCount();
    return response.unread_count || 0;
  },

  async markAsRead(id: string): Promise<void> {
    const api = await createServerApi("private");
    await api.notifications.MarkNotificationRead(id);
  },

  async markAllAsRead(): Promise<void> {
    const api = await createServerApi("private");
    await api.notifications.MarkAllNotificationRead();
  },

  async deleteNotification(id: string): Promise<void> {
    const api = await createServerApi("private");
    await api.notifications.DeleteNotifications();
  },

  async getNotification(id: string): Promise<Notification | null> {
    try {
      const api = await createServerApi("private");
      const response = await api.notifications.GetNotification(id);
      return {
        id: response.notification.id,
        type: (response.notification.type as Notification["type"]) || "info",
        title: response.notification.title,
        message: response.notification.message,
        read: response.notification.read || false,
        createdAt: response.notification.created_at,
        actionUrl: response.notification.action_url,
        actionLabel: response.notification.action_label,
      };
    } catch (error) {
      console.error("Failed to get notification:", error);
      return null;
    }
  },

  async createNotification(data: {
    title: string;
    message: string;
    type?: string;
    recipientIds?: string[];
  }): Promise<Notification> {
    const api = await createServerApi("private");
    const request: dto.CreateNotificationRequest = {
      title: data.title,
      message: data.message,
      ...(data.type && { type: data.type }),
      ...(data.recipientIds && { recipient_ids: data.recipientIds }),
    };
    const response = await api.notifications.CreateNotification(request);
    return {
      id: response.notification.id,
      type: (response.notification.type as Notification["type"]) || "info",
      title: response.notification.title,
      message: response.notification.message,
      read: response.notification.read || false,
      createdAt: response.notification.created_at,
    };
  },

  async subscribeToSSE(
    onNotification: (notification: Notification) => void,
  ): Promise<() => void> {
    const baseUrl =
      import.meta.env.VITE_ENCORE_BASE_URL || "http://localhost:4000";
    const eventSource = new EventSource(`${baseUrl}/sse/notifications`, {
      withCredentials: true,
    });

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        onNotification({
          id: data.id,
          type: (data.type as Notification["type"]) || "info",
          title: data.title,
          message: data.message,
          read: data.read || false,
          createdAt: data.created_at,
        });
      } catch (error) {
        console.error("Failed to parse SSE notification:", error);
      }
    };

    eventSource.onerror = (error) => {
      console.error("SSE connection error:", error);
    };

    // Return cleanup function
    return () => {
      eventSource.close();
    };
  },
};

// Standalone function exports
export async function getNotifications(limit = 50): Promise<Notification[]> {
  return notificationsService.getNotifications(limit);
}

export async function getUnreadCount(): Promise<number> {
  return notificationsService.getUnreadCount();
}

export async function markAsRead(id: string): Promise<void> {
  return notificationsService.markAsRead(id);
}

export async function markAllAsRead(): Promise<void> {
  return notificationsService.markAllAsRead();
}

export default notificationsService;

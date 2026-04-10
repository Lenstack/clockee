/**
 * Notifications Service - Real Implementation
 * 
 * Using Encore-generated TypeScript client.
 * Real-time notifications with SSE support.
 */

import { createServerApi } from '@/lib/encore-client';

export interface Notification {
  id: string;
  type: 'info' | 'warning' | 'error' | 'success';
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
    const api = await createServerApi('private');
    const response = await api.authentication.GetNotifications({ limit });
    return response.notifications.map(n => ({
      id: n.id,
      type: n.type as Notification['type'],
      title: n.title,
      message: n.message,
      read: n.read,
      createdAt: n.created_at,
      actionUrl: n.action_url,
      actionLabel: n.action_label,
    }));
  },

  async getUnreadCount(): Promise<number> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetUnreadNotificationsCount();
    return response.count;
  },

  async markAsRead(id: string): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.MarkNotificationAsRead(id);
  },

  async markAllAsRead(): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.MarkAllNotificationsAsRead();
  },

  async deleteNotification(id: string): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.DeleteNotification(id);
  },

  async getSettings(): Promise<NotificationSettings> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetNotificationSettings();
    return {
      email: response.settings.email,
      push: response.settings.push,
      sms: response.settings.sms,
      inApp: response.settings.in_app,
    };
  },

  async updateSettings(settings: Partial<NotificationSettings>): Promise<NotificationSettings> {
    const api = await createServerApi('private');
    const response = await api.authentication.UpdateNotificationSettings(settings);
    return {
      email: response.settings.email,
      push: response.settings.push,
      sms: response.settings.sms,
      inApp: response.settings.in_app,
    };
  },

  async subscribeToSSE(onNotification: (notification: Notification) => void): Promise<() => void> {
    const api = await createServerApi('private');
    // SSE subscription - implementation depends on Encore's SSE setup
    const eventSource = new EventSource(`${import.meta.env.VITE_ENCORE_BASE_URL || 'http://localhost:4000'}/sse/notifications`, {
      withCredentials: true,
    });

    eventSource.onmessage = (event) => {
      const notification = JSON.parse(event.data) as Notification;
      onNotification(notification);
    };

    eventSource.onerror = (error) => {
      console.error('SSE connection error:', error);
    };

    // Return cleanup function
    return () => {
      eventSource.close();
    };
  },
};

export default notificationsService;

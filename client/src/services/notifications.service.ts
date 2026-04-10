/**
 * Notifications Service
 * 
 * Phase 8: Notifications management service
 * Provides notification operations and preferences
 * 
 * TODO: Connect to real notifications API
 * TODO: Implement push notifications
 * TODO: Add notification preferences
 */

import type { Notification, NotificationType } from "@/hooks/use-notifications";

export interface NotificationPreferences {
  email: boolean;
  push: boolean;
  inApp: boolean;
  types: Record<NotificationType, boolean>;
}

export interface CreateNotificationRequest {
  type: NotificationType;
  title: string;
  message: string;
  actionUrl?: string;
  metadata?: Record<string, any>;
}

const DEFAULT_PREFERENCES: NotificationPreferences = {
  email: true,
  push: true,
  inApp: true,
  types: {
    info: true,
    success: true,
    warning: true,
    error: true,
    system: true,
  },
};

const PREFS_KEY = "clockee-notification-prefs";

/**
 * Get notification preferences from localStorage
 */
function getPreferences(): NotificationPreferences {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;
  const stored = localStorage.getItem(PREFS_KEY);
  if (!stored) return DEFAULT_PREFERENCES;
  try {
    return JSON.parse(stored) as NotificationPreferences;
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

/**
 * Store notification preferences
 */
function storePreferences(prefs: NotificationPreferences): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

/**
 * Request browser notification permission
 * 
 * @returns Permission status
 */
export async function requestPermission(): Promise<NotificationPermission> {
  if (!("Notification" in window)) {
    console.warn("Notifications not supported");
    return "denied";
  }
  
  return Notification.requestPermission();
}

/**
 * Send browser notification
 * 
 * @param title - Notification title
 * @param options - Notification options
 */
export async function sendBrowserNotification(
  title: string,
  options?: NotificationOptions,
): Promise<void> {
  if (!("Notification" in window)) {
    console.warn("Browser notifications not supported");
    return;
  }

  const permission = await requestPermission();
  if (permission !== "granted") {
    console.warn("Notification permission not granted");
    return;
  }

  new Notification(title, options);
}

/**
 * Create local notification (in-app)
 * 
 * @param notification - Notification data
 * @returns Created notification
 * 
 * TODO: Replace with real API call
 */
export async function createNotification(
  organizationId: string,
  notification: CreateNotificationRequest,
): Promise<Notification> {
  // TODO: Replace with real API call
  // const api = await createServerApi("private");
  // return await api.notifications.CreateNotification(organizationId, notification);
  
  console.log("[MOCK] Creating notification:", notification);
  
  const mockNotification: Notification = {
    id: `notif-${Date.now()}`,
    ...notification,
    createdAt: new Date().toISOString(),
    read: false,
  };

  return mockNotification;
}

/**
 * Get notifications for organization
 * 
 * @param organizationId - Organization ID
 * @param page - Page number
 * @param limit - Limit per page
 * @returns Notifications list
 * 
 * TODO: Replace with real API call
 */
export async function getNotifications(
  _organizationId: string,
  _page: number = 1,
  _limit: number = 20,
): Promise<{ notifications: Notification[]; unreadCount: number }> {
  // TODO: Replace with real API call
  // const api = await createServerApi("private");
  // return await api.notifications.GetNotifications({ organizationId, page, limit });
  
  console.log("[MOCK] Getting notifications");
  
  return {
    notifications: [],
    unreadCount: 0,
  };
}

/**
 * Mark notification as read
 * 
 * @param notificationId - Notification ID
 * 
 * TODO: Replace with real API call
 */
export async function markAsRead(notificationId: string): Promise<void> {
  // TODO: Replace with real API call
  // const api = await createServerApi("private");
  // await api.notifications.MarkAsRead(notificationId);
  
  console.log("[MOCK] Marking notification as read:", notificationId);
}

/**
 * Mark all notifications as read
 * 
 * @param organizationId - Organization ID
 * 
 * TODO: Replace with real API call
 */
export async function markAllAsRead(organizationId: string): Promise<void> {
  // TODO: Replace with real API call
  // const api = await createServerApi("private");
  // await api.notifications.MarkAllAsRead(organizationId);
  
  console.log("[MOCK] Marking all notifications as read for org:", organizationId);
}

/**
 * Delete notification
 * 
 * @param notificationId - Notification ID
 * 
 * TODO: Replace with real API call
 */
export async function deleteNotification(notificationId: string): Promise<void> {
  // TODO: Replace with real API call
  // const api = await createServerApi("private");
  // await api.notifications.DeleteNotification(notificationId);
  
  console.log("[MOCK] Deleting notification:", notificationId);
}

/**
 * Get notification preferences
 */
export function getNotificationPreferences(): NotificationPreferences {
  return getPreferences();
}

/**
 * Update notification preferences
 * 
 * @param prefs - New preferences
 */
export function updateNotificationPreferences(prefs: Partial<NotificationPreferences>): void {
  const current = getPreferences();
  const updated = { ...current, ...prefs };
  storePreferences(updated);
}

/**
 * Notifications service singleton
 */
export const notificationsService = {
  requestPermission,
  sendBrowserNotification,
  createNotification,
  getNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  getNotificationPreferences,
  updateNotificationPreferences,
};

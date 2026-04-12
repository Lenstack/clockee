/**
 * Notifications Service
 *
 * Real implementation using Encore-generated TypeScript client.
 */

import { createServerApi } from "@/lib/api";
import type { dto } from "@/generated/client";

export async function getNotifications(
  request: dto.GetNotificationsRequest,
): Promise<dto.GetNotificationsResponse> {
  const api = await createServerApi("private");
  return await api.notifications.GetNotifications(request);
}

export async function getUnreadCount(): Promise<dto.GetUnreadCountResponse> {
  const api = await createServerApi("private");
  return await api.notifications.GetUnreadCount();
}

export async function markNotificationRead(id: string): Promise<void> {
  const api = await createServerApi("private");
  await api.notifications.MarkNotificationRead(id);
}

export async function markAllNotificationRead(): Promise<void> {
  const api = await createServerApi("private");
  await api.notifications.MarkAllNotificationRead();
}

export async function deleteNotifications(): Promise<void> {
  const api = await createServerApi("private");
  await api.notifications.DeleteNotifications();
}

export async function getNotification(
  id: string,
): Promise<dto.GetNotificationResponse> {
  const api = await createServerApi("private");
  return await api.notifications.GetNotification(id);
}

export async function createNotification(
  request: dto.CreateNotificationRequest,
): Promise<dto.CreateNotificationResponse> {
  const api = await createServerApi("private");
  return await api.notifications.CreateNotification(request);
}

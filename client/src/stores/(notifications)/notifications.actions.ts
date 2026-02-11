import { createServerApi } from "@/lib/api";
import {
  $notificationsLoading,
  $notificationsError,
  $notifications,
} from "@/stores/(notifications)/notifications.store";

export const getNotifications = async () => {
  $notificationsLoading.set(true);
  $notificationsError.set(null);

  try {
    const api = await createServerApi("private");

    const notificationsResponse = await api.notifications.GetNotifications({
      category: "all",
      priority: 5,
      type: "all",
      unread_only: true,
    });

    $notifications.set(notificationsResponse.notifications);
  } catch (error) {
    $notificationsError.set("Failed to load notifications");
  } finally {
    $notificationsLoading.set(false);
  }
};

export const markNotificationAsRead = async (notificationId: string) => {
  $notificationsLoading.set(true);
  $notificationsError.set(null);

  try {
    const api = await createServerApi("private");

    await api.notifications.MarkNotificationRead(notificationId);
  } catch (error) {
    $notificationsError.set("Failed to mark notification as read");
  } finally {
    $notificationsLoading.set(false);
  }
};

export const markAllNotificationsAsRead = async () => {
  $notificationsLoading.set(true);
  $notificationsError.set(null);

  try {
    const api = await createServerApi("private");

    await api.notifications.MarkAllNotificationRead();
  } catch (error) {
    $notificationsError.set("Failed to mark all notifications as read");
  } finally {
    $notificationsLoading.set(false);
  }
};

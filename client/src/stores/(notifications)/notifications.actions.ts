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

    const response = await api.notifications.GetNotifications({
      category: "all",
      priority: 5,
      type: "all",
      unread_only: true,
    });

    $notifications.set(response.notifications ?? []);
  } catch (error) {
    $notificationsError.set("Failed to load notifications");
    $notifications.set([]);
  } finally {
    $notificationsLoading.set(false);
  }
};

export const markNotificationAsRead = async (notificationId: string) => {
  const previous = $notifications.get();

  $notifications.set(
    previous.map((n) =>
      n.id === notificationId ? { ...n, unread: false } : n,
    ),
  );

  try {
    const api = await createServerApi("private");
    await api.notifications.MarkNotificationRead(notificationId);
  } catch (error) {
    $notifications.set(previous);
    $notificationsError.set("Failed to mark notification as read");
  }
};

export const markAllNotificationsAsRead = async () => {
  const previous = $notifications.get();

  $notifications.set(previous.map((n) => ({ ...n, unread: false })));

  try {
    const api = await createServerApi("private");
    await api.notifications.MarkAllNotificationRead();
  } catch (error) {
    $notifications.set(previous);
    $notificationsError.set("Failed to mark all notifications as read");
  }
};

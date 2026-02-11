import type { entities } from "@/generated/client";
import { atom } from "nanostores";

export const $notifications = atom<entities.Notification[]>([]);

export const $notificationsLoading = atom(false);
export const $notificationsError = atom<string | null>(null);
export const $markingNotificationIds = atom<string[]>([]);

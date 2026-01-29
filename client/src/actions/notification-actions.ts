"use server";

import { createServerApi } from "@/lib/wrapper";
import { dto } from "@/generated/client";

export async function getNotificationsAction(
  params: dto.GetNotificationsRequest,
): Promise<dto.GetNotificationsResponse> {
  const api = await createServerApi("private");
  try {
    const response = await api.notifications.GetNotifications(params);
    return response;
  } catch (error) {
    console.error("[getNotifications] API call failed:", error);
    throw error;
  }
}

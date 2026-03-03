import { createServerApi } from "@/lib/api";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useSSEQuery } from "@/hooks/use-sse";
import type { entities } from "@/generated/client";

export const useNotificationStream = () => {
  useSSEQuery<entities.Notification>({
    queryKey: ["notifications"],
    streamFn: async (signal) => {
      const api = await createServerApi("private");
      return api.notifications.NotificationStream("GET", undefined, { signal });
    },
    onMessage: (incoming, old = []) => {
      if (!old) return [incoming];
      if (old.some((n: entities.Notification) => n.Id === incoming.Id)) {
        return old;
      }
      return [incoming, ...old];
    },

    reconnect: true,
  });
};

export const useInfiniteGetNotifications = (
  limit: number = 20,
  search: string = "",
) => {
  return useInfiniteQuery({
    queryKey: ["notifications", search],
    initialPageParam: 1,
    queryFn: async ({ pageParam = 1 }) => {
      const api = await createServerApi("private");

      const response = await api.notifications.GetNotifications({
        organization_id: "",
        page: pageParam,
        limit, // agregar search
      });

      return {
        items: response.notifications,
        nextPage:
          response.notifications.length === limit ? pageParam + 1 : undefined,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
};

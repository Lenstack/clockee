import { createServerApi } from "@/lib/api";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useSSE } from "@/hooks/use-sse";
import type { entities } from "@/generated/client";

export const useNotificationStream = () => {
  return useSSE<entities.Notification>({
    queryKey: ["notifications", "stream"],
    streamFactory: async () => {
      const api = await createServerApi("private");
      return api.notifications.NotificationStream("GET");
    },
    onChunk: (notification) => {
      console.log("New notification:", notification);
    },
    onComplete: () => console.log("Stream closed"),
    onError: (err) => console.error("Stream error:", err),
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

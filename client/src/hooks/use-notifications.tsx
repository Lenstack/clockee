import { createServerApi } from "@/lib/api";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

export const useNotificationStream = () => {
  const queryClient = useQueryClient();

  useEffect(() => {
    let isActive = true;
    let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;

    const start = async () => {
      const api = await createServerApi("private");
      const response = await api.notifications.NotificationStream("GET");

      if (!response.body) return;

      reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");

      let buffer = "";

      while (isActive) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // SSE events are separated by double newline
        const events = buffer.split("\n\n");
        buffer = events.pop() || "";

        for (const event of events) {
          if (event.startsWith("data:")) {
            const json = event.replace(/^data:\s*/, "");
            const parsed = JSON.parse(json);

            queryClient.setQueryData(["notifications"], (old: any[] = []) => {
              // dedupe
              if (old.some((n) => n.id === parsed.id)) return old;
              return [parsed, ...old];
            });
          }
        }
      }
    };

    start().catch(console.error);

    return () => {
      isActive = false;
      reader?.cancel();
    };
  }, [queryClient]);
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

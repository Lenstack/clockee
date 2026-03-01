import { createServerApi } from "@/lib/api";
import { useInfiniteQuery } from "@tanstack/react-query";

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

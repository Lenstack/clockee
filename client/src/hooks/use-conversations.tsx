import { useQuery } from "@tanstack/react-query";
import { createServerApi } from "@/lib/api";

export const useGetConversations = ({
  page,
  limit,
}: {
  page: number;
  limit: number;
}) => {
  return useQuery({
    queryKey: ["conversations", page, limit],
    queryFn: async () => {
      const api = await createServerApi("private");
      return api.messaging.GetConversations(
        "75be493e-57b6-4b5c-8885-6a6243f3a767",
        {
          page,
          limit,
        },
      );
    },
  });
};

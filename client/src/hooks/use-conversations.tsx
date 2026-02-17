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
      return api.agents.GetConversations({
        page,
        limit,
      });
    },
  });
};

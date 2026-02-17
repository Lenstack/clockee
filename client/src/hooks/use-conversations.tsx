import { createServerApi } from "@/lib/api";
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll";
import type { entities } from "@/generated/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const useInfiniteGetConversations = (limit: number = 20) => {
  const query = useInfiniteScroll<entities.Conversation>({
    queryKey: ["conversations"],
    queryFn: async ({ page, limit }) => {
      const api = await createServerApi("private");
      const response = await api.agents.GetConversations({ page, limit });

      return {
        items: response.conversations,
        totalCount: response.pagination.total_pages,
        hasMore: response.conversations.length === limit,
      };
    },
    limit,
  });

  const allConversations =
    query.data?.pages.flatMap((page) => page.items) ?? [];

  return {
    ...query,
    conversations: allConversations,
  };
};

export const useGetConversation = () => {
  return useQuery({
    queryKey: ["conversation"],
    queryFn: async () => {
      const api = await createServerApi("private");
      return api.agents.GetConversation(
        "75be493e-57b6-4b5c-8885-6a6243f3a767",
        {},
      );
    },
  });
};

export const useCreateConversation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ contactId }: { contactId: string }) => {
      const api = await createServerApi("private");

      return api.agents.CreateConversation({
        contactId,
      });
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["conversations"],
      });
    },
  });
};

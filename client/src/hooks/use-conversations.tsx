import { createServerApi } from "@/lib/api";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

export const useInfiniteGetConversations = (
  limit: number = 20,
  search: string = "",
) => {
  return useInfiniteQuery({
    queryKey: ["conversations", search],
    initialPageParam: 1,
    queryFn: async ({ pageParam = 1 }) => {
      const api = await createServerApi("private");

      const response = await api.agents.GetConversations({
        page: pageParam,
        limit, // agregar search
      });

      return {
        items: response.conversations,
        nextPage:
          response.conversations.length === limit ? pageParam + 1 : undefined,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
};

export const useGetConversation = ({ id }: { id: string }) => {
  return useQuery({
    queryKey: ["conversation"],
    queryFn: async () => {
      const api = await createServerApi("private");
      return api.agents.GetConversation(id, {});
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

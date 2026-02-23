import { createServerApi } from "@/lib/api";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

export const useInfiniteGetAgents = (
  limit: number = 20,
  search: string = "",
) => {
  return useInfiniteQuery({
    queryKey: ["agents", search],
    initialPageParam: 1,
    queryFn: async ({ pageParam = 1 }) => {
      const api = await createServerApi("private");

      const response = await api.agents.GetAgents({
        page: pageParam,
        limit, // agregar search
      });

      return {
        items: response.agents,
        nextPage: response.agents.length === limit ? pageParam + 1 : undefined,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
};

export const useInfiniteGetAgentKnowledge = (
  limit: number = 20,
  search: string = "",
) => {
  return useInfiniteQuery({
    queryKey: ["agents-knowledge", search],
    initialPageParam: 1,
    queryFn: async ({ pageParam = 1 }) => {
      const api = await createServerApi("private");

      const response = await api.agents.GetAgents({
        page: pageParam,
        limit, // agregar search
      });

      return {
        items: response.agents,
        nextPage: response.agents.length === limit ? pageParam + 1 : undefined,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
};

export const useCreateAgent = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      name,
      description,
    }: {
      name: string;
      description: string;
    }) => {
      const api = await createServerApi("private");

      return api.agents.CreateAgent({
        name,
        description,
      });
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["agents"],
      });
    },
  });
};

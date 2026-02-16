import { useInfiniteQuery } from "@tanstack/react-query";

export interface InfiniteScrollParams {
  page: number;
  limit: number;
}

export interface InfiniteScrollResponse<T> {
  items: T[];
  totalCount?: number;
  hasMore?: boolean;
}

export interface UseInfiniteScrollOptions<T> {
  queryKey: unknown[];
  queryFn: (params: InfiniteScrollParams) => Promise<InfiniteScrollResponse<T>>;
  limit?: number;
  initialPage?: number;
  enabled?: boolean;
}

export const useInfiniteScroll = <T>({
  queryKey,
  queryFn,
  limit = 20,
  initialPage = 1,
  enabled = true,
}: UseInfiniteScrollOptions<T>) => {
  return useInfiniteQuery({
    queryKey: [...queryKey, "infinite", limit],
    queryFn: async ({ pageParam = initialPage }) => {
      return queryFn({ page: pageParam, limit });
    },
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.hasMore === false) {
        return undefined;
      }

      if (lastPage.items.length < limit) {
        return undefined;
      }

      return allPages.length + initialPage;
    },
    initialPageParam: initialPage,
    enabled,
  });
};

import type { entities } from "@/generated/client";
import { useInfiniteScroll } from "./use-infinite-scroll";
import { createServerApi } from "@/lib/api";

export const useInfiniteContacts = (limit: number = 20) => {
  const query = useInfiniteScroll<entities.Customer>({
    queryKey: ["contacts"],
    queryFn: async ({ page, limit }) => {
      const api = await createServerApi("private");
      const response = await api.scheduling.GetCustomers({ page, limit });

      return {
        items: response.customers,
        totalCount: response.pagination.total_pages,
        hasMore: response.customers.length === limit,
      };
    },
    limit,
  });

  const allContacts = query.data?.pages.flatMap((page) => page.items) ?? [];

  return {
    ...query,
    contacts: allContacts,
  };
};

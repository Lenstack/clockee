import type { entities } from "@/generated/client";
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll";
import { createServerApi } from "@/lib/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const useInfiniteGetContacts = (limit: number = 20) => {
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

export const useGetContacts = ({
  page,
  limit,
}: {
  page: number;
  limit: number;
}) => {
  return useQuery({
    queryKey: ["contacts", page, limit],
    queryFn: async () => {
      const api = await createServerApi("private");
      return api.scheduling.GetCustomers({
        page,
        limit,
      });
    },
  });
};

export const useCreateContact = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      name,
      email,
      phone,
      address,
      notes,
    }: {
      name: string;
      email: string;
      phone: string;
      address: string;
      notes: string;
    }) => {
      const api = await createServerApi("private");

      return api.scheduling.CreateCustomer({
        name,
        email,
        phone,
        address,
        notes,
      });
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["contacts"],
      });
    },
  });
};

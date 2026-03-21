import { createServerApi } from "@/lib/api";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

export const useInfiniteGetContacts = (
  organizationId: string,
  limit: number = 20,
  search: string = "",
) => {
  return useInfiniteQuery({
    queryKey: ["contacts", search],
    initialPageParam: 1,
    queryFn: async ({ pageParam = 1 }) => {
      const api = await createServerApi("private");

      const response = await api.scheduling.GetCustomers({
        organizationId,
        page: pageParam,
        limit, // agregar search
      });

      return {
        items: response.customers,
        nextPage:
          response.customers.length === limit ? pageParam + 1 : undefined,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
};

export const useGetContacts = ({
  organizationId,
  page,
  limit,
}: {
  organizationId: string;
  page: number;
  limit: number;
}) => {
  return useQuery({
    queryKey: ["contacts", page, limit],
    queryFn: async () => {
      const api = await createServerApi("private");
      return api.scheduling.GetCustomers({
        organizationId,
        page,
        limit,
      });
    },
  });
};

export const useCreateContact = (organizationId: string) => {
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
        organizationId,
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

import { createServerApi } from "@/lib/api";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

export const useInfiniteGetServices = (
  organizationId: string,
  limit: number = 20,
  search: string = "",
) => {
  return useInfiniteQuery({
    queryKey: ["services", search],
    initialPageParam: 1,
    queryFn: async ({ pageParam = 1 }) => {
      const api = await createServerApi("private");

      const response = await api.scheduling.GetServices({
        organizationId,
        page: pageParam,
        limit, // agregar search
      });

      return {
        items: response.services,
        nextPage:
          response.services.length === limit ? pageParam + 1 : undefined,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
};

export const useGetServices = ({
  organizationId,
  page,
  limit,
}: {
  organizationId: string;
  page: number;
  limit: number;
}) => {
  return useQuery({
    queryKey: ["services", page, limit],
    queryFn: async () => {
      const api = await createServerApi("private");
      return api.scheduling.GetServices({
        organizationId,
        page,
        limit,
      });
    },
  });
};

export const useCreateService = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      name,
      description,
      category,
      duration_minutes,
      buffer_before,
      buffer_after,
      price,
      currency,
      max_capacity,
      is_active,
      requires_approval,
      color,
      metadata,
      image_url,
      visibility,
      booking_notice,
      cancellation_policy,
    }: {
      name: string;
      description: string;
      category: string;
      duration_minutes: number;
      buffer_before: number;
      buffer_after: number;
      price: number;
      currency: string;
      max_capacity: number;
      is_active: boolean;
      requires_approval: boolean;
      color: string;
      metadata: string;
      image_url: string;
      visibility: string;
      booking_notice: number;
      cancellation_policy: string;
    }) => {
      const api = await createServerApi("private");
      return api.scheduling.CreateService({
        name,
        description,
        category,
        duration_minutes,
        buffer_before,
        buffer_after,
        price,
        currency,
        max_capacity,
        is_active,
        requires_approval,
        color,
        metadata,
        image_url,
        visibility,
        booking_notice,
        cancellation_policy,
      });
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["services"],
      });
    },
  });
};

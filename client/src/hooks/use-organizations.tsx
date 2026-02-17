import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createServerApi } from "@/lib/api";

export const useGetOrganizations = ({
  page,
  limit,
}: {
  page: number;
  limit: number;
}) => {
  return useQuery({
    queryKey: ["organizations", page, limit],
    queryFn: async () => {
      const api = await createServerApi("private");
      return api.authentication.GetOrganizations({
        page,
        limit,
      });
    },
  });
};

export const useCreateOrganization = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ name, slug }: { name: string; slug: string }) => {
      const api = await createServerApi("private");

      return api.authentication.CreateOrganization({
        name,
        slug,
      });
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["organizations"],
      });
    },
  });
};

export const useSwitchOrganization = () => {
  return useMutation({
    mutationFn: async (organizationId: string) => {
      const api = await createServerApi("private");

      return api.authentication.SwitchOrganization({
        organization_id: organizationId,
      });
    },
  });
};

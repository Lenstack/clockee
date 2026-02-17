import { useQuery } from "@tanstack/react-query";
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

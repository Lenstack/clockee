import { useQuery } from "@tanstack/react-query";
import { createServerApi } from "@/lib/api";

export const useGetMembers = ({
  organizationId,
  page,
  limit,
}: {
  organizationId: string;
  page: number;
  limit: number;
}) => {
  return useQuery({
    queryKey: ["members", page, limit],
    queryFn: async () => {
      const api = await createServerApi("private");
      return api.authentication.GetMembers(organizationId, {
        page,
        limit,
      });
    },
  });
};

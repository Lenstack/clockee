import { useQuery } from "@tanstack/react-query";
import { createServerApi } from "@/lib/api";

export const useGetMembers = ({
  page,
  limit,
}: {
  page: number;
  limit: number;
}) => {
  return useQuery({
    queryKey: ["members", page, limit],
    queryFn: async () => {
      const api = await createServerApi("private");
      return api.authentication.GetMembers(
        "75be493e-57b6-4b5c-8885-6a6243f3a767",
        {
          page,
          limit,
        },
      );
    },
  });
};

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
        "095285f6-a7b5-4486-a817-c4078ed331fe",
        {
          page,
          limit,
        },
      );
    },
  });
};

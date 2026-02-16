import { useQuery } from "@tanstack/react-query";
import { createServerApi } from "@/lib/api";

export const useContacts = ({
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

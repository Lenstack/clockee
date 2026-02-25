import { createServerApi } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";

export const useGetMe = () => {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const api = await createServerApi("private");
      return api.authentication.Me();
    },
  });
};

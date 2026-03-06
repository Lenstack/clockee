import { createServerApi } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";

export const useGetPlans = () => {
  return useQuery({
    queryKey: ["plans"],
    queryFn: async () => {
      const api = await createServerApi("private");
      return api.subscriptions.GetPlans();
    },
  });
};

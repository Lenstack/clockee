import { useQuery } from "@tanstack/react-query";

export function useBilling() {
  return useQuery({
    queryKey: ["billing"],
    queryFn: async () => ({ billing: {} }),
  });
}

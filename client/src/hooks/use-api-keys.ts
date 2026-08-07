import { useQuery } from "@tanstack/react-query";

export function useApiKeys() {
  return useQuery({
    queryKey: ["api-keys"],
    queryFn: async () => ({ apiKeys: [] }),
  });
}

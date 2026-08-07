import { useQuery } from "@tanstack/react-query";

export function useIntegrations() {
  return useQuery({
    queryKey: ["integrations"],
    queryFn: async () => ({ integrations: [] }),
  });
}

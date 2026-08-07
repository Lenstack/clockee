import { useQuery } from "@tanstack/react-query";

export function useWebhooks() {
  return useQuery({
    queryKey: ["webhooks"],
    queryFn: async () => ({ webhooks: [] }),
  });
}

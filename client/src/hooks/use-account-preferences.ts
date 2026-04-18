import { useQuery } from "@tanstack/react-query";

export function useAccountPreferences() {
  return useQuery({
    queryKey: ["accountPreferences"],
    queryFn: async () => ({ preferences: {} }),
  });
}

import { useQuery } from "@tanstack/react-query";

export function useResources() {
  return useQuery({
    queryKey: ["resources"],
    queryFn: async () => ({ resources: [] }),
  });
}

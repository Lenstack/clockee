import { useQuery } from "@tanstack/react-query";

export function useLocations() {
  return useQuery({
    queryKey: ["locations"],
    queryFn: async () => ({ locations: [] }),
  });
}

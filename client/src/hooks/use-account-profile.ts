import { useQuery } from "@tanstack/react-query";

export function useAccountProfile() {
  return useQuery({
    queryKey: ["accountProfile"],
    queryFn: async () => ({ profile: {} }),
  });
}

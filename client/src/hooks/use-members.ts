import { useQuery } from "@tanstack/react-query";

export function useGetMembers() {
  return useQuery({
    queryKey: ["members"],
    queryFn: async () => ({ members: [] }),
  });
}

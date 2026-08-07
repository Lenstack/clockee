import { useQuery } from "@tanstack/react-query";

export function useWaitlist() {
  return useQuery({
    queryKey: ["waitlist"],
    queryFn: async () => ({ waitlist: [] }),
  });
}

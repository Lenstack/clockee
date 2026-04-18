import { useQuery } from "@tanstack/react-query";

export function useAccountNotifications() {
  return useQuery({
    queryKey: ["accountNotifications"],
    queryFn: async () => ({ notifications: [] }),
  });
}

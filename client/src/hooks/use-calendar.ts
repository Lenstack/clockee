import { useQuery } from "@tanstack/react-query";

export function useCalendar() {
  return useQuery({
    queryKey: ["calendar"],
    queryFn: async () => ({ events: [] }),
  });
}

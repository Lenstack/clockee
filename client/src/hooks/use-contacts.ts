import { useQuery } from "@tanstack/react-query";

export function useContacts() {
  return useQuery({
    queryKey: ["contacts"],
    queryFn: async () => ({ contacts: [] }),
  });
}

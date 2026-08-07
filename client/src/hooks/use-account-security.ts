import { useQuery } from "@tanstack/react-query";

export function useAccountSecurity() {
  return useQuery({
    queryKey: ["accountSecurity"],
    queryFn: async () => ({ security: {} }),
  });
}

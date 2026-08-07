import { useQuery } from "@tanstack/react-query";

export function useBranding() {
  return useQuery({
    queryKey: ["branding"],
    queryFn: async () => ({ branding: {} }),
  });
}

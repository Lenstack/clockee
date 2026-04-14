import { useQuery } from "@tanstack/react-query";
import { getOrganizations } from "@/services/organizations.service";

export function useOrganizations(page = 1, limit = 10) {
  return useQuery({
    queryKey: ["organizations", page, limit],
    queryFn: () => getOrganizations({ page, limit }),
  });
}

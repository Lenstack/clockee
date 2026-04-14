import { useMutation, useQuery } from "@tanstack/react-query";
import {
  getOrganizations,
  switchOrganization,
} from "@/services/organizations.service";

export function useOrganizations(page = 1, limit = 10) {
  return useQuery({
    queryKey: ["organizations", page, limit],
    queryFn: () => getOrganizations({ page, limit }),
  });
}

export function useSwitchOrganization() {
  return useMutation({
    mutationFn: (organizationId: string) => switchOrganization(organizationId),
  });
}

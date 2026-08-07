import { useQuery } from "@tanstack/react-query";
import { getCustomers } from "@/services/customers.service";
import { useActiveOrganization } from "@/hooks/use-organizations";

export function useContacts(page = 1, limit = 12, search = "") {
  const { activeOrganizationId } = useActiveOrganization();

  return useQuery({
    queryKey: ["contacts", activeOrganizationId, page, limit, search],
    queryFn: () =>
      getCustomers({
        organizationId: activeOrganizationId!,
        page,
        limit,
        segment: "",
        search,
      }),
    enabled: !!activeOrganizationId,
  });
}

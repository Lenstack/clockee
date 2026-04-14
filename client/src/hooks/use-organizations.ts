import { useMutation, useQuery } from "@tanstack/react-query";
import {
  getOrganizations,
  switchOrganization,
} from "@/services/organizations.service";
import { toast } from "sonner";

export function useOrganizations(page = 1, limit = 10) {
  return useQuery({
    queryKey: ["organizations", page, limit],
    queryFn: () => getOrganizations({ page, limit }),
  });
}

export function useSwitchOrganization() {
  return useMutation({
    mutationFn: (organizationId: string) => switchOrganization(organizationId),

    onSuccess: async () => {
      toast.success("Organization switched", {
        description: `You are now in the selected organization.`,
      });
    },

    onError: (error) => {
      toast.error("Switch failed", {
        description: error.message || "Unexpected error",
      });
    },
  });
}

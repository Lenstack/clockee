import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getOrganizations,
  switchOrganization,
} from "@/services/organizations.service";
import { toast } from "sonner";
import { useNavigate } from "react-router";
import { PRIVATE_ROUTES } from "@/constants/routes";

export function useOrganizations(page = 1, limit = 10) {
  return useQuery({
    queryKey: ["organizations", page, limit],
    queryFn: () => getOrganizations({ page, limit }),
  });
}

export function useSwitchOrganization() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (organizationId: string) => switchOrganization(organizationId),

    onSuccess: async () => {
      toast.success("Organization switched", {
        description: `You are now in the selected organization.`,
      });

      queryClient.invalidateQueries({ queryKey: ["organizations"] });

      navigate(PRIVATE_ROUTES.DASHBOARD, { replace: true });
    },

    onError: (error) => {
      toast.error("Switch failed", {
        description: error.message || "Unexpected error",
      });
    },
  });
}

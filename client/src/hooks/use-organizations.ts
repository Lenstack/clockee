import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createOrganization,
  getOrganization,
  getOrganizations,
  updateOrganization,
  switchOrganization,
  updateOnboarding,
} from "@/services/organizations.service";
import { useMe } from "@/hooks/use-auth";
import { toast } from "sonner";
import { useNavigate } from "react-router";
import { PRIVATE_ROUTES } from "@/constants/routes";
import type { dto } from "@/generated/client";

export function useOrganizations(page = 1, limit = 10) {
  return useQuery({
    queryKey: ["organizations", page, limit],
    queryFn: () => getOrganizations({ page, limit }),
  });
}

export function useCreateOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: dto.CreateOrganizationRequest) =>
      createOrganization(request),

    onSuccess: () => {
      toast.success("Organization created", {
        description: "Your organization has been created successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
    },

    onError: (error) => {
      toast.error("Create failed", {
        description: error.message || "Unexpected error",
      });
    },
  });
}

export function useOrganization(organizationId: string) {
  return useQuery({
    queryKey: ["organization", organizationId],
    queryFn: () => getOrganization(organizationId),
    enabled: !!organizationId,
  });
}

export function useSwitchOrganization() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: organizations } = useOrganizations();

  return useMutation({
    mutationFn: (organizationId: string) => switchOrganization(organizationId),

    onMutate: async (organizationId: string) => {
      await queryClient.cancelQueries({ queryKey: ["me"] });
      const previousMe = queryClient.getQueryData<dto.MeResponse>(["me"]);
      queryClient.setQueryData<dto.MeResponse>(["me"], (old) => {
        if (!old?.session) return old;
        return {
          ...old,
          session: { ...old.session, active_organization_id: organizationId },
        };
      });
      return { previousMe };
    },

    onSuccess: async (_data, organizationId) => {
      const org = organizations?.organizations.find(
        (o) => o.id === organizationId,
      );
      const onboardingCompleted = org?.onboarding_completed ?? false;

      if (!onboardingCompleted) {
        toast.warning("Onboarding required", {
          description: "Please complete your organization setup.",
        });
        navigate(PRIVATE_ROUTES.ONBOARDING, { replace: true });
        return;
      }

      toast.success("Organization switched", {
        description: "You are now in the selected organization.",
      });
      navigate(PRIVATE_ROUTES.DASHBOARD, { replace: true });
    },

    onError: (error, _variables, context) => {
      if (context?.previousMe) {
        queryClient.setQueryData(["me"], context.previousMe);
      }
      toast.error("Switch failed", {
        description: error.message || "Unexpected error",
      });
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["me"] });
      queryClient.invalidateQueries({ queryKey: ["organization"] });
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
    },
  });
}

export function useUpdateOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      organizationId,
      request,
    }: {
      organizationId: string;
      request: dto.UpdateOrganizationRequest;
    }) => updateOrganization(organizationId, request),

    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["organization", variables.organizationId],
      });
      toast.success("Organization updated", {
        description: "Your organization settings have been saved.",
      });
    },

    onError: (error) => {
      toast.error("Update failed", {
        description: error.message || "Unexpected error",
      });
    },
  });
}

export function useUpdateOnboarding() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      organizationId,
      request,
    }: {
      organizationId: string;
      request: dto.UpdateOnboardingRequest;
    }) => updateOnboarding(organizationId, request),

    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["organization", variables.organizationId],
      });
    },

    onError: (error) => {
      toast.error("Onboarding update failed", {
        description: error.message || "Unexpected error",
      });
    },
  });
}

export function useActiveOrganization() {
  const { data: meData } = useMe();
  const activeOrgId = meData?.session?.active_organization_id ?? "";
  const { data: orgData, isLoading: orgLoading } = useOrganization(activeOrgId);
  const { data: orgsData, isLoading: orgsLoading } = useOrganizations();
  const org = orgData?.organization;

  return {
    organization: org
      ? {
          id: org.id,
          name: org.name,
          plan: org.plan,
          logoUrl: org.logo_url,
          onboarding_step: org.onboarding_step,
          onboarding_completed: org.onboarding_completed,
        }
      : undefined,
    organizations: (orgsData?.organizations ?? []).map((o) => ({
      id: o.id,
      name: o.name,
      logoUrl: o.logo_url,
    })),
    activeOrganizationId: activeOrgId || undefined,
    isLoading: orgLoading || orgsLoading,
  };
}

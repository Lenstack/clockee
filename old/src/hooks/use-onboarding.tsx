import { createServerApi } from "@/lib/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export const useUpdateOnboarding = (organizationId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      onboardingCompleted,
      onboardingStep,
    }: {
      onboardingCompleted: boolean;
      onboardingStep: number;
    }) => {
      const api = await createServerApi("private");
      return api.organizations.UpdateOnboarding(organizationId, {
        onboarding_completed: onboardingCompleted,
        onboarding_step: onboardingStep,
      });
    },

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
    },
  });
};

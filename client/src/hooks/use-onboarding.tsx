import { createServerApi } from "@/lib/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export const useNextOnboardingStep = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      organizationId,
      onboardingCompleted,
      onboardingStep,
    }: {
      organizationId: string;
      onboardingCompleted: boolean;
      onboardingStep: number;
    }) => {
      const api = await createServerApi("private");
      return api.authentication.UpdateOnboarding(organizationId, {
        onboarding_completed: onboardingCompleted,
        onboarding_step: onboardingStep,
      });
    },

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });
};

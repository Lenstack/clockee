import { createServerApi } from "@/lib/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export const useNextOnboardingStep = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      currentStep,
      isComplete,
    }: {
      currentStep: string;
      isComplete: boolean;
    }) => {
      const api = await createServerApi("private");
      // Complete onboarding step for organization
    },

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });
};

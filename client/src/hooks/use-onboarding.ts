import { useMemo } from "react";
import { OnboardingStep, type OnboardingStepConfig } from "@/types/onboarding";

export function useOnboardingSteps(): OnboardingStepConfig[] {
  return useMemo(
    () => [
      {
        step: OnboardingStep.PROFILE,
        title: "Clinic Profile",
        description: "Tell us about your clinic",
      },
      {
        step: OnboardingStep.LOCATION,
        title: "Location",
        description: "Where are you located?",
      },
      {
        step: OnboardingStep.SERVICES,
        title: "Services",
        description: "What services do you offer?",
      },
      {
        step: OnboardingStep.STAFF,
        title: "Team",
        description: "Who works at your clinic?",
      },
      {
        step: OnboardingStep.SCHEDULE,
        title: "Schedule",
        description: "Set your working hours",
      },
      {
        step: OnboardingStep.COMPLETE,
        title: "Complete",
        description: "You're all set!",
      },
    ],
    [],
  );
}

/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, type ReactNode } from "react";
import type { OnboardingStepConfig } from "@/types/onboarding";

interface OnboardingContextValue {
  currentStep: number;
  steps: OnboardingStepConfig[];
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

export function OnboardingProvider({
  children,
  currentStep,
  steps,
}: {
  children: ReactNode;
  currentStep: number;
  steps: OnboardingStepConfig[];
}) {
  return (
    <OnboardingContext.Provider value={{ currentStep, steps }}>
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboardingContext(): OnboardingContextValue {
  const ctx = useContext(OnboardingContext);
  if (!ctx) {
    return { currentStep: 1, steps: [] };
  }
  return ctx;
}

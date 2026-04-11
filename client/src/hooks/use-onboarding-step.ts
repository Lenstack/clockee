/**
 * Onboarding Step Hook
 *
 * Manages multi-step onboarding wizard state.
 */

"use client";

import { useState, useCallback } from "react";

export interface OnboardingStepConfig {
  /** Step identifier */
  id: string;
  /** Step title */
  title: string;
  /** Step description */
  description?: string;
}

export function useOnboardingStep(steps: OnboardingStepConfig[] = []) {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<Set<string>>(new Set());
  const [isComplete, setIsComplete] = useState(false);

  const currentStep = steps[currentStepIndex];
  const totalSteps = steps.length;
  const progress =
    totalSteps > 0 ? ((currentStepIndex + 1) / totalSteps) * 100 : 0;

  const nextStep = useCallback(() => {
    if (currentStep) {
      setCompletedSteps((prev) => new Set(prev).add(currentStep.id));
    }

    if (currentStepIndex < totalSteps - 1) {
      setCurrentStepIndex((prev) => prev + 1);
    } else {
      setIsComplete(true);
    }
  }, [currentStep, currentStepIndex, totalSteps]);

  const prevStep = useCallback(() => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex((prev) => prev - 1);
    }
  }, [currentStepIndex]);

  const goToStep = useCallback(
    (index: number) => {
      if (index >= 0 && index < totalSteps) {
        setCurrentStepIndex(index);
      }
    },
    [totalSteps],
  );

  const reset = useCallback(() => {
    setCurrentStepIndex(0);
    setCompletedSteps(new Set());
    setIsComplete(false);
  }, []);

  return {
    currentStep,
    currentStepIndex,
    totalSteps,
    progress,
    completedSteps,
    isComplete,
    nextStep,
    prevStep,
    goToStep,
    reset,
    canGoToStep: (index: number) => {
      // Can only go to steps that are completed or the next step
      if (index <= currentStepIndex) return true;
      if (index === currentStepIndex + 1) return true;
      return false;
    },
  };
}

export default useOnboardingStep;

/**
 * useOnboarding Hook
 * 
 * Phase 5: Placeholder implementation
 * Connects to onboarding store and provides step navigation
 * 
 * TODO: Replace mock implementation with real onboarding logic
 * TODO: Add API integration for saving progress
 */

import { useStore } from '@nanostores/react';
import { useCallback } from 'react';
import {
  $onboarding,
  $onboardingHydrated,
  $isOnboardingComplete,
  setOnboardingStep,
  nextOnboardingStep as nextStep,
  prevOnboardingStep as prevStep,
  setBusinessData,
  addService,
  setAvailabilityData,
  completeOnboarding,
  type OnboardingStep,
  type BusinessData,
  type ServiceData,
  type AvailabilityData,
} from '@/stores/onboarding.store';

/**
 * Onboarding hook return type
 */
export interface UseOnboardingReturn {
  /** Current step */
  currentStep: OnboardingStep;
  /** Current step index (0-based) */
  stepIndex: number;
  /** Whether onboarding is complete */
  completed: boolean;
  /** Whether onboarding state is loaded */
  isLoading: boolean;
  /** Business data collected so far */
  businessData?: BusinessData;
  /** Services added so far */
  services?: ServiceData[];
  /** Availability data collected so far */
  availability?: AvailabilityData;
  /** Go to a specific step */
  goToStep: (step: OnboardingStep) => void;
  /** Go to next step */
  nextStep: () => void;
  /** Go to previous step */
  prevStep: () => void;
  /** Save business data */
  saveBusinessData: (data: BusinessData) => void;
  /** Add a service */
  addService: (service: ServiceData) => void;
  /** Save availability data */
  saveAvailabilityData: (data: AvailabilityData) => void;
  /** Mark onboarding as complete */
  complete: () => void;
}

/**
 * Onboarding hook
 * 
 * Provides onboarding state and navigation methods
 * 
 * @returns Onboarding state and methods
 * 
 * TODO: Implement real onboarding flow
 * TODO: Add error handling and retry logic
 */
export const useOnboarding = (): UseOnboardingReturn => {
  const onboarding = useStore($onboarding);
  const isHydrated = useStore($onboardingHydrated);
  const completed = useStore($isOnboardingComplete);

  const goToStep = useCallback((step: OnboardingStep) => {
    setOnboardingStep(step);
  }, []);

  const nextStepAction = useCallback(() => {
    nextStep();
  }, []);

  const prevStepAction = useCallback(() => {
    prevStep();
  }, []);

  const saveBusinessDataAction = useCallback((data: BusinessData) => {
    setBusinessData(data);
  }, []);

  const addServiceAction = useCallback((service: ServiceData) => {
    addService(service);
  }, []);

  const saveAvailabilityDataAction = useCallback((data: AvailabilityData) => {
    setAvailabilityData(data);
  }, []);

  const completeAction = useCallback(() => {
    completeOnboarding();
  }, []);

  return {
    currentStep: onboarding.currentStep,
    stepIndex: onboarding.stepIndex,
    completed,
    isLoading: !isHydrated,
    businessData: onboarding.businessData,
    services: onboarding.services,
    availability: onboarding.availability,
    goToStep,
    nextStep: nextStepAction,
    prevStep: prevStepAction,
    saveBusinessData: saveBusinessDataAction,
    addService: addServiceAction,
    saveAvailabilityData: saveAvailabilityDataAction,
    complete: completeAction,
  };
};

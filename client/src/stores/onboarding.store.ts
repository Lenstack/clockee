/**
 * Onboarding Store
 * 
 * Phase 5: Placeholder implementation using Nanostores
 * Stores onboarding state with localStorage persistence
 * 
 * TODO: Replace mock data with real onboarding logic
 * TODO: Connect to backend onboarding endpoints
 */

import { persistentAtom } from '@nanostores/persistent';
import { computed } from 'nanostores';

/**
 * Onboarding step type
 */
export type OnboardingStep = 'business' | 'services' | 'availability' | 'subscription' | 'complete';

/**
 * Business information collected during onboarding
 */
export interface BusinessData {
  name: string;
  type: string;
  country: string;
}

/**
 * Service information collected during onboarding
 */
export interface ServiceData {
  name: string;
  duration: number; // in minutes
  price: number;
}

/**
 * Availability data collected during onboarding
 */
export interface AvailabilityData {
  template: string;
  days: number[]; // 0-6 (Sunday-Saturday)
  startTime: string;
  endTime: string;
}

/**
 * Onboarding state
 */
export interface OnboardingState {
  currentStep: OnboardingStep;
  stepIndex: number;
  completed: boolean;
  businessData?: BusinessData;
  services?: ServiceData[];
  availability?: AvailabilityData;
}

/**
 * Default onboarding steps
 */
export const ONBOARDING_STEPS: OnboardingStep[] = [
  'business',
  'services',
  'availability',
  'subscription',
  'complete',
];

/**
 * Initial onboarding state
 */
export const INITIAL_ONBOARDING_STATE: OnboardingState = {
  currentStep: 'business',
  stepIndex: 0,
  completed: false,
  businessData: undefined,
  services: undefined,
  availability: undefined,
};

/**
 * Onboarding state
 * Persisted to localStorage for step recovery
 * 
 * TODO: Implement real onboarding state management
 */
export const $onboarding = persistentAtom<OnboardingState>('onboarding', INITIAL_ONBOARDING_STATE, {
  encode: JSON.stringify,
  decode: JSON.parse,
});

/**
 * Whether onboarding has been hydrated from localStorage
 */
export const $onboardingHydrated = computed($onboarding, () => true);

/**
 * Whether onboarding is complete
 */
export const $isOnboardingComplete = computed(
  $onboarding,
  (state) => state.completed || state.currentStep === 'complete'
);

/**
 * Set onboarding step
 * 
 * @param step - The step to navigate to
 * 
 * TODO: Validate step transitions
 */
export function setOnboardingStep(step: OnboardingStep) {
  const current = $onboarding.get();
  const stepIndex = ONBOARDING_STEPS.indexOf(step);
  
  if (stepIndex === -1) {
    console.error('[OnboardingStore] Invalid step:', step);
    return;
  }
  
  $onboarding.set({
    ...current,
    currentStep: step,
    stepIndex,
  });
}

/**
 * Go to next step
 * 
 * TODO: Validate current step data before advancing
 */
export function nextOnboardingStep() {
  const current = $onboarding.get();
  const currentIndex = current.stepIndex;
  
  if (currentIndex >= ONBOARDING_STEPS.length - 1) {
    // Already at last step
    return;
  }
  
  const nextIndex = currentIndex + 1;
  const nextStep = ONBOARDING_STEPS[nextIndex];
  
  $onboarding.set({
    ...current,
    currentStep: nextStep,
    stepIndex: nextIndex,
  });
}

/**
 * Go to previous step
 */
export function prevOnboardingStep() {
  const current = $onboarding.get();
  const currentIndex = current.stepIndex;
  
  if (currentIndex <= 0) {
    // Already at first step
    return;
  }
  
  const prevIndex = currentIndex - 1;
  const prevStep = ONBOARDING_STEPS[prevIndex];
  
  $onboarding.set({
    ...current,
    currentStep: prevStep,
    stepIndex: prevIndex,
  });
}

/**
 * Set business data
 * 
 * @param data - Business information
 */
export function setBusinessData(data: BusinessData) {
  const current = $onboarding.get();
  $onboarding.set({
    ...current,
    businessData: data,
  });
}

/**
 * Add service to onboarding
 * 
 * @param service - Service data
 * 
 * TODO: Support multiple services
 */
export function addService(service: ServiceData) {
  const current = $onboarding.get();
  const services = current.services || [];
  
  $onboarding.set({
    ...current,
    services: [...services, service],
  });
}

/**
 * Set availability data
 * 
 * @param data - Availability information
 */
export function setAvailabilityData(data: AvailabilityData) {
  const current = $onboarding.get();
  $onboarding.set({
    ...current,
    availability: data,
  });
}

/**
 * Mark onboarding as complete
 * 
 * TODO: Call backend to finalize onboarding
 */
export function completeOnboarding() {
  const current = $onboarding.get();
  $onboarding.set({
    ...current,
    completed: true,
    currentStep: 'complete',
    stepIndex: ONBOARDING_STEPS.length - 1,
  });
}

/**
 * Reset onboarding state
 * 
 * TODO: Only allow reset from admin or in specific conditions
 */
export function resetOnboarding() {
  $onboarding.set(INITIAL_ONBOARDING_STATE);
}

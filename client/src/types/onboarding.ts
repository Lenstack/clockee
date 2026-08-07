export enum OnboardingStep {
  PROFILE = 1,
  LOCATION = 2,
  SERVICES = 3,
  STAFF = 4,
  SCHEDULE = 5,
  COMPLETE = 6,
}

export interface OnboardingStepConfig {
  step: OnboardingStep;
  title: string;
  description: string;
}

export interface OnboardingStepProps {
  organizationId: string;
  onNext: () => void;
  onBack: () => void;
  isFirst: boolean;
  isLast: boolean;
}

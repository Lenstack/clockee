import { useCallback, useMemo } from "react";
import { useNavigate } from "react-router";
import { useOnboardingSteps } from "@/hooks/use-onboarding";
import {
  useActiveOrganization,
  useUpdateOnboarding,
} from "@/hooks/use-organizations";
import { OnboardingProvider } from "@/contexts/onboarding-context";
import { OrganizationProfileStep } from "@/containers/onboarding/organization-profile-step";
import { LocationStep } from "@/containers/onboarding/location-step";
import { ServicesStep } from "@/containers/onboarding/services-step";
import { StaffStep } from "@/containers/onboarding/staff-step";
import { ScheduleStep } from "@/containers/onboarding/schedule-step";
import { CompleteStep } from "@/containers/onboarding/complete-step";
import { OnboardingStep } from "@/types/onboarding";
import { PRIVATE_ROUTES } from "@/constants/routes";
import { OnboardingPageSkeleton, OnboardingPageError } from "@/skeletons";

export function OnboardingPage() {
  const navigate = useNavigate();
  const steps = useOnboardingSteps();
  const { organization, activeOrganizationId, isLoading, isError } =
    useActiveOrganization();
  const { mutate: saveStep } = useUpdateOnboarding();

  const currentStepNumber = organization?.onboarding_step ?? 1;
  const currentIndex = useMemo(
    () =>
      Math.max(
        0,
        steps.findIndex((s) => s.step === currentStepNumber),
      ),
    [steps, currentStepNumber],
  );

  const handleNext = useCallback(() => {
    const nextIndex = currentIndex + 1;
    if (nextIndex >= steps.length) {
      navigate(PRIVATE_ROUTES.DASHBOARD, { replace: true });
      return;
    }
    const nextStep = steps[nextIndex];

    saveStep(
      {
        organizationId: activeOrganizationId!,
        request: {
          onboarding_completed: false,
          onboarding_step: nextStep.step,
        },
      },
      {
        onSuccess: () => {
          // Org cache invalidates → page re-renders with new step
        },
      },
    );
  }, [currentIndex, steps, navigate, saveStep, activeOrganizationId]);

  const handleBack = useCallback(() => {
    const prevIndex = currentIndex - 1;
    if (prevIndex < 0) return;
    const prevStep = steps[prevIndex];

    saveStep(
      {
        organizationId: activeOrganizationId!,
        request: {
          onboarding_completed: false,
          onboarding_step: prevStep.step,
        },
      },
      {},
    );
  }, [currentIndex, steps, saveStep, activeOrganizationId]);

  if (isLoading) {
    return <OnboardingPageSkeleton />;
  }

  if (isError || !activeOrganizationId) {
    return <OnboardingPageError />;
  }

  const isFirst = currentIndex === 0;
  const isLast = currentIndex >= steps.length - 1;

  const stepProps = {
    organizationId: activeOrganizationId,
    onNext: handleNext,
    onBack: handleBack,
    isFirst,
    isLast,
  };

  const renderStep = () => {
    const step = steps[currentIndex];
    switch (step?.step) {
      case OnboardingStep.PROFILE:
        return <OrganizationProfileStep {...stepProps} />;
      case OnboardingStep.LOCATION:
        return <LocationStep {...stepProps} />;
      case OnboardingStep.SERVICES:
        return <ServicesStep {...stepProps} />;
      case OnboardingStep.STAFF:
        return <StaffStep {...stepProps} />;
      case OnboardingStep.SCHEDULE:
        return <ScheduleStep {...stepProps} />;
      case OnboardingStep.COMPLETE:
        return <CompleteStep {...stepProps} />;
      default:
        return <OrganizationProfileStep {...stepProps} />;
    }
  };

  return (
    <OnboardingProvider currentStep={currentStepNumber} steps={steps}>
      {renderStep()}
    </OnboardingProvider>
  );
}

import { useCallback, useEffect, useRef } from "react";
import { useSearchParams } from "react-router";
import { $onboardingStep } from "@/stores/(onboarding)/onboarding.store";
import { useStore } from "@nanostores/react";

interface UseOnboardingStepOptions {
  paramKey?: string;
  defaultStep: string;
  replace?: boolean;
}

export function useOnboardingStep({
  paramKey = "step",
  defaultStep,
  replace = true,
}: UseOnboardingStepOptions) {
  const [searchParams, setSearchParams] = useSearchParams();
  const storeStep = useStore($onboardingStep);

  const urlStep = searchParams.get(paramKey) ?? defaultStep;

  const latestRef = useRef({
    paramKey,
    replace,
    setSearchParams,
  });

  latestRef.current.paramKey = paramKey;
  latestRef.current.replace = replace;
  latestRef.current.setSearchParams = setSearchParams;

  useEffect(() => {
    if (storeStep !== urlStep) {
      $onboardingStep.set(urlStep);
    }
  }, [urlStep, storeStep]);

  const setStep = useCallback((value: string) => {
    const { paramKey, replace, setSearchParams } = latestRef.current;

    $onboardingStep.set(value);

    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set(paramKey, value);
        return next;
      },
      { replace },
    );
  }, []);

  return {
    step: storeStep || urlStep,
    setStep,
  } as const;
}

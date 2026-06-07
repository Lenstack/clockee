import { Outlet } from "react-router";
import { OnboardingProgress } from "@/components/custom/onboarding-progress";
import { useOnboardingContext } from "@/contexts/onboarding-context";

export function OnboardingLayout() {
  const { currentStep, steps } = useOnboardingContext();

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-5xl bg-card rounded-2xl shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-[320px_1fr] border">
        <div className="hidden lg:block border-r border-border bg-card p-6">
          <div className="mb-6">
            <span className="text-sm font-semibold tracking-tight text-foreground">
              Clockee
            </span>
          </div>
          {steps.length > 0 && (
            <OnboardingProgress steps={steps} currentStep={currentStep} />
          )}
        </div>
        <div className="flex flex-col min-h-128 lg:min-h-160">
          <div className="flex-1 p-8 lg:p-12">
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  );
}

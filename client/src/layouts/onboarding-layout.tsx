/**
 * Onboarding Layout
 *
 * Onboarding flow layout with step indicator.
 * Phase 1: Placeholder implementation - step progress bar present, mocked steps
 *
 * Props:
 * - currentStep: Current step number (1-based)
 * - totalSteps: Total number of steps
 *
 * TODO: Connect to onboarding store in Phase 5
 */

import { Outlet } from "react-router";
import { AppHeader } from "@/components/business/app-header";
import { cn } from "@/lib/utils";

interface OnboardingLayoutProps {
  currentStep?: number;
  totalSteps?: number;
}

// TODO: Move to constants/onboarding.ts
const ONBOARDING_STEPS = [
  { id: 1, label: "Business Info" },
  { id: 2, label: "Services" },
  { id: 3, label: "Availability" },
  { id: 4, label: "Team" },
  { id: 5, label: "Review" },
];

export const OnboardingLayout = ({
  currentStep = 1,
  totalSteps = 5,
}: OnboardingLayoutProps) => {
  // TODO: Get step from onboarding store in Phase 5
  // TODO: Wrap with SubscriptionProvider in Phase 5

  return (
    <div className="min-h-screen">
      {/* TODO: Add OrgSwitcher when context is ready */}
      <AppHeader notifications credits>
        {/* TODO: Add <OrgSwitcher /> here in Phase 6 */}
      </AppHeader>
      <main className="pt-24 p-4">
        {/* Step Indicator */}
        <div className="mx-auto mb-8 max-w-2xl">
          <div className="relative">
            {/* Progress bar background */}
            <div className="absolute left-0 top-1/2 h-1 w-full -translate-y-1/2 rounded-full bg-muted" />

            {/* Active progress */}
            <div
              className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-primary transition-all duration-300"
              style={{
                width: `${((currentStep - 1) / (totalSteps - 1)) * 100}%`,
              }}
            />

            {/* Step dots and labels */}
            <div className="relative flex justify-between">
              {ONBOARDING_STEPS.map((step, index) => {
                const stepNum = index + 1;
                const isActive = stepNum === currentStep;
                const isCompleted = stepNum < currentStep;

                return (
                  <div key={step.id} className="flex flex-col items-center">
                    <div
                      className={cn(
                        "flex h-8 w-8 items-center justify-center rounded-full border-2 text-sm font-medium transition-all duration-300",
                        isActive &&
                          "border-primary bg-primary text-primary-foreground",
                        isCompleted &&
                          "border-primary bg-primary text-primary-foreground",
                        !isActive &&
                          !isCompleted &&
                          "border-muted bg-background text-muted-foreground",
                      )}
                    >
                      {isCompleted ? "✓" : stepNum}
                    </div>
                    <span
                      className={cn(
                        "mt-2 text-xs font-medium",
                        isActive || isCompleted
                          ? "text-foreground"
                          : "text-muted-foreground",
                      )}
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Step content */}
        <div className="mx-auto max-w-2xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

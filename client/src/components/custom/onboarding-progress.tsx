import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { CheckIcon } from "lucide-react";
import type { OnboardingStepConfig } from "@/types/onboarding";

interface OnboardingProgressProps {
  steps: OnboardingStepConfig[];
  currentStep: number;
}

export function OnboardingProgress({
  steps,
  currentStep,
}: OnboardingProgressProps) {
  return (
    <nav aria-label="Onboarding progress">
      <ul className="flex flex-col gap-0">
        {steps.map((step, index) => {
          const stepNumber = step.step;
          const isActive = stepNumber === currentStep;
          const isCompleted = stepNumber < currentStep;
          const isLast = index === steps.length - 1;

          return (
            <li key={step.step}>
              <div className="flex items-start gap-3 py-2">
                <Badge
                  variant={isActive ? "default" : isCompleted ? "default" : "outline"}
                  className={`mt-0.5 size-6 shrink-0 rounded-full p-0 flex items-center justify-center ${
                    isCompleted
                      ? "bg-primary text-primary-foreground"
                      : isActive
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                  }`}
                  aria-current={isActive ? "step" : undefined}
                >
                  {isCompleted ? (
                    <CheckIcon className="size-3" />
                  ) : (
                    <span className="text-[10px] font-semibold">
                      {stepNumber}
                    </span>
                  )}
                </Badge>

                <div className="flex flex-col min-w-0">
                  <span
                    className={`text-xs font-medium leading-tight ${
                      isActive
                        ? "text-foreground"
                        : isCompleted
                          ? "text-foreground"
                          : "text-muted-foreground"
                    }`}
                  >
                    {step.title}
                  </span>
                  <span className="text-[10px] leading-tight text-muted-foreground mt-0.5 line-clamp-1">
                    {step.description}
                  </span>
                </div>
              </div>

              {!isLast && <Separator className="ml-3 w-auto" />}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

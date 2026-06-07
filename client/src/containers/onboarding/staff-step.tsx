import { StaffForm } from "@/forms/onboarding/staff-form";
import type { OnboardingStepProps } from "@/types/onboarding";
import { Button } from "@/components/ui/button";
import { ArrowLeftIcon } from "lucide-react";

export function StaffStep({
  onNext,
  onBack,
  isFirst,
}: OnboardingStepProps) {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <div className="flex items-center gap-4">
          {!isFirst && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8"
              onClick={onBack}
              aria-label="Go back"
            >
              <ArrowLeftIcon className="size-4" />
            </Button>
          )}
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              Add your team
            </h1>
            <p className="text-sm text-muted-foreground">
              Let us know who works at your clinic. You can invite them to
              create accounts later.
            </p>
          </div>
        </div>
      </div>

      <StaffForm onSuccess={onNext} />
    </div>
  );
}

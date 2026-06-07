import { ServicesForm } from "@/forms/onboarding/services-form";
import type { OnboardingStepProps } from "@/types/onboarding";
import { Button } from "@/components/ui/button";
import { ArrowLeftIcon } from "lucide-react";

export function ServicesStep({
  organizationId,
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
              What services do you offer?
            </h1>
            <p className="text-sm text-muted-foreground">
              List the services your patients can book. You can add detailed
              pricing and duration later.
            </p>
          </div>
        </div>
      </div>

      <ServicesForm organizationId={organizationId} onSuccess={onNext} />
    </div>
  );
}

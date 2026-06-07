import { LocationForm } from "@/forms/onboarding/location-form";
import type { OnboardingStepProps } from "@/types/onboarding";
import { Button } from "@/components/ui/button";
import { ArrowLeftIcon } from "lucide-react";

export function LocationStep({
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
              Where are you located?
            </h1>
            <p className="text-sm text-muted-foreground">
              Your patients need to find you. Set your clinic's location and
              contact info.
            </p>
          </div>
        </div>
      </div>

      <LocationForm
        organizationId={organizationId}
        onSuccess={onNext}
      />
    </div>
  );
}

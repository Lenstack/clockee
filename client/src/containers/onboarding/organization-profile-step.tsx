import { OrganizationProfileForm } from "@/forms/onboarding/organization-profile-form";
import type { OnboardingStepProps } from "@/types/onboarding";

export function OrganizationProfileStep({
  organizationId,
  onNext,
}: OnboardingStepProps) {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">
          Welcome to Clockee
        </h1>
        <p className="text-sm text-muted-foreground">
          Let's start with the basics. Tell us about your clinic.
        </p>
      </div>

      <OrganizationProfileForm
        organizationId={organizationId}
        onSuccess={onNext}
      />
    </div>
  );
}

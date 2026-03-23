import { Step, Steps } from "@/components/steps";
import { Button } from "@/components/ui/button";
import { useSession } from "@/contexts/session-context";
import { CreateAvailabilityForm } from "@/forms/(onboarding)/availability";
import { CreateBusinessForm } from "@/forms/(onboarding)/business";
import { CreateServiceForm } from "@/forms/(onboarding)/services";
import { useUpdateOnboarding } from "@/hooks/use-onboarding";
import {
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
} from "lucide-react";
import { useState } from "react";

export const OnboardingPage = () => {
  const { currentOrganizationId } = useSession();
  if (!currentOrganizationId) return null;

  const { mutate: updateOnboarding } = useUpdateOnboarding(
    currentOrganizationId,
  );
  const [currentStep] = useState(0);

  const steps = [
    {
      id: "business",
      icon: <Building2 className={"w-4 h-4"} />,
      value: "business",
      label: "Business",
      description: "Add your business details",
      content: <CreateBusinessForm />,
      isOptional: false,
    },
    {
      id: "services",
      icon: <Briefcase className={"w-4 h-4"} />,
      value: "services",
      label: "Services",
      description: "Add your services",
      content: <CreateServiceForm />,
      isOptional: false,
    },
    {
      id: "availability",
      icon: <CalendarClock className={"w-4 h-4"} />,
      value: "availability",
      label: "Availability",
      description: "Set your availability",
      content: <CreateAvailabilityForm />,
      isOptional: false,
    },
    {
      id: "complete",
      icon: <CheckCircle2 className={"w-4 h-4"} />,
      value: "complete",
      label: "Complete",
      description: "Review and submit",
      content: <div>complete</div>,
      isOptional: false,
    },
  ];

  return (
    <div>
      <div>
        <Steps currentStep={currentStep} orientation="vertical">
          {steps.map((step, index) => (
            <Step
              key={index}
              title={step.label}
              description={step.description}
              icon={step.icon}
            />
          ))}
        </Steps>
      </div>
      <div>{steps[currentStep]?.content}</div>
      <div>
        <Button
          onClick={() =>
            updateOnboarding({
              onboardingCompleted: true,
              onboardingStep: currentStep,
            })
          }
        >
          Complete
        </Button>
      </div>
    </div>
  );
};

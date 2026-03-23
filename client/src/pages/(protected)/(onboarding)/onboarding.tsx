import { Step, Steps } from "@/components/steps";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
      icon: <Building2 className="w-4 h-4" />,
      title: "Business",
      description: "Add your business details",
      content: <CreateBusinessForm />,
    },
    {
      id: "services",
      icon: <Briefcase className="w-4 h-4" />,
      title: "Services",
      description: "Add your services",
      content: <CreateServiceForm />,
    },
    {
      id: "availability",
      icon: <CalendarClock className="w-4 h-4" />,
      title: "Availability",
      description: "Set your availability",
      content: <CreateAvailabilityForm />,
    },
    {
      id: "complete",
      icon: <CheckCircle2 className="w-4 h-4" />,
      title: "Complete",
      description: "Review and submit",
      content: <div>complete</div>,
    },
  ];

  return (
    <div className="flex flex-col lg:flex-row gap-8 p-4 lg:p-8">
      <div className="lg:w-64 shrink-0">
        <Steps
          currentStep={currentStep}
          orientation="vertical"
          className="lg:sticky lg:top-8"
        >
          {steps.map((step, index) => (
            <Step
              key={index}
              title={step.title}
              description={step.description}
              icon={step.icon}
            />
          ))}
        </Steps>
      </div>

      <div className="flex-1">
        <Card>
          <CardHeader>
            <CardTitle>{steps[currentStep]?.title}</CardTitle>
            <CardDescription>{steps[currentStep]?.description}</CardDescription>
          </CardHeader>
          <CardContent>{steps[currentStep]?.content}</CardContent>
        </Card>
      </div>
    </div>
  );
};

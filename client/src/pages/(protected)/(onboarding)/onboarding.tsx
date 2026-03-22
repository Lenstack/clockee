import { Step, Steps } from "@/components/steps";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CreateAvailabilityForm } from "@/forms/(onboarding)/availability";
import { CreateBusinessForm } from "@/forms/(onboarding)/business";
import { CreateServiceForm } from "@/forms/(onboarding)/services";
import {
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
} from "lucide-react";
import { useState } from "react";

export const OnboardingPage = () => {
  const [currentStep, setCurrentStep] = useState(0);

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
    <div className="flex flex-col gap-4 p-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{steps[currentStep]?.label}</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-6 gap-16">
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
          <div className="col-span-4">{steps[currentStep]?.content}</div>
        </CardContent>
        <CardFooter className="flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
            disabled={currentStep === 0}
          >
            Previous
          </Button>
          <Button
            size="sm"
            onClick={() => setCurrentStep(Math.min(3, currentStep + 1))}
            disabled={currentStep === 4}
          >
            {currentStep === 3 ? "Finish" : "Next"}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
};

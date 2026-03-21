import { Step, Steps } from "@/components/steps";
import {
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
} from "lucide-react";
import { useNavigate } from "react-router";
import { useState } from "react";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const OnboardingPage = () => {
  const [currentStep, setCurrentStep] = useState(1);
  const navigate = useNavigate();

  const onboardingSteps = [
    {
      id: "business",
      icon: <Building2 className={"w-4 h-4"} />,
      value: "business",
      label: "Business",
      content: <div>business</div>,
      isOptional: false,
    },
    {
      id: "services",
      icon: <Briefcase className={"w-4 h-4"} />,
      value: "services",
      label: "Services",
      content: <div>services</div>,
      isOptional: false,
    },
    {
      id: "availability",
      icon: <CalendarClock className={"w-4 h-4"} />,
      value: "availability",
      label: "Availability",
      content: <div>availability</div>,
      isOptional: false,
    },
    {
      id: "complete",
      icon: <CheckCircle2 className={"w-4 h-4"} />,
      value: "complete",
      label: "Complete",
      content: <div>complete</div>,
      isOptional: false,
    },
  ];

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-col gap-4 p-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Default Horizontal</CardTitle>
          </CardHeader>
          <CardContent>
            <Steps currentStep={currentStep}>
              <Step title="Account" description="Create your account" />
              <Step title="Profile" description="Setup your profile" />
              <Step title="Billing" description="Add payment method" />
              <Step title="Complete" description="Review and submit" />
            </Steps>
            <div className="mt-6"></div>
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
              onClick={() => setCurrentStep(Math.min(4, currentStep + 1))}
              disabled={currentStep === 4}
            >
              Next
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
};

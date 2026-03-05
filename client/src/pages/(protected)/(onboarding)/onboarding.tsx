import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
} from "lucide-react";
import { useNavigate } from "react-router";

export const OnboardingPage = () => {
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
      <div className="flex items-center justify-start">
        <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
          Go Back
        </Button>
      </div>
    </div>
  );
};

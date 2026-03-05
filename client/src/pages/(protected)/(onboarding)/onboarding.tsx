import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTabParam } from "@/hooks/use-tab-param";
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
  const { tabValue, onTabValueChange } = useTabParam({
    defaultTab: "business",
  });

  const onboardingSteps = [
    {
      icon: <Building2 className={"w-4 h-4"} />,
      value: "business",
      label: "Business",
      content: <div>business</div>,
    },
    {
      icon: <Briefcase className={"w-4 h-4"} />,
      value: "services",
      label: "Services",
      content: <div>services</div>,
    },
    {
      icon: <CalendarClock className={"w-4 h-4"} />,
      value: "availability",
      label: "Availability",
      content: <div>availability</div>,
    },
    {
      icon: <CheckCircle2 className={"w-4 h-4"} />,
      value: "complete",
      label: "Complete",
      content: <div>complete</div>,
    },
  ];

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex items-center justify-start">
        <Button variant="outline" size="icon-sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
      </div>
      <div>
        <Tabs
          value={tabValue}
          onValueChange={onTabValueChange}
          orientation="vertical"
        >
          <TabsList>
            {onboardingSteps.map((step) => (
              <TabsTrigger key={step.value} value={step.value}>
                {step.icon}
                {step.label}
              </TabsTrigger>
            ))}
          </TabsList>
          {onboardingSteps.map((step) => (
            <TabsContent key={step.value} value={step.value}>
              {step.content}
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </div>
  );
};

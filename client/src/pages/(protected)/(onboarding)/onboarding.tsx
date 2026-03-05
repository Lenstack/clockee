import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router";

export const OnboardingPage = () => {
  const navigate = useNavigate();

  const onboardingSteps = [
    { value: "account", label: "Account", content: <div></div> },
    { value: "password", label: "Password", content: <div></div> },
    { value: "notifications", label: "Notifications", content: <div></div> },
  ];

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex items-center justify-start">
        <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
          Go back
        </Button>
      </div>
      <div>
        <Tabs defaultValue="account" orientation="vertical">
          <TabsList>
            {onboardingSteps.map((step) => (
              <TabsTrigger key={step.value} value={step.value}>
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

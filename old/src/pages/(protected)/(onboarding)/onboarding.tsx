import { Step, Steps } from "@/components/steps";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CreateAvailabilityForm } from "@/forms/(onboarding)/availability";
import { CreateBusinessForm } from "@/forms/(onboarding)/business";
import { CreateServiceForm } from "@/forms/(onboarding)/services";
import { useUpdateOnboarding } from "@/hooks/use-onboarding";
import { useOnboardingStep } from "@/hooks/use-onboarding-step";
import {
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  PartyPopper,
  Sprout,
} from "lucide-react";
import { $currentOrganizationId } from "@/stores/(organization)/organization.store";
import { useStore } from "@nanostores/react";

export const OnboardingPage = () => {
  const { step, setStep } = useOnboardingStep({
    defaultStep: "business",
  });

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
      id: "subscription",
      icon: <Sprout className="w-4 h-4" />,
      title: "Subscription",
      description: "Choose your subscription plan",
      content: <div />,
    },
    {
      id: "complete",
      icon: <PartyPopper className="w-4 h-4" />,
      title: "Complete",
      description: "We're all set! You can now start using Clockee.",
      content: <CompleteStep />,
    },
  ];

  const currentStep = steps.findIndex((s) => s.id === step);

  return (
    <div className="flex flex-col lg:flex-row gap-8 p-4 lg:p-8">
      <div className="lg:w-64 shrink-0">
        <Steps
          currentStep={currentStep}
          orientation="vertical"
          className="lg:sticky lg:top-8"
        >
          {steps.map((s) => (
            <Step
              key={s.id}
              title={s.title}
              description={s.description}
              icon={s.icon}
              onClick={() => setStep(s.id)}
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

const CompleteStep = () => {
  const currentOrganizationId = useStore($currentOrganizationId);
  const { mutate: updateOnboarding } = useUpdateOnboarding(
    currentOrganizationId,
  );

  return (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      <div className="mb-6">
        <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto" />
      </div>
      <h3 className="text-xl font-semibold mb-2">You're All Set!</h3>
      <p className="text-muted-foreground mb-6 max-w-md">
        Your business has been configured with your details, services, and
        availability. You can now start accepting bookings and manage your
        schedule.
      </p>
      <Button
        onClick={() =>
          updateOnboarding({ onboardingCompleted: true, onboardingStep: 0 })
        }
        size="lg"
      >
        Go to Dashboard
      </Button>
    </div>
  );
};

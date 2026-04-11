/**
 * Onboarding Page
 * 
 * Phase 5: Onboarding Flow - Main Page
 * Migrated from: /old/src/pages/(protected)/(onboarding)/onboarding.tsx
 * 
 * Multi-step wizard with progress indicator
 * Composes business, services, and availability forms
 */

import { useOnboarding } from '@/hooks/use-onboarding';
import { BusinessForm } from '@/forms/onboarding/business-form';
import { ServicesForm } from '@/forms/onboarding/services-form';
import { AvailabilityForm } from '@/forms/onboarding/availability-form';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  PartyPopper,
  Sprout,
} from 'lucide-react';

type OnboardingStep = 'business' | 'services' | 'availability' | 'subscription' | 'complete';

interface StepConfig {
  id: OnboardingStep;
  icon: React.ReactNode;
  title: string;
  description: string;
  content: React.ReactNode;
}

/**
 * Onboarding Page Component
 * 
 * Main onboarding wizard page
 * Displays current step form based on onboarding state
 */
export const OnboardingPage = () => {
  const { currentStep, goToStep } = useOnboarding();

  const steps: StepConfig[] = [
    {
      id: 'business',
      icon: <Building2 className="w-4 h-4" />,
      title: 'Business',
      description: 'Add your business details',
      content: <BusinessForm />,
    },
    {
      id: 'services',
      icon: <Briefcase className="w-4 h-4" />,
      title: 'Services',
      description: 'Add your services',
      content: <ServicesForm />,
    },
    {
      id: 'availability',
      icon: <CalendarClock className="w-4 h-4" />,
      title: 'Availability',
      description: 'Set your availability',
      content: <AvailabilityForm />,
    },
    {
      id: 'subscription',
      icon: <Sprout className="w-4 h-4" />,
      title: 'Subscription',
      description: 'Choose your subscription plan',
      content: <div />,
    },
    {
      id: 'complete',
      icon: <PartyPopper className="w-4 h-4" />,
      title: 'Complete',
      description: "We're all set! You can now start using Clockee.",
      content: <CompleteStep />,
    },
  ];

  const currentStepIndex = steps.findIndex((s) => s.id === currentStep);
  const activeStep = steps[currentStepIndex] || steps[0];

  return (
    <div className="flex flex-col lg:flex-row gap-8 p-4 lg:p-8">
      {/* Step Progress Sidebar */}
      <div className="lg:w-64 shrink-0">
        <div className="lg:sticky lg:top-8">
          <div className="space-y-4">
            {steps.map((step, index) => {
              const isActive = step.id === currentStep;
              const isCompleted = index < currentStepIndex;
              
              return (
                <button
                  key={step.id}
                  onClick={() => goToStep(step.id)}
                  disabled={index > currentStepIndex && step.id !== 'complete'}
                  className="flex items-start gap-3 w-full text-left group"
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-300 ${
                      isActive || isCompleted
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-muted bg-background text-muted-foreground'
                    }`}
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      step.icon
                    )}
                  </div>
                  <div className="flex-1">
                    <p
                      className={`text-sm font-medium ${
                        isActive || isCompleted
                          ? 'text-foreground'
                          : 'text-muted-foreground'
                      }`}
                    >
                      {step.title}
                    </p>
                    <p
                      className={`text-xs ${
                        isActive || isCompleted
                          ? 'text-muted-foreground'
                          : 'text-muted-foreground'
                      }`}
                    >
                      {step.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Step Content */}
      <div className="flex-1">
        <Card>
          <CardHeader>
            <CardTitle>{activeStep.title}</CardTitle>
            <CardDescription>{activeStep.description}</CardDescription>
          </CardHeader>
          <CardContent>{activeStep.content}</CardContent>
        </Card>
      </div>
    </div>
  );
};

/**
 * Complete Step Component
 * 
 * Final step of onboarding - success message
 * Redirects to dashboard when clicked
 */
const CompleteStep = () => {
  const { complete } = useOnboarding();

  const handleComplete = () => {
    // TODO: Call API to mark onboarding as complete
    // await completeOnboarding(organizationId);
    complete();
    // TODO: Navigate to dashboard
    // window.location.href = '/dashboard';
  };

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
        onClick={handleComplete}
        size="lg"
      >
        Go to Dashboard
      </Button>
    </div>
  );
};

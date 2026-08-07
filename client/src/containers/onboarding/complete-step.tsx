import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircleIcon, SparklesIcon } from "lucide-react";
import { useUpdateOnboarding } from "@/hooks/use-organizations";
import type { OnboardingStepProps } from "@/types/onboarding";

export function CompleteStep({
  organizationId,
  onNext,
}: OnboardingStepProps) {
  const { mutate: completeOnboarding, isPending } = useUpdateOnboarding();

  function handleFinish() {
    completeOnboarding(
      {
        organizationId,
        request: {
          onboarding_completed: true,
          onboarding_step: 6,
        },
      },
      {
        onSuccess: () => {
          onNext();
        },
      },
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-center text-center gap-3 pt-4">
        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
          <SparklesIcon className="size-6 text-primary" />
        </div>
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">
            You're all set!
          </h1>
          <p className="text-sm text-muted-foreground max-w-sm">
            Your clinic is ready to go. Here's a quick recap of what you can do
            next.
          </p>
        </div>
      </div>

      <div className="grid gap-2">
        {[
          "Set up your services with duration and pricing",
          "Invite your team members to create accounts",
          "Configure your public booking page",
          "Customize your clinic's branding",
        ].map((item) => (
          <Card key={item} className="shadow-none">
            <CardHeader className="p-3">
              <div className="flex items-center gap-3">
                <CheckCircleIcon className="size-4 text-primary shrink-0" />
                <CardDescription className="text-sm mb-0">
                  {item}
                </CardDescription>
              </div>
            </CardHeader>
          </Card>
        ))}
      </div>

      <Card className="bg-primary/5 border-primary/20 shadow-none">
        <CardHeader className="p-4">
          <div className="flex items-start gap-3">
            <Badge variant="default" className="mt-0.5 shrink-0">
              AI
            </Badge>
            <div>
              <CardTitle className="text-sm">
                Your AI agent is ready
              </CardTitle>
              <CardDescription className="text-xs mt-1">
                Clockee's AI can handle bookings, answer patient questions, and
                send follow-ups automatically.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
      </Card>

      <Button
        type="button"
        className="w-full"
        size="lg"
        disabled={isPending}
        onClick={handleFinish}
      >
        {isPending ? "Finishing setup..." : "Go to Dashboard"}
      </Button>
    </div>
  );
}

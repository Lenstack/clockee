import { Settings, CalendarCheck, TrendingUp } from "lucide-react";

const steps = [
  {
    number: "1",
    icon: Settings,
    title: "Set Up Your Business",
    description:
      "Create your organization, add services, locations, and staff. Our onboarding wizard guides you through every step.",
  },
  {
    number: "2",
    icon: CalendarCheck,
    title: "Start Accepting Bookings",
    description:
      "Share your booking page, enable online scheduling, and let customers book 24/7. AI agents handle the rest.",
  },
  {
    number: "3",
    icon: TrendingUp,
    title: "Watch Your Business Grow",
    description:
      "Track analytics, collect payments, engage customers via messaging, and scale with confidence.",
  },
];

export const HowItWorksContainer = () => {
  return (
    <section id="how-it-works" className="bg-muted/50 px-6 py-16 lg:px-8 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="mb-12 text-center lg:mb-16">
          <h2 className="text-3xl font-semibold tracking-tight text-foreground lg:text-4xl">
            Get started in minutes, not months
          </h2>
        </div>

        <div className="grid gap-8 sm:grid-cols-3 lg:gap-12">
          {steps.map((step, index) => (
            <div key={step.number} className="relative text-center">
              {index < steps.length - 1 && (
                <div className="absolute top-8 left-[calc(50%+2rem)] hidden h-px w-[calc(100%-4rem)] border-t-2 border-dashed border-border sm:block" />
              )}
              <div className="relative mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-primary text-xl font-bold text-primary-foreground">
                {step.number}
              </div>
              <step.icon className="mx-auto mb-3 size-6 text-muted-foreground" />
              <h3 className="mb-2 text-lg font-semibold text-foreground">{step.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

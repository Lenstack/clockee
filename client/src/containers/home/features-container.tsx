import {
  Calendar,
  Bot,
  MessageSquare,
  Users,
  CreditCard,
  BarChart3,
} from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";

const features = [
  {
    icon: Calendar,
    title: "Smart Scheduling",
    description:
      "Appointments, recurring patterns, availability management, and booking pages — all automated.",
  },
  {
    icon: Bot,
    title: "AI Agents",
    description:
      "Gemini-powered assistants that handle bookings, answer questions, and analyze your scheduling patterns.",
  },
  {
    icon: MessageSquare,
    title: "Multi-Channel Messaging",
    description:
      "Reach customers on WhatsApp, Telegram, Instagram, and Messenger — all from one inbox.",
  },
  {
    icon: Users,
    title: "Team Management",
    description:
      "Roles, permissions, staff pools, and schedules. Keep your team organized and accountable.",
  },
  {
    icon: CreditCard,
    title: "Payments & Billing",
    description:
      "Stripe integration for subscriptions, invoices, and payments. Get paid on time, every time.",
  },
  {
    icon: BarChart3,
    title: "Analytics & Insights",
    description:
      "Track bookings, revenue, customer trends, and staff performance in real-time.",
  },
];

export const FeaturesContainer = () => {
  return (
    <section id="features" className="px-6 py-16 lg:px-8 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="mb-12 text-center lg:mb-16">
          <h2 className="text-3xl font-semibold tracking-tight text-foreground lg:text-4xl">
            Everything you need to run your business
          </h2>
          <p className="mt-4 text-base text-muted-foreground lg:text-lg">
            One platform for scheduling, communication, and growth
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <Card key={feature.title} className="py-6 transition-shadow hover:shadow-md">
              <CardHeader className="gap-3">
                <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10">
                  <feature.icon className="size-5 text-primary" />
                </div>
                <CardTitle className="text-base font-semibold">{feature.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-sm leading-relaxed">
                  {feature.description}
                </CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
};

import { Link } from "react-router";
import { Check, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { PUBLIC_ROUTES } from "@/constants/routes";

const plans = [
  {
    name: "Starter",
    price: "$0",
    period: "/mo",
    description: "For solo entrepreneurs getting started",
    highlighted: false,
    features: [
      "1 location",
      "1 staff member",
      "50 appointments/mo",
      "Basic scheduling",
      "Email support",
    ],
    cta: "Get Started",
    ctaVariant: "outline" as const,
  },
  {
    name: "Professional",
    price: "$29",
    period: "/mo",
    description: "For growing businesses",
    highlighted: true,
    badge: "Most Popular",
    features: [
      "Unlimited locations",
      "10 staff members",
      "500 appointments/mo",
      "AI Agents",
      "Multi-channel messaging",
      "Custom booking pages",
      "Priority support",
    ],
    cta: "Start Free Trial",
    ctaVariant: "default" as const,
  },
  {
    name: "Business",
    price: "$79",
    period: "/mo",
    description: "For established teams",
    highlighted: false,
    features: [
      "Everything in Professional",
      "Unlimited staff",
      "Unlimited appointments",
      "API access",
      "Custom integrations",
      "Dedicated support",
    ],
    cta: "Start Free Trial",
    ctaVariant: "outline" as const,
  },
];

export const PricingContainer = () => {
  return (
    <section id="pricing" className="px-6 py-16 lg:px-8 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="mb-12 text-center lg:mb-16">
          <h2 className="text-3xl font-semibold tracking-tight text-foreground lg:text-4xl">
            Simple, transparent pricing
          </h2>
          <p className="mt-4 text-base text-muted-foreground lg:text-lg">
            Start free. Scale as you grow.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
          {plans.map((plan) => (
            <Card
              key={plan.name}
              className={`relative py-6 ${
                plan.highlighted
                  ? "ring-2 ring-primary"
                  : ""
              }`}
            >
              {plan.badge && (
                <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full">
                  {plan.badge}
                </Badge>
              )}
              <CardHeader className="gap-2">
                <CardTitle className="text-lg font-semibold">{plan.name}</CardTitle>
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-bold text-foreground">{plan.price}</span>
                  <span className="text-sm text-muted-foreground">{plan.period}</span>
                </div>
                <CardDescription className="text-sm">{plan.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-2.5 text-sm text-foreground">
                      <Check className="size-4 shrink-0 text-primary" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter>
                <Link to={PUBLIC_ROUTES.SIGN_UP} className="w-full">
                  <Button
                    variant={plan.ctaVariant}
                    className="w-full rounded-full"
                  >
                    {plan.cta}
                    <ArrowRight className="ml-1 size-4" />
                  </Button>
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
};

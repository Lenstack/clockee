/**
 * Pricing Container
 *
 * Phase 3: Migrated from old/src/containers/home/pricing.tsx
 * Landing page pricing section
 *
 * TODO: Update with real pricing data
 */

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Check } from "lucide-react";

const PLANS = [
  {
    name: "Starter",
    price: "$29",
    description: "Perfect for small businesses",
    features: [
      "1 AI Agent",
      "100 conversations/month",
      "Basic analytics",
      "Email support",
    ],
  },
  {
    name: "Professional",
    price: "$79",
    description: "For growing businesses",
    features: [
      "3 AI Agents",
      "1000 conversations/month",
      "Advanced analytics",
      "Priority support",
      "Custom integrations",
    ],
    popular: true,
  },
  {
    name: "Enterprise",
    price: "$199",
    description: "For large organizations",
    features: [
      "Unlimited AI Agents",
      "Unlimited conversations",
      "Custom analytics",
      "24/7 support",
      "Dedicated account manager",
      "SLA guarantee",
    ],
  },
];

/**
 * Pricing container component
 *
 * Displays pricing plans
 */
export const PricingContainer = () => {
  return (
    <section className="py-16 md:py-32">
      <div className="text-center">
        <h2 className="text-4xl font-semibold lg:text-5xl">
          Simple, Transparent Pricing
        </h2>
        <p className="mt-4 text-muted-foreground">
          Choose the plan that fits your business needs
        </p>
      </div>
      <div className="mx-auto mt-12 max-w-5xl px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          {PLANS.map((plan, index) => (
            <Card
              key={index}
              className={`relative flex flex-col ${
                plan.popular ? "border-primary shadow-lg" : ""
              }`}
            >
              {plan.popular && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 rounded-full bg-primary px-4 py-1 text-sm text-primary-foreground">
                  Most Popular
                </div>
              )}
              <CardHeader className="text-center">
                <CardTitle className="text-2xl">{plan.name}</CardTitle>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex-1">
                <div className="text-center">
                  <span className="text-4xl font-bold">{plan.price}</span>
                  <span className="text-muted-foreground">/month</span>
                </div>
                <ul className="mt-8 space-y-4">
                  {plan.features.map((feature, fIndex) => (
                    <li key={fIndex} className="flex items-center gap-3">
                      <Check className="h-5 w-5 text-green-500" />
                      <span className="text-sm">{feature}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter>
                <Button
                  className="w-full"
                  variant={plan.popular ? "default" : "outline"}
                >
                  Get Started
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
};

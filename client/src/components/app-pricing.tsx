import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { PRIVATE_ROUTES } from "@/constants/routes";
import { BadgeCheck } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

interface PricingFeature {
  text: string;
}

export interface PricingPlan {
  id: string;
  name: string;
  price: {
    monthly: number;
    yearly: number;
  };
  description: string;
  features: PricingFeature[];
  buttonText?: string;
  isPopular?: boolean;
  isHighlighted?: boolean;
  discount?: {
    monthly?: number;
    yearly?: number;
  };
  trial?: {
    enabled: boolean;
    days: number;
  };
}

interface PricingProps {
  title?: string;
  subtitle?: string;
  plans?: PricingPlan[];
  onSubscribe?: (planId: string, trialDays?: number) => void;
}

const defaultPlans: PricingPlan[] = [
  {
    id: "basic",
    name: "BASIC",
    price: { monthly: 19.99, yearly: 149.99 },
    description:
      "Access all products and participate in community repositories.",
    features: [
      { text: "1 year access" },
      { text: "Access all products" },
      { text: "New repositories added bi-weekly" },
      { text: "Propose & Vote on new products added" },
    ],
    trial: {
      enabled: true,
      days: 7,
    },
    buttonText: "Start Free Trial",
  },
  {
    id: "professional",
    name: "PROFESSIONAL",
    price: { monthly: 49.99, yearly: 399.99 },
    description: "Get your own theme and support product development.",
    features: [
      { text: "1 year access" },
      { text: "Access all products" },
      { text: "New repositories added bi-weekly" },
      { text: "Propose & Vote on new products added" },
      { text: "AI support" },
    ],
    buttonText: "Start Free Trial",
    isHighlighted: true,
    discount: { monthly: 5, yearly: 15 },
    trial: {
      enabled: true,
      days: 7,
    },
  },
  {
    id: "enterprise",
    name: "ENTERPRISE",
    price: { monthly: 99.99, yearly: 799.99 },
    description:
      "We all love to cooperate, make sure to gift this to your team.",
    features: [
      { text: "1 year access" },
      { text: "Access all products" },
      { text: "New repositories added bi-weekly" },
      { text: "Propose & Vote on new products added" },
      { text: "AI support" },
      { text: "Priority support" },
      { text: "SLA 99.9% uptime" },
    ],
    buttonText: "Start Free Trial",
    discount: { monthly: 10, yearly: 30 },
    trial: {
      enabled: true,
      days: 14,
    },
  },
];

export const AppPricing = ({
  title,
  subtitle,
  plans = defaultPlans,
  onSubscribe,
}: PricingProps) => {
  const [billingPeriod, setBillingPeriod] = useState<"monthly" | "yearly">(
    "monthly",
  );

  const handleToggle = (value: string) => {
    if (value) {
      setBillingPeriod(value as "monthly" | "yearly");
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        {title && subtitle && (
          <div>
            <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
              {title}
            </h2>
            <p className="text-muted-foreground mt-2">{subtitle}</p>
          </div>
        )}

        <ToggleGroup
          variant="outline"
          type="single"
          value={billingPeriod}
          onValueChange={handleToggle}
        >
          <ToggleGroupItem value="monthly">Monthly</ToggleGroupItem>

          <ToggleGroupItem value="yearly">
            Yearly
            <span className="ml-2 text-xs text-emerald-600">
              Save up to 30%
            </span>
          </ToggleGroupItem>
        </ToggleGroup>
      </section>

      <section className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border items-stretch">
          {plans.map((plan) => {
            const basePrice = plan.price[billingPeriod];
            const discount = plan.discount?.[billingPeriod] ?? 0;

            const finalPrice =
              discount > 0 ? basePrice * (1 - discount / 100) : basePrice;

            const saved = basePrice - finalPrice;

            return (
              <div
                key={plan.id}
                className={`relative flex flex-col p-4 ${
                  plan.isHighlighted ? "bg-primary/5" : ""
                }`}
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2 min-h-6 flex-wrap">
                    <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      {plan.name}
                    </span>

                    {discount > 0 && (
                      <Badge>
                        <BadgeCheck className="mr-1 h-3 w-3" />
                        {discount}% Off
                      </Badge>
                    )}

                    {plan.trial?.enabled && (
                      <Badge
                        variant="outline"
                        className="border-emerald-500 text-emerald-600"
                      >
                        {plan.trial.days}-day Free Trial
                      </Badge>
                    )}

                    {plan.isPopular && (
                      <Badge
                        variant="outline"
                        className="text-primary border-primary/50"
                      >
                        Most Popular
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-col gap-1 min-h-12">
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-bold">
                        ${finalPrice.toFixed(2)}
                      </span>

                      {discount > 0 && (
                        <span className="text-sm line-through text-muted-foreground">
                          ${basePrice.toFixed(2)}
                        </span>
                      )}
                    </div>

                    {discount > 0 && (
                      <span className="text-xs text-emerald-600 font-medium">
                        Save ${saved.toFixed(2)}
                      </span>
                    )}
                  </div>

                  <span className="text-sm text-muted-foreground">
                    per {billingPeriod === "monthly" ? "month" : "year"}
                  </span>

                  <p className="text-sm text-muted-foreground mt-2 min-h-12">
                    {plan.description}
                  </p>
                </div>

                <div className="flex flex-col flex-1 gap-6 mt-6">
                  <Button
                    variant={plan.isHighlighted ? "default" : "secondary"}
                    onClick={() =>
                      onSubscribe?.(
                        plan.id,
                        plan.trial?.enabled ? plan.trial.days : undefined,
                      )
                    }
                  >
                    {plan.trial?.enabled
                      ? `Start ${plan.trial.days}-day Free Trial`
                      : plan.buttonText || "Get Started"}
                  </Button>

                  <ul className="space-y-3 pt-2">
                    {plan.features.map((feature, index) => (
                      <li key={index} className="flex items-start gap-2.5">
                        <BadgeCheck className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                        <span className="text-sm text-muted-foreground underline underline-offset-2">
                          {feature.text}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="flex justify-center items-center gap-4">
        <Link
          to={PRIVATE_ROUTES.ORGS}
          className="text-sm text-muted-foreground underline cursor-pointer"
        >
          Go back
        </Link>

        <Link to="#" className="text-sm text-muted-foreground underline">
          Continue with free plan, features are limited.
        </Link>
      </div>
    </div>
  );
};

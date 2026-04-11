/**
 * Plan Comparison Component
 *
 * Displays plan features in a comparison table.
 * Helps users understand differences between tiers.
 *
 * Usage:
 *   <PlanComparison
 *     plans={PLANS}
 *     currentPlan="pro"
 *     onSelectPlan={(plan) => handleUpgrade(plan)}
 *   />
 *
 * Phase 7 Task P7-T09 - Migrated from /old/src/components/saas/plan-comparison.tsx
 * TODO: Connect to real plan data
 */

import { Check, X, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PlanHighlightBadge } from "@/components/saas/plan-badge";

interface Feature {
  key: string;
  label: string;
}

interface Plan {
  id: string;
  name: string;
  description: string;
  price: number;
  popular?: boolean;
  features: string[];
  seats: number;
  credits: number;
}

interface PlanComparisonProps {
  /** List of plans to compare */
  plans: Plan[];
  /** Current active plan */
  currentPlan?: string;
  /** Plan selection handler */
  onSelectPlan?: (plan: Plan) => void;
  /** Loading state */
  isLoading?: boolean;
  /** Highlight most popular plan */
  highlightPopular?: boolean;
}

// Common features to check across plans
const FEATURE_LIST: Feature[] = [
  { key: "unlimited_users", label: "Unlimited Users" },
  { key: "unlimited_projects", label: "Unlimited Projects" },
  { key: "unlimited_tasks", label: "Unlimited Tasks" },
  { key: "priority_support", label: "Priority Support" },
  { key: "custom_branding", label: "Custom Branding" },
  { key: "api_access", label: "API Access" },
  { key: "webhooks", label: "Webhooks" },
  { key: "analytics", label: "Analytics" },
];

export function PlanComparison({
  plans,
  currentPlan,
  onSelectPlan,
  isLoading = false,
  highlightPopular = true,
}: PlanComparisonProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-4">
      {plans.map((plan) => {
        const isCurrentPlan = currentPlan === plan.id;
        const isPopular = plan.popular && highlightPopular;

        return (
          <Card
            key={plan.id}
            className={`relative flex flex-col ${
              isCurrentPlan ? "border-2 border-primary" : ""
            } ${isPopular ? "shadow-lg scale-105" : ""}`}
          >
            {isPopular && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                <PlanHighlightBadge type="popular" />
              </div>
            )}

            <CardHeader className="text-center">
              <CardTitle className="text-2xl">{plan.name}</CardTitle>
              <CardDescription className="mt-2">
                {plan.description}
              </CardDescription>
              <div className="mt-4">
                <span className="text-4xl font-bold">${plan.price}</span>
                <span className="text-muted-foreground">/month</span>
              </div>
              {isCurrentPlan && (
                <Badge className="mt-2" variant="secondary">
                  Current Plan
                </Badge>
              )}
            </CardHeader>

            <CardContent className="flex-1">
              <ul className="space-y-3">
                {FEATURE_LIST.map((feature) => {
                  const isIncluded = plan.features.some((f) =>
                    f.toLowerCase().includes(feature.key),
                  );

                  return (
                    <li key={feature.key} className="flex items-center gap-2">
                      {isIncluded ? (
                        <Check className="w-5 h-5 text-green-500" />
                      ) : (
                        <X className="w-5 h-5 text-muted-foreground" />
                      )}
                      <span
                        className={`text-sm ${
                          !isIncluded ? "text-muted-foreground" : ""
                        }`}
                      >
                        {feature.label}
                      </span>
                    </li>
                  );
                })}

                {/* Plan-specific limits */}
                <li className="flex items-center gap-2 pt-3 border-t">
                  <Crown className="w-5 h-5 text-amber-500" />
                  <span className="text-sm font-medium">
                    {plan.seats} Seats Included
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <Crown className="w-5 h-5 text-amber-500" />
                  <span className="text-sm font-medium">
                    {plan.credits} Credits/Month
                  </span>
                </li>
              </ul>
            </CardContent>

            <CardFooter>
              <Button
                className="w-full"
                variant={isCurrentPlan ? "secondary" : "default"}
                disabled={isCurrentPlan || isLoading}
                onClick={() => !isCurrentPlan && onSelectPlan?.(plan)}
              >
                {isCurrentPlan ? "Current Plan" : "Upgrade"}
              </Button>
            </CardFooter>
          </Card>
        );
      })}
    </div>
  );
}

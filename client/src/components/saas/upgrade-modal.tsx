/**
 * Subscription Upgrade Modal
 *
 * Modal for upgrading subscription plan.
 * Shows plan comparison and handles checkout flow.
 *
 * Usage:
 *   <UpgradeModal
 *     open={isOpen}
 *     onOpenChange={setIsOpen}
 *     currentPlan="free"
 *     onUpgrade={(plan) => handleUpgrade(plan)}
 *   />
 *
 * Phase 7 Task P7-T09 - Migrated from /old/src/components/saas/upgrade-modal.tsx
 * TODO: Connect to real payment processing
 */

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PlanComparison } from "@/components/saas/plan-comparison";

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

// Mock plans data - TODO: Replace with real PLANS constant
const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    description: "Basic features for individuals",
    price: 0,
    features: ["limited_users", "limited_projects"],
    seats: 1,
    credits: 100,
  },
  {
    id: "basic",
    name: "Basic",
    description: "Essential features for small teams",
    price: 19,
    features: ["unlimited_users", "unlimited_projects"],
    seats: 5,
    credits: 1000,
  },
  {
    id: "pro",
    name: "Pro",
    description: "Advanced features for growing businesses",
    price: 49,
    popular: true,
    features: [
      "unlimited_users",
      "unlimited_projects",
      "priority_support",
      "analytics",
    ],
    seats: 20,
    credits: 5000,
  },
  {
    id: "enterprise",
    name: "Enterprise",
    description: "Full features for large organizations",
    price: 99,
    features: [
      "unlimited_users",
      "unlimited_projects",
      "priority_support",
      "custom_branding",
      "api_access",
      "webhooks",
      "analytics",
    ],
    seats: 100,
    credits: 20000,
  },
];

interface UpgradeModalProps {
  /** Modal open state */
  open: boolean;
  /** Open change handler */
  onOpenChange: (open: boolean) => void;
  /** Current plan */
  currentPlan: string;
  /** Upgrade handler */
  onUpgrade: (plan: Plan) => void;
  /** Loading state */
  isLoading?: boolean;
  /** Upgrade success message */
  successMessage?: string;
}

export function UpgradeModal({
  open,
  onOpenChange,
  currentPlan,
  onUpgrade,
  isLoading = false,
  successMessage,
}: UpgradeModalProps) {
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);

  const handlePlanSelect = (plan: Plan) => {
    setSelectedPlan(plan);
    onUpgrade(plan);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Upgrade Your Plan</DialogTitle>
          <DialogDescription>
            {successMessage ||
              "Choose the plan that best fits your needs. Upgrade anytime."}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-6">
          <PlanComparison
            plans={PLANS}
            currentPlan={currentPlan}
            onSelectPlan={handlePlanSelect}
            isLoading={isLoading}
            highlightPopular={true}
          />
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {selectedPlan && (
            <Button
              onClick={() => handlePlanSelect(selectedPlan)}
              disabled={isLoading}
            >
              {isLoading ? "Processing..." : `Upgrade to ${selectedPlan.name}`}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

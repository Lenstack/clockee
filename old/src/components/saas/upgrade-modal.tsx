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
 */

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { PlanComparison } from './plan-comparison';
import { PLANS } from '@/constants/plans';
import type { TPlan } from '@/constants/plans';

interface UpgradeModalProps {
  /** Modal open state */
  open: boolean;
  /** Open change handler */
  onOpenChange: (open: boolean) => void;
  /** Current plan */
  currentPlan: string;
  /** Upgrade handler */
  onUpgrade: (plan: TPlan) => void;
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
  const [selectedPlan, setSelectedPlan] = useState<TPlan | null>(null);

  const handlePlanSelect = (plan: TPlan) => {
    setSelectedPlan(plan);
    onUpgrade(plan);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Upgrade Your Plan</DialogTitle>
          <DialogDescription>
            {successMessage || 'Choose the plan that best fits your needs. Upgrade anytime.'}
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
            <Button onClick={() => handlePlanSelect(selectedPlan)} disabled={isLoading}>
              {isLoading ? 'Processing...' : `Upgrade to ${selectedPlan.name}`}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

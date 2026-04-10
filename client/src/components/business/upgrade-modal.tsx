/**
 * Upgrade Modal Component
 * 
 * Modal for plan upgrades with plan selection.
 * Used when users click "Upgrade" buttons.
 */

import type { ReactNode } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Check, Zap, Building, Crown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PlanOption {
  /** Plan ID */
  id: string;
  /** Plan name */
  name: string;
  /** Plan price (e.g., "$29/mo") */
  price: string;
  /** Plan description */
  description?: string;
  /** Features list */
  features: string[];
  /** Featured/highlighted plan */
  featured?: boolean;
  /** Icon */
  icon?: ReactNode;
}

export interface UpgradeModalProps {
  /** Modal open state */
  open?: boolean;
  /** Open state change handler */
  onOpenChange?: (open: boolean) => void;
  /** Available plans */
  plans: PlanOption[];
  /** Currently selected plan ID */
  selectedPlan?: string;
  /** Plan selection handler */
  onPlanSelect?: (planId: string) => void;
  /** Upgrade action handler */
  onUpgrade?: (planId: string) => void;
  /** Cancel handler */
  onCancel?: () => void;
  /** Custom className */
  className?: string;
  /** Loading state */
  isLoading?: boolean;
}

export function UpgradeModal({
  open,
  onOpenChange,
  plans,
  selectedPlan,
  onPlanSelect,
  onUpgrade,
  onCancel,
  className,
  isLoading,
}: UpgradeModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn("max-w-4xl", className)}>
        <DialogHeader>
          <DialogTitle>Upgrade Your Plan</DialogTitle>
          <DialogDescription>
            Choose a plan that fits your needs. You can change or cancel anytime.
          </DialogDescription>
        </DialogHeader>
        
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 py-4">
          {plans.map((plan) => (
            <Card
              key={plan.id}
              className={cn(
                "relative cursor-pointer transition-all hover:shadow-lg",
                selectedPlan === plan.id && "ring-2 ring-primary shadow-lg",
                plan.featured && "border-primary shadow-md"
              )}
              onClick={() => onPlanSelect?.(plan.id)}
            >
              {plan.featured && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="bg-primary text-primary-foreground text-xs font-semibold px-3 py-1 rounded-full">
                    Most Popular
                  </span>
                </div>
              )}
              
              <CardHeader>
                <div className="flex items-center gap-2 mb-2">
                  {plan.icon || <Zap className="w-5 h-5 text-primary" />}
                  <CardTitle className="text-lg">{plan.name}</CardTitle>
                </div>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>
              
              <CardContent>
                <div className="text-2xl font-bold mb-4">{plan.price}</div>
                <ul className="space-y-2 text-sm">
                  {plan.features.map((feature, index) => (
                    <li key={index} className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-green-600 flex-shrink-0" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
              
              <CardFooter>
                <Button
                  className="w-full"
                  variant={selectedPlan === plan.id ? "default" : "outline"}
                  onClick={(e) => {
                    e.stopPropagation();
                    onPlanSelect?.(plan.id);
                  }}
                >
                  {selectedPlan === plan.id ? "Selected" : "Select"}
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
        
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            Maybe Later
          </Button>
          <Button 
            onClick={() => onUpgrade?.(selectedPlan || plans[0]?.id)}
            disabled={!selectedPlan || isLoading}
          >
            {isLoading ? "Upgrading..." : "Upgrade Now"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default UpgradeModal;
